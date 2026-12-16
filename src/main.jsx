import React from "react";
import ReactDOM from "react-dom/client";

// Global CSS — single source of truth (black/white/gold design system)
import "./index.css";

// Root component
import App from "./App.jsx";

// Auth Context Provider
import { AuthProvider } from "@/contexts/AuthContext";

// Toast notifications
import { Toaster } from "sonner";

// Register PWA service worker (guarded — no-op in dev/preview/iframe).
import { registerPWA } from "@/pwa/registerSW";
import InstallPrompt from "@/pwa/InstallPrompt";
registerPWA();


ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
      <Toaster position="top-center" richColors />
      <InstallPrompt />
    </AuthProvider>
  </React.StrictMode>
);
