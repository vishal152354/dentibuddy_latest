import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/context/auth-context";
import { Toaster } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/error-boundary";
import { startPerfReporting } from "@/lib/perf";

import Landing from "@/pages/Index";
import AuthPage from "@/pages/Auth";
import HomePage from "@/pages/Home";
import AdminPage from "@/pages/Admin";
import AppointmentsPage from "@/pages/Appointments";
import BookPage from "@/pages/Book";
import ChatbotPage from "@/pages/Chatbot";
import ChildrenPage from "@/pages/Children";
import DentistsPage from "@/pages/Dentists";
import DentistDetail from "@/pages/DentistDetail";
import DoctorPage from "@/pages/Doctor";
import DoctorAppointmentsPage from "@/pages/DoctorAppointments";
import EmergencyPage from "@/pages/Emergency";
import PatientHistoryPage from "@/pages/History";
import ProfilePage from "@/pages/Profile";
import TeethCheckPage from "@/pages/TeethCheck";
import TipsPage from "@/pages/Tips";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

export default function App() {
  useEffect(() => {
    startPerfReporting();
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/appointments" element={<AppointmentsPage />} />
              <Route path="/book/:dentistId" element={<BookPage />} />
              <Route path="/chatbot" element={<ChatbotPage />} />
              <Route path="/children" element={<ChildrenPage />} />
              <Route path="/dentists" element={<DentistsPage />} />
              <Route path="/dentists/:id" element={<DentistDetail />} />
              <Route path="/doctor" element={<DoctorPage />} />
              <Route path="/doctor/appointments" element={<DoctorAppointmentsPage />} />
              <Route path="/emergency" element={<EmergencyPage />} />
              <Route path="/history" element={<PatientHistoryPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/teeth-check" element={<TeethCheckPage />} />
              <Route path="/tips" element={<TipsPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
          <Toaster />
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
