import { Routes, Route, Navigate } from 'react-router-dom'

// Pages publiques
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'

// Pages provider
import DashboardPage from './pages/provider/DashboardPage'
import ServicesPage from './pages/provider/ServicePage'
import LocationsPage from './pages/provider/LocationsPage'
import StaffPage from './pages/provider/StaffPage'
import AvailabilityPage from './pages/provider/AvailabilityPage'
import AppointmentsPage from './pages/provider/AppointmentsPage'
import PaymentsPage from './pages/provider/PaymentsPage'
import RatingsPage from './pages/provider/RatingsPage'
import ResourcePage from './pages/provider/ResourcePage'

// Pages customer
import CustomerDashboardPage from './pages/customer/CustomerDashboardPage'
import SearchPage from './pages/customer/SearchPage'
import ProviderDetailPage from './pages/customer/ProviderDetailPage'
import CustomerAppointmentsPage from './pages/customer/CustomerAppointmentsPage'
import FavoritesPage from './pages/customer/FavoritesPage'

// Pages admin — ✅ AdminCustomersPage et AdminAppointmentsPage supprimés
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminProvidersPage from './pages/admin/AdminProvidersPage'

function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/"         element={<HomePage />} />
      <Route path="/login"    element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Provider */}
      <Route path="/provider/dashboard"    element={<DashboardPage />} />
      <Route path="/provider/services"     element={<ServicesPage />} />
      <Route path="/provider/locations"    element={<LocationsPage />} />
      <Route path="/provider/staff"        element={<StaffPage />} />
      <Route path="/provider/availability" element={<AvailabilityPage />} />
      <Route path="/provider/appointments" element={<AppointmentsPage />} />
      <Route path="/provider/payments"     element={<PaymentsPage />} />
      <Route path="/provider/ratings"      element={<RatingsPage />} />
      <Route path="/provider/resources"    element={<ResourcePage />} />

      {/* Customer */}
      <Route path="/customer/dashboard"             element={<CustomerDashboardPage />} />
      <Route path="/customer/search"                element={<SearchPage />} />
      <Route path="/customer/providers/:providerId" element={<ProviderDetailPage />} />
      <Route path="/customer/appointments"          element={<CustomerAppointmentsPage />} />
      <Route path="/customer/favorites"             element={<FavoritesPage />} />

      {/* Admin — ✅ /customers et /appointments supprimés */}
      <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
      <Route path="/admin/providers" element={<AdminProvidersPage />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}

export default App