import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { Eye, EyeOff, ArrowLeft, Loader2 } from "lucide-react";
import LookUpLogo from "@/components/LookUpLogo";

export default function Login() {
  const navigate = useNavigate();
  const { user, loading, signInWithEmail } = useAuth();

  useEffect(() => {
    if (!loading && user) navigate("/business", { replace: true });
  }, [user, loading, navigate]);

  const [email,       setEmail]       = useState("");
  const [password,    setPassword]    = useState("");
  const [showPwd,     setShowPwd]     = useState(false);
  const [errorMsg,    setErrorMsg]    = useState("");
  const [submitting,  setSubmitting]  = useState(false);
  const [attempts,    setAttempts]    = useState(0);
  const [blockedUntil,setBlockedUntil]= useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (blockedUntil && Date.now() < blockedUntil) {
      setErrorMsg(`Too many attempts. Wait ${Math.ceil((blockedUntil-Date.now())/1000)}s.`);
      return;
    }
    if (!email.includes("@")) { setErrorMsg("Enter a valid email address."); return; }
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
      navigate("/business");
    } catch (err) {
      const msg = err?.message || '';
      if (msg.includes('Email not confirmed'))            setErrorMsg("Please confirm your email or disable confirmation in Supabase.");
      else if (msg.includes('Invalid login credentials')) setErrorMsg("Wrong email or password.");
      else                                                setErrorMsg(`Sign in failed: ${msg}`);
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
    <div className="min-h-screen bg-ink flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 bg-hero-pattern opacity-30 pointer-events-none" />
      <div className="absolute top-0 left-0 w-96 h-96 bg-gold/5 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl pointer-events-none" />

      <div className="w-full max-w-sm relative z-10">
        {/* Back link */}
        <button onClick={() => navigate('/')}
          className="flex items-center gap-1.5 text-ink-400 hover:text-gold text-sm font-medium mb-8 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Directory
        </button>

        {/* Logo */}
        <div className="mb-8">
          <LookUpLogo variant="light" size={36} />
          <h1 className="text-3xl font-display font-black text-white mt-5">Welcome back</h1>
          <p className="text-ink-400 mt-1.5 text-sm">Sign in to manage your business listings</p>
        </div>

        {/* Error */}
        {errorMsg && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-xl px-4 py-3 mb-5">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-sm font-semibold text-ink-300 mb-1.5">Email address</label>
            <input type="email" value={email}
              onChange={e => { setEmail(e.target.value); setErrorMsg(""); }}
              placeholder="you@example.com" required autoComplete="email"
              className="w-full px-4 py-3 rounded-xl bg-ink-800 border border-ink-700
                         text-white placeholder-ink-500 text-sm
                         focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent transition-all" />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink-300 mb-1.5">Password</label>
            <div className="relative">
              <input type={showPwd ? "text" : "password"} value={password}
                onChange={e => { setPassword(e.target.value); setErrorMsg(""); }}
                placeholder="••••••••" required autoComplete="current-password"
                className="w-full px-4 py-3 pr-12 rounded-xl bg-ink-800 border border-ink-700
                           text-white placeholder-ink-500 text-sm
                           focus:outline-none focus:ring-2 focus:ring-gold focus:border-transparent transition-all" />
              <button type="button" onClick={() => setShowPwd(v=>!v)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-400 hover:text-gold transition-colors">
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={submitting}
            className="btn-gold w-full justify-center py-3 mt-2 shadow-gold disabled:opacity-60">
            {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in…</> : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-ink-400 mt-6">
          Don't have an account?{" "}
          <Link to="/signup" className="text-gold font-semibold hover:underline">Create one free</Link>
        </p>
      </div>
    </div>
  );
}
