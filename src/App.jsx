import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

// Public
import Directory      from "./pages/Directory";
import Login          from "./pages/auth/Login";
import SignUp         from "./pages/auth/SignUp";
import NotFound       from "./pages/NotFound";
import PublicReceipt  from "./pages/receipts/PublicReceipt";

// Business (protected)
import BusinessDashboard  from "./pages/BusinessDashboard";
import Settings           from "./pages/Settings";

// Onboarding (protected)
import PaymentSetup       from "./pages/onboarding/PaymentSetup";
import PaymentMethodSetup from "./pages/onboarding/PaymentMethodSetup";
import ProductSetup       from "./pages/onboarding/ProductSetup";

// Admin
import UserManagement from "./pages/admin/UserManagement";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* ── Public ── */}
        <Route path="/"         element={<Directory />} />
        <Route path="/login"    element={<Login />} />
        <Route path="/signup"   element={<SignUp />} />
        <Route path="/r/:token" element={<PublicReceipt />} />

        {/* ── Business dashboard ── */}
        <Route path="/business"  element={<ProtectedRoute><BusinessDashboard /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><BusinessDashboard /></ProtectedRoute>} />
        <Route path="/settings"  element={<ProtectedRoute><Settings /></ProtectedRoute>} />

        {/* ── Onboarding ── */}
        <Route path="/onboarding"          element={<ProtectedRoute><PaymentSetup /></ProtectedRoute>} />
        <Route path="/onboarding/payment"  element={<ProtectedRoute><PaymentMethodSetup /></ProtectedRoute>} />
        <Route path="/onboarding/products" element={<ProtectedRoute><ProductSetup /></ProtectedRoute>} />

        {/* ── Admin ── */}
        <Route path="/admin/users" element={<ProtectedRoute><UserManagement /></ProtectedRoute>} />

        {/* ── 404 ── */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
