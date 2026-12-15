import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { Eye, EyeOff } from "lucide-react";
import logo from "@/assets/logo.png";

export default function Login() {
  const navigate = useNavigate();
  const { user, loading, signInWithEmail } = useAuth();

  useEffect(() => {
    if (!loading && user) navigate("/dashboard", { replace: true });
  }, [user, loading, navigate]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [attemptCount, setAttemptCount] = useState(0);
  const [blockedUntil, setBlockedUntil] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (blockedUntil && Date.now() < blockedUntil) {
      const secs = Math.ceil((blockedUntil - Date.now()) / 1000);
      setErrorMsg(`Too many failed attempts. Wait ${secs}s before trying again.`);
      return;
    }

    if (!email.includes("@")) {
      setErrorMsg("Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
      setAttemptCount(0);
      setBlockedUntil(null);
      navigate("/dashboard");
    } catch (error) {
      console.error("Login error:", error);
      const msg = error?.message || '';
      if (msg.includes('Email not confirmed')) {
        setErrorMsg("Please confirm your email first, or disable email confirmation in Supabase.");
      } else if (msg.includes('Invalid login credentials') || msg.includes('invalid_credentials')) {
        setErrorMsg("Wrong email or password. Please try again.");
      } else {
        // Show the real error so we can diagnose it
        setErrorMsg(`Sign in failed: ${msg || 'Unknown error'}`);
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
            <h1 className="text-2xl font-bold text-gray-900">Welcome Back</h1>
            <p className="text-sm text-gray-500 mt-1">Sign in to your LookUp Pay account</p>
          </div>
        </div>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 mb-4 text-center">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>

          {/* Email */}
          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setErrorMsg(""); }}
            required
            autoComplete="email"
            className="w-full p-3 bg-gray-100 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          {/* Password */}
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setErrorMsg(""); }}
              required
              autoComplete="current-password"
              className="w-full p-3 bg-gray-100 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full p-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-xl transition-colors"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          Don't have an account?{" "}
          <Link to="/signup" className="text-blue-600 font-bold hover:underline">
            Create Account
          </Link>
        </p>
      </div>
    </div>
  );
}
