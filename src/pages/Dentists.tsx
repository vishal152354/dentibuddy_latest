import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MobileShell } from "@/components/mobile-shell";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Search, Star, MapPin, BadgeCheck, X } from "lucide-react";

export default function DentistsPage() {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  // Pre-select the patient's saved city; normalise to title-case for matching
  const [selectedCity, setSelectedCity] = useState<string>(user?.city?.trim() ?? "");
  const [pincodeInput, setPincodeInput] = useState<string>(user?.pincode ?? "");
  const [activePincode, setActivePincode] = useState<string>(user?.pincode ?? "");

  const { data: cities = [] } = useQuery<string[]>({
    queryKey: ["dentist-cities"],
    queryFn: () => api.get("/dentists/cities"),
  });

  const { data = [], isLoading } = useQuery({
    queryKey: ["dentists", selectedCity, activePincode],
    queryFn: () => {
      const params = new URLSearchParams();
      if (selectedCity) params.set("city", selectedCity);
      if (activePincode) params.set("pincode", activePincode);
      const qs = params.toString();
      return api.get<any[]>(`/dentists${qs ? `?${qs}` : ""}`);
    },
  });

  const filtered = (data as any[]).filter((d: any) => {
    const s = q.toLowerCase();
    return !s || d.name.toLowerCase().includes(s) || d.clinic_name.toLowerCase().includes(s);
  });

  return (
    <MobileShell>
      <div className="max-w-screen-xl mx-auto px-5 pb-6 lg:px-6 lg:py-8">
        <div className="flex flex-col gap-4 mb-5 lg:flex-row lg:items-start lg:justify-between lg:gap-6 lg:mb-6">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">Find a dentist</h1>
            <p className="text-muted-foreground mt-1">Trusted pediatric dentists near you</p>
          </div>
          <div className="relative w-full lg:w-80 lg:shrink-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name or clinic"
              className="h-12 pl-11 rounded-2xl bg-card"
            />
          </div>
        </div>

        {/* Location filter */}
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">Filter by city</p>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setSelectedCity("")}
              className={`text-sm font-medium px-4 py-1.5 rounded-full transition-colors flex items-center gap-1.5 ${
                !selectedCity
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" /> All cities
            </button>
            {cities.map((city) => (
              <button
                key={city}
                onClick={() => setSelectedCity(selectedCity === city ? "" : city)}
                className={`text-sm font-medium px-4 py-1.5 rounded-full transition-colors flex items-center gap-1.5 ${
                  selectedCity === city
                    ? "bg-primary text-primary-foreground"
                    : "bg-card border border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {city}
                {selectedCity === city && <X className="h-3 w-3" />}
              </button>
            ))}
          </div>
        </div>

        {/* Pincode-based nearby search */}
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">Find nearby by pincode</p>
          <form
            onSubmit={(e) => { e.preventDefault(); setActivePincode(pincodeInput); }}
            className="flex gap-2 max-w-sm"
          >
            <Input
              value={pincodeInput}
              onChange={(e) => setPincodeInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="e.g. 600001"
              className="h-10 rounded-xl bg-card"
            />
            <button
              type="submit"
              disabled={pincodeInput.length !== 6}
              className="shrink-0 text-sm font-medium px-4 h-10 rounded-xl bg-primary text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Search
            </button>
            {activePincode && (
              <button
                type="button"
                onClick={() => { setPincodeInput(""); setActivePincode(""); }}
                className="shrink-0 text-sm font-medium px-3 h-10 rounded-xl border border-border text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            )}
          </form>
        </div>

        {selectedCity && (
          <p className="text-sm text-muted-foreground mb-4 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            Showing <strong>{filtered.length}</strong> doctor{filtered.length !== 1 ? 's' : ''} in <strong>{selectedCity}</strong>
            {q && ` matching "${q}"`}
            {user?.city && selectedCity.toLowerCase() === user.city.toLowerCase() && (
              <span className="ml-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">based on your location</span>
            )}
          </p>
        )}

        {isLoading ? (
          <p className="text-center text-muted-foreground py-16">Loading…</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-muted-foreground py-16">No dentists found.</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
            {filtered.map((d: any) => (
              <Link
                key={d.id}
                to={`/dentists/${d.id}`}
                className="rounded-2xl bg-card border border-border p-5 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-soft)] transition-shadow block"
              >
                <div className="flex gap-4">
                  <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-primary/20 to-mint flex items-center justify-center text-4xl shrink-0">
                    👩‍⚕️
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="min-w-0">
                        <p className="font-semibold text-lg truncate">{d.name}</p>
                        <p className="text-sm text-muted-foreground">{d.specialty}</p>
                      </div>
                      <div className="flex items-center gap-1 text-base font-bold shrink-0">
                        {d.rating ? (
                          <><Star className="h-4 w-4 fill-sunshine text-sunshine" /> {d.rating}</>
                        ) : (
                          <span className="text-xs font-medium text-muted-foreground">New</span>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mb-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {d.clinic_name} · {d.city}
                      {activePincode && typeof d.distance_km === "number" && (
                        <span className="ml-1 text-xs font-semibold text-primary">· {d.distance_km} km away</span>
                      )}
                    </p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 text-sm">
                        <span className="font-semibold text-primary">₹{d.consultation_fee}</span>
                        <span className="text-muted-foreground flex items-center gap-1">
                          <BadgeCheck className="h-3.5 w-3.5" /> {d.experience_years}+ yrs
                        </span>
                      </div>
                      {d.available_today && (
                        <span className="text-xs font-bold uppercase rounded-full bg-mint text-mint-foreground px-3 py-1">
                          Available today
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </MobileShell>
  );
}
