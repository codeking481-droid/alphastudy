import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlus, Mail, Lock, Loader2, ServerCrash } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useAuth } from "@/lib/AuthContext";

import { useServerHealth } from "@/lib/useServerHealth";
import ServerStatusBanner from "@/components/ServerStatusBanner";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { status: serverStatus, retry: retryServer } = useServerHealth();
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setLoading(true);
    try {
      await register({ email, password });
      navigate("/");
    } catch (err) {
      const msg = err.message || "Registration failed";
      if (msg.includes("HTML page") || msg.includes("does not exist")) {
        setError("Unable to connect to the server. Please try again in a moment.");
      } else if (msg.includes("already registered")) {
        setError("This email is already registered. Try logging in instead.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      icon={UserPlus}
      title="Create your account"
      subtitle="Create your account to start your 0 → 100 journey"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-emerald-400 underline-offset-2 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <ServerStatusBanner status={serverStatus} onRetry={retryServer} actionLabel="Registration may work once the server is ready." />

      {error && (
        <div className="mb-4 p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-700 text-sm flex items-start gap-2">
          <ServerCrash className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <Button type="submit" className="h-12 w-full rounded-2xl bg-game-gradient text-base font-bold text-white shadow-lift hover:opacity-95" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Creating account...
            </>
          ) : (
            "Yes, start my journey"
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
