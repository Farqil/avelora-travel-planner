import { BrowserRouter, Route, Routes } from 'react-router';
import { AuthProvider } from './auth/AuthContext';
import { GuestOnly, RequireAuth } from './auth/guards';
import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { HomePage } from './pages/HomePage';
import { InvitationsPage } from './pages/InvitationsPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { TripBudgetPage } from './pages/TripBudgetPage';
import { TripContributionsPage } from './pages/TripContributionsPage';
import { TripDetailPage } from './pages/TripDetailPage';
import { TripExpensesPage } from './pages/TripExpensesPage';
import { TripFormPage } from './pages/TripFormPage';
import { TripItineraryPage } from './pages/TripItineraryPage';
import { TripItineraryPrintPage } from './pages/TripItineraryPrintPage';
import { TripMembersPage } from './pages/TripMembersPage';
import { TripPlanningPage } from './pages/TripPlanningPage';
import { TripsPage } from './pages/TripsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<GuestOnly />}>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
          </Route>

          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="/trips" element={<TripsPage />} />
              <Route path="/trips/new" element={<TripFormPage />} />
              <Route path="/trips/:tripId" element={<TripDetailPage />} />
              <Route path="/trips/:tripId/edit" element={<TripFormPage />} />
              <Route path="/trips/:tripId/members" element={<TripMembersPage />} />
              <Route path="/trips/:tripId/itinerary" element={<TripItineraryPage />} />
              <Route path="/trips/:tripId/planning" element={<TripPlanningPage />} />
              <Route path="/trips/:tripId/budget" element={<TripBudgetPage />} />
              <Route path="/trips/:tripId/expenses" element={<TripExpensesPage />} />
              <Route path="/trips/:tripId/contributions" element={<TripContributionsPage />} />
              <Route path="/invitations" element={<InvitationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
            {/* A plain document without the app's sidebar, made for printing or saving as PDF. */}
            <Route path="/trips/:tripId/itinerary/print" element={<TripItineraryPrintPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
