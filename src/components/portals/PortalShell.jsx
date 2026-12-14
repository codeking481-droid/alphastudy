import React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Dark premium green shell for every portal (lesson/practice/mock/...).
export default function PortalShell({ title, subtitle, icon: Icon, onExit, children, footer = null, accent = null }) {
  return (
    <div className="flex h-full flex-col bg-[#0B1210] text-white">
      <div className="flex items-center gap-3 border-b border-white/5 bg-[#101915] px-4 py-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-game-gradient text-white" aria-hidden="true">
          {Icon && <Icon className="h-5 w-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-extrabold leading-tight text-white">{title}</div>
          {subtitle && <div className="truncate text-xs text-gray-400">{subtitle}</div>}
        </div>
        <Button variant="ghost" size="icon" className="rounded-full text-white hover:bg-white/10" aria-label="Exit — back to my path" onClick={onExit} title="Return to Alpha Study">
          <X className="h-5 w-5" />
        </Button>
      </div>
      <div className="flex-1 overflow-auto">{children}</div>
      {footer && <div className="border-t border-white/5 bg-[#0B1210] p-3">{footer}</div>}
    </div>
  );
}
