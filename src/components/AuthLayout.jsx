import React from "react";
import { Link } from "react-router-dom";
import { GraduationCap } from "lucide-react";

/**
 * Dark premium auth shell — same world as the game (bg #0B1210,
 * card #151D1A, emerald action). No light gradients: auth is part of
 * the 0 → 100 journey, not a different app.
 * @param {{
 *   icon: React.ComponentType<{ className?: string, "aria-hidden"?: boolean | "true" | "false" }>,
 *   title: React.ReactNode,
 *   subtitle?: React.ReactNode,
 *   footer?: React.ReactNode,
 *   children?: React.ReactNode,
 * }} props
 */
export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#0B1210] px-4 py-10 text-white">
      {/* soft emerald glow, matching the game hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-emerald-500/15 blur-3xl"
      />
      <div className="relative w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5 text-lg font-extrabold tracking-tight text-white">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-game-gradient text-white" aria-hidden="true">
            <GraduationCap className="h-5 w-5" />
          </span>
          Alpha Study
          <span className="rounded-full bg-emerald-600/20 px-3 py-1 text-xs font-bold text-emerald-800">0 → 100</span>
        </Link>
        <div className="rounded-3xl border border-white/10 bg-[#151D1A] p-6 shadow-soft sm:p-8">
          <div className="mb-6 text-center">
            <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-game-gradient shadow-lift">
              <Icon className="h-7 w-7 text-white" aria-hidden="true" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">{title}</h1>
            {subtitle && <p className="mt-2 leading-relaxed text-gray-400">{subtitle}</p>}
          </div>
          {children}
        </div>
        {footer && (
          <p className="mt-6 text-center text-sm text-gray-400">{footer}</p>
        )}
      </div>
    </div>
  );
}
