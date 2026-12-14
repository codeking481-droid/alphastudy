import React, { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Loader2, Eye, EyeOff, Check } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/lib/AuthContext";
import { useServerHealth } from "@/lib/useServerHealth";
import ServerStatusBanner from "@/components/ServerStatusBanner";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export default function Register() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false); const [fieldErr, setFieldErr] = useState(/** @type {Record<string,string>} */ ({}));
  const [error, setError] = useState(""); const [existing, setExisting] = useState(false);
  const [loading, setLoading] = useState(false); const [guestLoading, setGuestLoading] = useState(false);
  const busy = useRef(false);
  const { status: serverStatus, retry: retryServer } = useServerHealth();
  const { register, guest } = useAuth(); const navigate = useNavigate();
  const cleanEmail = email.trim().toLowerCase(); const pwOk = password.length >= 8;
  const validate = () => { const e = /** @type {Record<string,string>} */ ({});
    if (!cleanEmail) e.email = "Type your email first.";
    else if (!EMAIL_RE.test(cleanEmail)) e.email = "This email no correct. Check am — e.g. you@gmail.com";
    if (!password) e.password = "Type a password.";
    else if (!pwOk) e.password = `Password too short — need at least 8 characters (you don type ${password.length}).`;
    setFieldErr(e); return Object.keys(e).length === 0; };
  const handleSubmit = async (ev) => { ev.preventDefault(); if (busy.current) return;
    setError(""); setExisting(false); if (!validate()) return;
    busy.current = true; setLoading(true);
    try { await register({ email: cleanEmail, password }); navigate("/"); }
    catch (err) { const msg = err.message || "";
      if (err.status === 409 || msg.includes("already registered")) { setExisting(true); setError("You already get account with this email. No wahala — just log in."); }
      else if (/timed out|Failed to fetch|NetworkError|HTML page/i.test(msg)) setError("Network slow or server no respond. Check your data, then tap the button again — your details still dey here.");
      else if (msg.includes("valid email")) setFieldErr({ email: "This email no correct. Check am — e.g. you@gmail.com" });
      else if (msg.includes("at least")) setFieldErr({ password: "Password too short — need at least 8 characters." });
      else setError(msg || "Sign up no work. Tap the button again.");
    } finally { busy.current = false; setLoading(false); } };
  const startGuest = async () => { if (busy.current) return; busy.current = true; setGuestLoading(true); setError("");
    try { await guest(); navigate("/"); } catch { setError("Network slow. Check your data, then tap again."); }
    finally { busy.current = false; setGuestLoading(false); } };
  return (
    <AuthLayout icon={UserPlus} title="Create your account" subtitle="Create your account to start your 0 → 100 journey"
      footer={<>Already have an account?{" "}<Link to={`/login${cleanEmail ? `?email=${encodeURIComponent(cleanEmail)}` : ""}`} className="font-bold text-emerald-400 underline-offset-2 hover:underline">Log in</Link></>}>
      <ServerStatusBanner status={serverStatus} onRetry={retryServer} actionLabel="Registration may work once the server is ready." />
      {error && (<div role="alert" className="mb-4 rounded-xl border border-red-400/40 bg-red-500/15 p-3 text-sm font-medium text-red-200"><p>{error}</p>
        {existing && (<Button asChild className="mt-3 h-11 w-full rounded-xl bg-game-gradient font-bold text-white"><Link to={`/login?email=${encodeURIComponent(cleanEmail)}`}>Log in with this email →</Link></Button>)}</div>)}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-2"><Label htmlFor="email">Email</Label>
          <div className="relative"><Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="you@example.com" value={email}
              onChange={(e) => { setEmail(e.target.value); setFieldErr((f) => ({ ...f, email: "" })); }}
              onBlur={() => cleanEmail && !EMAIL_RE.test(cleanEmail) && setFieldErr((f) => ({ ...f, email: "This email no correct. Check am — e.g. you@gmail.com" }))}
              aria-invalid={!!fieldErr.email} className="h-12 pl-10" /></div>
          {fieldErr.email && <p className="text-sm font-medium text-red-300">{fieldErr.email}</p>}</div>
        <div className="space-y-2"><Label htmlFor="password">Password</Label>
          <div className="relative"><Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="password" type={showPw ? "text" : "password"} autoComplete="new-password" placeholder="At least 8 characters" value={password}
              onChange={(e) => { setPassword(e.target.value); setFieldErr((f) => ({ ...f, password: "" })); }}
              aria-invalid={!!fieldErr.password} className="h-12 pl-10 pr-12" />
            <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw(!showPw)}
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground">
              {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div>
          <p className={`flex items-center gap-1 text-sm ${pwOk ? "font-semibold text-emerald-300" : "text-muted-foreground"}`}>
            {pwOk && <Check className="h-4 w-4" />}{pwOk ? "Password don reach 8 characters. Correct!" : `Use at least 8 characters${password ? ` (${password.length}/8)` : ""} — letters + numbers strong pass.`}</p>
          {fieldErr.password && <p className="text-sm font-medium text-red-300">{fieldErr.password}</p>}</div>
        <Button type="submit" disabled={loading || guestLoading} className="h-12 w-full rounded-2xl bg-game-gradient text-base font-bold text-white shadow-lift hover:opacity-95">
          {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating your account… no close am</> : "Yes, start my journey"}</Button>
        <Button type="button" variant="outline" disabled={loading || guestLoading} onClick={startGuest} className="h-12 w-full rounded-2xl text-base font-bold">
          {guestLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Starting…</> : "Start now — save account later"}</Button>
        <p className="text-center text-xs text-muted-foreground">Guest start saves your progress. Create account anytime to keep am safe.</p>
      </form>
    </AuthLayout>); }
