import React, { useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, ArrowLeft, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { db } from "@/api/alphaClient";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await db.auth.forgotPassword(email);
    } catch {
      // Always show success regardless
    } finally {
      setLoading(false);
      setSent(true);
    }
  };

  return (
    <AuthLayout
      icon={Mail}
      title="Reset password"
      subtitle="Request a password reset"
      footer={
        <Link to="/login" className="font-bold text-emerald-400 underline-offset-2 hover:underline">
          <ArrowLeft className="w-3 h-3 inline mr-1" />Back to log in
        </Link>
      }
    >
      {sent ? (
        <div className="text-sm text-gray-700 text-center space-y-3">
          <p>Your reset request has been recorded.</p>
          <p className="text-gray-400">
            Honest heads-up: Alpha Study doesn't send reset emails yet, so
            no email is coming. Contact the person who runs Alpha Study
            with the email you registered with — they can issue your reset
            link, which opens the reset page and works for 1 hour.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden="true" />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <Button type="submit" className="h-12 w-full rounded-2xl bg-game-gradient text-base font-bold text-white shadow-lift hover:opacity-95" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sending...
              </>
            ) : (
              "Request reset"
            )}
          </Button>
          <p className="text-xs text-gray-400 text-center">
            Reset emails aren't switched on yet — after requesting, contact
            the person who runs Alpha Study to get your reset link.
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
