import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { z } from "zod";
import { Eye, EyeOff, ArrowLeft, Loader2, Check } from "lucide-react";
import LookUpLogo from "@/components/LookUpLogo";

const schema = z.object({
  businessName: z.string().min(2, "Business name must be at least 2 characters"),
  email:        z.string().email("Enter a valid email address"),
  password:     z.string()
    .min(8,         "At least 8 characters")
    .regex(/[A-Z]/, "Include an uppercase letter")
    .regex(/[a-z]/, "Include a lowercase letter")
    .regex(/[0-9]/, "Include a number"),
});

const PERKS = [
  "Free business listing in the directory",
  "Upload product photos",
  "Connect via Call & WhatsApp",
  "Reach customers across Zimbabwe",
];

export default function SignUp() {
  const navigate = useNavigate();
  const { user, loading, signUpWithEmail } = useAuth();

  useEffect(() => {
    if (!loading && user) navigate("/business", { replace: true });
  }, [user, loading, navigate]);

  const [form,        setForm]        = useState({ businessName:"", email:"", password:"" });
  const [errors,      setErrors]      = useState({});
  const [showPwd,     setShowPwd]     = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [serverError, setServerError] = useState("");
  const [attempts,    setAttempts]    = useState(0);
  const [blockedUntil,setBlockedUntil]= useState(null);

  const set = (field) => (e) => {
    setForm(f => ({...f, [field]: e.target.value}));
    setErrors(errs => ({...errs, [field]: undefined}));
    setServerError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");
    if (blockedUntil && Date.now() < blockedUntil) {
      setServerError(`Too many attempts. Wait ${Math.ceil((blockedUntil-Date.now())/1000)}s.`);
      return;
    }
    const result = schema.safeParse(form);
    if (!result.success) {
      const fe = {};
      result.error.errors.forEach(err => { fe[err.path[0]] = err.message; });
      setErrors(fe);
      return;
    }
    setSubmitting(true);
    try {
      await signUpWithEmail(form.email, form.password, form.businessName);
      navigate("/onboarding");
    } catch (err) {
      const msg = err?.message || "";
      if (msg.includes("already registered") || msg.includes("already exists"))
        setServerError("An account with this email already exists.");
      else
        setServerError(`Sign up failed: ${msg || "Please try again."}`);
      const n = attempts + 1;
      setAttempts(n);
      if (n >= 5) setBlockedUntil(Date.now() + 60000);
    } finally { setSubmitting(false); }
  };

  if (loading) return (
    <div className="min-h-screen bg-ink flex items-center justify-center">
      <Loader2 className="h-10 w-10 animate-spin text-gold" />
    </div>
  );

  return (
    <div className="min-h-screen bg-ink flex flex-col lg:flex-row relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-hero-pattern opacity-30 pointer-events-none" />

      {/* Left panel — perks (desktop) */}
      <div className="hidden lg:flex flex-col justify-center px-12 py-10 w-1/2 relative z-10">
        <LookUpLogo variant="light" size={36} />
        <h2 className="text-4xl font-display font-black text-white mt-10 mb-3 leading-tight">
          Grow your business<br />
          <span className="text-gold">across Zimbabwe</span>
        </h2>
        <p className="text-ink-400 mb-10 text-lg leading-relaxed">
          Join thousands of local businesses already connecting with customers on LookUp.
        </p>
        <ul className="space-y-4">
          {PERKS.map((p,i) => (
            <li key={i} className="flex items-center gap-3 text-ink-300">
              <div className="w-6 h-6 rounded-full bg-gold flex items-center justify-center flex-shrink-0">
                <Check className="h-3.5 w-3.5 text-ink font-black" strokeWidth={3} />
              </div>
              {p}
            </li>
          ))}
        </ul>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 lg:py-0 relative z-10">
        {/* Mobile logo */}
        <div className="lg:hidden mb-8 self-start">
          <LookUpLogo variant="light" size={28} />
        </div>

        {/* Back */}
        <button onClick={() => navigate('/')}
          className="flex items-center gap-1.5 text-ink-400 hover:text-gold text-sm font-medium mb-6 self-start transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-display font-black text-white mb-1.5">Create account</h1>
          <p className="text-ink-400 text-sm mb-7">Start listing your business for free</p>

          {serverError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-xl px-4 py-3 mb-5">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Business Name */}
            <div>
              <label className="block text-sm font-semibold text-ink-300 mb-1.5">Business Name</label>
              <input type="text" value={form.businessName} onChange={set("businessName")}
                placeholder="e.g. Tendai Electronics"
                className={`w-full px-4 py-3 rounded-xl bg-ink-800 border text-white placeholder-ink-500 text-sm
                            focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent transition-all
                            ${errors.businessName ? 'border-red-500' : 'border-ink-700'}`} />
              {errors.businessName && <p className="text-xs text-red-400 mt-1">{errors.businessName}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-ink-300 mb-1.5">Email address</label>
              <input type="email" value={form.email} onChange={set("email")}
                placeholder="you@example.com" autoComplete="email"
                className={`w-full px-4 py-3 rounded-xl bg-ink-800 border text-white placeholder-ink-500 text-sm
                            focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent transition-all
                            ${errors.email ? 'border-red-500' : 'border-ink-700'}`} />
              {errors.email && <p className="text-xs text-red-400 mt-1">{errors.email}</p>}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold text-ink-300 mb-1.5">Password</label>
              <div className="relative">
                <input type={showPwd ? "text" : "password"} value={form.password} onChange={set("password")}
                  placeholder="••••••••" autoComplete="new-password"
                  className={`w-full px-4 py-3 pr-12 rounded-xl bg-ink-800 border text-white placeholder-ink-500 text-sm
                              focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent transition-all
                              ${errors.password ? 'border-red-500' : 'border-ink-700'}`} />
                <button type="button" onClick={() => setShowPwd(v=>!v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-gold transition-colors">
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password
                ? <p className="text-xs text-red-400 mt-1">{errors.password}</p>
                : <p className="text-xs text-ink-500 mt-1">Min 8 chars, include uppercase, lowercase and a number</p>
              }
            </div>

            <button type="submit" disabled={submitting}
              className="btn-gold w-full justify-center py-3 mt-2 shadow-gold disabled:opacity-60">
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating account…</> : 'Create Account — Free'}
            </button>
          </form>

          <p className="text-center text-sm text-ink-400 mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-gold font-semibold hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
