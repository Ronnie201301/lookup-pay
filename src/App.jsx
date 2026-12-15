import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

import GetStarted from "./pages/GetStarted";
import Login from "./pages/auth/Login";
import SignUp from "./pages/auth/SignUp";
import Dashboard from "./pages/Dashboard";
import PaymentSetup from "./pages/onboarding/PaymentSetup";
import PaymentMethodSetup from "./pages/onboarding/PaymentMethodSetup";
import ProductSetup from "./pages/onboarding/ProductSetup";
import CreateReceipt from "./pages/receipts/CreateReceipt";
import ReceiptList from "./pages/receipts/ReceiptList";
import PublicReceipt from "./pages/receipts/PublicReceipt";
import CreateInvoice from "./pages/invoices/CreateInvoice";
import InvoiceList from "./pages/invoices/InvoiceList";
import ProductList from "./pages/products/ProductList";
import LowStock from "./pages/products/LowStock";
import CustomerList from "./pages/customers/CustomerList";
import Stats from "./pages/Stats";
import CashSummary from "./pages/CashSummary";
import ExpenseList from "./pages/expenses/ExpenseList";
import StaffManagement from "./pages/staff/StaffManagement";
import Settings from "./pages/Settings";
import UserManagement from "./pages/admin/UserManagement";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<GetStarted />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/r/:token" element={<PublicReceipt />} />

        {/* Protected routes */}
        <Route path="/dashboard"          element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/products"           element={<ProtectedRoute><ProductList /></ProtectedRoute>} />
        <Route path="/low-stock"          element={<ProtectedRoute><LowStock /></ProtectedRoute>} />
        <Route path="/customers"          element={<ProtectedRoute><CustomerList /></ProtectedRoute>} />
        <Route path="/receipts"           element={<ProtectedRoute><ReceiptList /></ProtectedRoute>} />
        <Route path="/receipts/new"       element={<ProtectedRoute><CreateReceipt /></ProtectedRoute>} />
        <Route path="/invoices"           element={<ProtectedRoute><InvoiceList /></ProtectedRoute>} />
        <Route path="/invoices/new"       element={<ProtectedRoute><CreateInvoice /></ProtectedRoute>} />
        <Route path="/stats"              element={<ProtectedRoute><Stats /></ProtectedRoute>} />
        <Route path="/cash-summary"       element={<ProtectedRoute><CashSummary /></ProtectedRoute>} />
        <Route path="/expenses"           element={<ProtectedRoute><ExpenseList /></ProtectedRoute>} />
        <Route path="/staff"              element={<ProtectedRoute><StaffManagement /></ProtectedRoute>} />
        <Route path="/settings"           element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/admin/users"        element={<ProtectedRoute><UserManagement /></ProtectedRoute>} />
        <Route path="/onboarding"         element={<ProtectedRoute><PaymentSetup /></ProtectedRoute>} />
        <Route path="/onboarding/payment" element={<ProtectedRoute><PaymentMethodSetup /></ProtectedRoute>} />
        <Route path="/onboarding/products"element={<ProtectedRoute><ProductSetup /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}
