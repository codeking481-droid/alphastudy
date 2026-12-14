import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogIn, Mail, Lock, Loader2, ServerCrash } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/lib/AuthContext";

import { useServerHealth } from "@/lib/useServerHealth";
import ServerStatusBanner from "@/components/ServerStatusBanner";

export default function Login() {
  const [params] = useSearchParams(); const [email, setEmail] = useState(params.get("email") || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { status: serverStatus, retry: retryServer } = useServerHealth();
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate("/");
    } catch (err) {
      const msg = err.message || "Invalid email or password";
      // Friendly error mapping
      if (msg.includes("HTML page") || msg.includes("does not exist")) {
        setError("Unable to connect to the server. Please try again in a moment.");
      } else if (msg.includes("Invalid email or password")) {
        setError("Email or password no correct. Check am, or tap Forgot password.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout icon={LogIn} title="Welcome back" subtitle="Log in and continue your 0 → 100 journey"
      footer={<>{`Don't have an account?`} <Link to="/register" className="font-bold text-emerald-400 underline-offset-2 hover:underline">Create one</Link></>}
    >
      <ServerStatusBanner status={serverStatus} onRetry={retryServer} actionLabel="You can still try logging in — it may work once the server is ready." />

      {error && (
        <div className="mb-4 p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-200 font-medium text-sm flex items-start gap-2">
          <ServerCrash className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input id="email" type="email" autoComplete="email" autoFocus placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-10 h-12" required />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-10 h-12" required />
          </div>
        </div>
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-bold text-emerald-400 underline-offset-2 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="h-12 w-full rounded-2xl bg-game-gradient text-base font-bold text-white shadow-lift hover:opacity-95" disabled={loading}>
          {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Logging in...</> : "Log in"}
        </Button>
      </form>
    </AuthLayout>
  );
}
