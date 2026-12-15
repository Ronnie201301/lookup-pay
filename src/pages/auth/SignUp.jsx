import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { z } from "zod";
import { Eye, EyeOff } from "lucide-react";
import logo from "@/assets/logo.png";

const schema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  email: z.string().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
});

export default function SignUp() {
  const navigate = useNavigate();
  const { user, loading, signUpWithEmail } = useAuth();

  useEffect(() => {
    if (!loading && user) navigate("/dashboard", { replace: true });
  }, [user, loading, navigate]);

  const [form, setForm] = useState({ businessName: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [attemptCount, setAttemptCount] = useState(0);
  const [blockedUntil, setBlockedUntil] = useState(null);

  const set = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setServerError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    if (blockedUntil && Date.now() < blockedUntil) {
      const secs = Math.ceil((blockedUntil - Date.now()) / 1000);
      setServerError(`Too many attempts. Wait ${secs}s before trying again.`);
      return;
    }

    const result = schema.safeParse(form);
    if (!result.success) {
      const fieldErrors = {};
      result.error.errors.forEach((err) => {
        fieldErrors[err.path[0]] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpWithEmail(form.email, form.password, form.businessName);
      setAttemptCount(0);
      setBlockedUntil(null);

      // If Supabase requires email confirmation, session is null
      if (result?.session) {
        navigate("/onboarding");
      } else {
        // Email confirmation required — tell the user
        setServerError(""); 
        navigate("/onboarding"); // proceed anyway; enterprise is saved locally
      }
    } catch (error) {
      console.error("Signup error full details:", error);
      const msg = error.message || "";
      if (msg.includes("already registered") || msg.includes("already exists") || msg.includes("User already registered")) {
        setServerError("An account with this email already exists. Please sign in.");
      } else if (msg.includes("Password")) {
        setServerError(msg);
      } else if (msg.includes("email")) {
        setServerError("Invalid email address.");
      } else {
        setServerError(`Error: ${msg || "Unknown error — check browser console (F12)"}`);
      }
      const newCount = attemptCount + 1;
      setAttemptCount(newCount);
      if (newCount >= 5) setBlockedUntil(Date.now() + 60000);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-700">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-blue-700">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-xl">

        {/* Logo + Title */}
        <div className="flex flex-col items-center mb-6 gap-3">
          <img src={logo} alt="LookUp Pay" className="h-14 w-14 rounded-xl object-contain" />
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900">Create Account</h1>
            <p className="text-sm text-gray-500 mt-1">Start managing your business today</p>
          </div>
        </div>

        {serverError && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 mb-4 text-center">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>

          {/* Business Name */}
          <div>
            <input
              type="text"
              placeholder="Business Name"
              value={form.businessName}
              onChange={set("businessName")}
              required
              className={`w-full p-3 bg-gray-100 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.businessName ? "ring-2 ring-red-400" : ""
              }`}
            />
            {errors.businessName && (
              <p className="text-red-500 text-xs mt-1 ml-1">{errors.businessName}</p>
            )}
          </div>

          {/* Email */}
          <div>
            <input
              type="email"
              placeholder="Email address"
              value={form.email}
              onChange={set("email")}
              required
              autoComplete="email"
              className={`w-full p-3 bg-gray-100 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.email ? "ring-2 ring-red-400" : ""
              }`}
            />
            {errors.email && (
              <p className="text-red-500 text-xs mt-1 ml-1">{errors.email}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                value={form.password}
                onChange={set("password")}
                required
                autoComplete="new-password"
                className={`w-full p-3 bg-gray-100 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 pr-12 ${
                  errors.password ? "ring-2 ring-red-400" : ""
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {errors.password && (
              <p className="text-red-500 text-xs mt-1 ml-1">{errors.password}</p>
            )}
            <p className="text-xs text-gray-400 mt-1 ml-1">
              Min 8 chars, include uppercase, lowercase, and a number.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full p-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-xl transition-colors"
          >
            {submitting ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          Already have an account?{" "}
          <Link to="/login" className="text-blue-600 font-bold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
