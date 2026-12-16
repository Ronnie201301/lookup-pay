import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

// Public pages
import Directory      from "./pages/Directory";
import Login          from "./pages/auth/Login";
import SignUp         from "./pages/auth/SignUp";
import PublicReceipt  from "./pages/receipts/PublicReceipt";

// Business (protected)
import BusinessDashboard  from "./pages/BusinessDashboard";
import Settings           from "./pages/Settings";
import PaymentSetup       from "./pages/onboarding/PaymentSetup";
import PaymentMethodSetup from "./pages/onboarding/PaymentMethodSetup";
import ProductSetup       from "./pages/onboarding/ProductSetup";
import UserManagement     from "./pages/admin/UserManagement";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public — no login needed */}
        <Route path="/"        element={<Directory />} />
        <Route path="/login"   element={<Login />} />
        <Route path="/signup"  element={<SignUp />} />
        <Route path="/r/:token" element={<PublicReceipt />} />

        {/* Business dashboard — login required */}
        <Route path="/business"  element={<ProtectedRoute><BusinessDashboard /></ProtectedRoute>} />
        <Route path="/settings"  element={<ProtectedRoute><Settings /></ProtectedRoute>} />

        {/* Onboarding */}
        <Route path="/onboarding"          element={<ProtectedRoute><PaymentSetup /></ProtectedRoute>} />
        <Route path="/onboarding/payment"  element={<ProtectedRoute><PaymentMethodSetup /></ProtectedRoute>} />
        <Route path="/onboarding/products" element={<ProtectedRoute><ProductSetup /></ProtectedRoute>} />

        {/* Admin */}
        <Route path="/admin/users" element={<ProtectedRoute><UserManagement /></ProtectedRoute>} />

        {/* Redirect old dashboard URL to new business page */}
        <Route path="/dashboard" element={<ProtectedRoute><BusinessDashboard /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}
