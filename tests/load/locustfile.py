"""
Real load-test scenarios against DentiBuddy's actual API endpoints.

Run headless in CI for a short duration against the already-running backend:
  locust -f tests/load/locustfile.py --host http://localhost:3001 \
    --headless -u 20 -r 5 -t 30s --csv tests/reports/load-stats --only-summary

Scenario count is honest, not padded: each @task below exercises a distinct,
real endpoint/flow. Weights roughly mirror expected real-world traffic shape
(read-heavy public pages > authenticated actions > writes).
"""
import os
import random
from locust import HttpUser, task, between

# The frontend is a separate origin from --host (the backend API). Only the
# homepage task needs it, so it's addressed with an absolute URL below rather
# than requiring a second User class.
FRONTEND_ORIGIN = os.environ.get("LOAD_TEST_FRONTEND_ORIGIN", "http://localhost:8080")


class DentiBuddyUser(HttpUser):
    wait_time = between(0.5, 2.0)
    token = None
    dentist_id = None

    def on_start(self):
        # Each simulated user logs in once as the seeded demo patient, then
        # re-uses the token — mirrors a real session rather than re-logging-in
        # on every request.
        with self.client.post(
            "/api/auth/login",
            json={"email": "patient@dentibuddy.com", "password": "patient123"},
            name="/api/auth/login",
            catch_response=True,
        ) as resp:
            if resp.status_code == 200:
                self.token = resp.json().get("token")
            else:
                resp.failure(f"login failed: {resp.status_code}")

        with self.client.get("/api/dentists", name="/api/dentists (warmup)", catch_response=True) as resp:
            dentists = resp.json() if resp.status_code == 200 else []
            if dentists:
                self.dentist_id = dentists[0]["id"]
            else:
                resp.failure("no dentists returned")

    def _auth_headers(self):
        return {"Authorization": f"Bearer {self.token}"} if self.token else {}

    # ── Public, read-heavy pages (highest weight — this is most real traffic) ──
    @task(10)
    def homepage(self):
        # Absolute URL: the frontend (Vite preview) is a different origin than
        # --host (the backend API), which is what the rest of this file hits.
        self.client.get(f"{FRONTEND_ORIGIN}/", name="/ (homepage)")

    @task(8)
    def list_dentists(self):
        self.client.get("/api/dentists", name="/api/dentists")

    @task(5)
    def list_dentist_cities(self):
        self.client.get("/api/dentists/cities", name="/api/dentists/cities")

    @task(6)
    def dentist_detail(self):
        if self.dentist_id:
            self.client.get(f"/api/dentists/{self.dentist_id}", name="/api/dentists/:id")

    @task(4)
    def dentist_reviews(self):
        if self.dentist_id:
            self.client.get(f"/api/dentists/{self.dentist_id}/reviews", name="/api/dentists/:id/reviews")

    @task(6)
    def booked_slots(self):
        if self.dentist_id:
            self.client.get(
                f"/api/dentists/{self.dentist_id}/booked-slots?date=2027-05-01",
                name="/api/dentists/:id/booked-slots",
            )

    @task(5)
    def tips(self):
        self.client.get("/api/tips", name="/api/tips")

    @task(5)
    def symptom_catalogue(self):
        self.client.get("/api/teeth-check/symptoms", name="/api/teeth-check/symptoms")

    @task(3)
    def filter_dentists_by_city(self):
        self.client.get("/api/dentists?city=Chennai", name="/api/dentists?city=")

    # ── Authenticated reads ─────────────────────────────────────────────────
    @task(4)
    def my_profile(self):
        self.client.get("/api/auth/me", name="/api/auth/me", headers=self._auth_headers())

    @task(4)
    def my_children(self):
        self.client.get("/api/children", name="/api/children", headers=self._auth_headers())

    @task(4)
    def my_appointments(self):
        self.client.get("/api/appointments", name="/api/appointments", headers=self._auth_headers())

    @task(2)
    def my_teeth_checks(self):
        self.client.get("/api/teeth-checks", name="/api/teeth-checks", headers=self._auth_headers())

    @task(2)
    def my_notifications(self):
        self.client.get("/api/notifications", name="/api/notifications", headers=self._auth_headers())

    @task(2)
    def my_habits(self):
        self.client.get("/api/habits", name="/api/habits", headers=self._auth_headers())

    # ── Authenticated writes (lower weight — real apps write far less than they read) ──
    @task(1)
    def add_and_remove_child(self):
        headers = self._auth_headers()
        if not headers:
            return
        with self.client.post(
            "/api/children", json={"name": f"Load Test Kid {random.randint(1, 1_000_000)}"},
            name="/api/children [create]", headers=headers, catch_response=True,
        ) as resp:
            if resp.status_code == 201:
                child_id = resp.json().get("id")
                if child_id:
                    self.client.delete(f"/api/children/{child_id}", name="/api/children/:id [delete]", headers=headers)
            else:
                resp.failure(f"create child failed: {resp.status_code}")

    @task(1)
    def web_metrics_beacon(self):
        # Mirrors the real browser-side perf beacon the frontend sends on every page load.
        self.client.post(
            "/api/metrics/web",
            json={"samples": [{"kind": "page_load", "page": "/load-test", "ms": random.uniform(50, 400)}]},
            name="/api/metrics/web",
        )
