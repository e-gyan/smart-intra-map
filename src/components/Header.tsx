"use client";

import { Compass, Radio } from "lucide-react";
import { APP_META } from "@/lib/version";

interface HeaderProps {
  dataSource: "google_routes" | "accra_corridor_engine" | null;
  mapsReady: boolean;
}

export function Header({ dataSource, mapsReady }: HeaderProps) {
  const isLive = mapsReady && dataSource === "google_routes";

  return (
    <header className="h-14 shrink-0 border-b border-slate-200 bg-white px-4 lg:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-xs">
          <Compass className="h-4 w-4" />
        </div>
        <div className="flex items-baseline gap-2">
          <h1 className="text-base font-semibold tracking-tight text-slate-900">
            {APP_META.name}
          </h1>
          <span className="hidden sm:inline text-xs text-slate-500">
            Accra, Ghana
          </span>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          v{APP_META.version}
        </span>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${
            isLive
              ? "bg-emerald-50 text-emerald-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          <Radio className="h-3 w-3" />
          {isLive ? "Google Maps Live" : "Accra Corridor Preview"}
        </span>
      </div>
    </header>
  );
}
