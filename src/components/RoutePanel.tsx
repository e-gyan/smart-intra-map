"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpDown,
  Bike,
  Bus,
  Car,
  CheckCircle2,
  Crosshair,
  Footprints,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  AccraPlace,
  RoadPreference,
  RouteOption,
  RoutePreferences,
  SurfacePreference,
  TransportMode,
} from "@/types/routing";

interface RoutePanelProps {
  originQuery: string;
  destinationQuery: string;
  preferences: RoutePreferences;
  routes: RouteOption[];
  selectedRouteId: string | null;
  loading: boolean;
  error: string | null;
  notice?: string;
  lastUpdated?: string | null;
  gpsActive?: boolean;
  onOriginChange: (value: string) => void;
  onDestinationChange: (value: string) => void;
  onUseCurrentLocation: () => void;
  onSwap: () => void;
  onPreferencesChange: (next: RoutePreferences) => void;
  onSearch: () => void;
  onSelectRoute: (routeId: string) => void;
  onQuickPreset: (origin: string, destination: string) => void;
}

const TRANSPORT_MODES: Array<{
  id: TransportMode;
  label: string;
  icon: typeof Car;
}> = [
  { id: "car", label: "Car", icon: Car },
  { id: "trotro", label: "Trotro", icon: Bus },
  { id: "okada", label: "Okada", icon: Bike },
  { id: "walking", label: "Walk", icon: Footprints },
];

const ROAD_PREFERENCES: Array<{ id: RoadPreference; label: string }> = [
  { id: "all", label: "All Routes" },
  { id: "main_roads", label: "Main Roads" },
  { id: "inner_pathways", label: "Inner Pathways" },
  { id: "shortcuts", label: "Shortcuts" },
];

const QUICK_TRIPS = [
  { label: "Circle to Accra Mall", origin: "Kwame Nkrumah Circle Interchange", destination: "Accra Mall" },
  { label: "Osu to East Legon", origin: "Osu Oxford Street", destination: "East Legon A and C Mall" },
  { label: "GA-183-8164 to Airport", origin: "GA-183-8164", destination: "Kotoka International Airport (Terminal 3)" },
];

export function RoutePanel({
  originQuery,
  destinationQuery,
  preferences,
  routes,
  selectedRouteId,
  loading,
  error,
  notice,
  lastUpdated,
  gpsActive = false,
  onOriginChange,
  onDestinationChange,
  onUseCurrentLocation,
  onSwap,
  onPreferencesChange,
  onSearch,
  onSelectRoute,
  onQuickPreset,
}: RoutePanelProps) {
  const [activeField, setActiveField] = useState<"origin" | "destination" | null>(null);
  const [suggestions, setSuggestions] = useState<AccraPlace[]>([]);

  const activeQuery =
    activeField === "origin"
      ? originQuery
      : activeField === "destination"
      ? destinationQuery
      : "";

  useEffect(() => {
    if (!activeField) return;
    const controller = new AbortController();
    fetch(`/api/places?q=${encodeURIComponent(activeQuery)}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data: { places?: AccraPlace[] }) => {
        setSuggestions(data.places ?? []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [activeField, activeQuery]);

  const handleSelectSuggestion = (place: AccraPlace) => {
    if (activeField === "origin") {
      onOriginChange(place.name);
    } else if (activeField === "destination") {
      onDestinationChange(place.name);
    }
    setActiveField(null);
  };

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? null;

  return (
    <aside className="w-full lg:w-[430px] shrink-0 border-r border-slate-200 bg-white flex flex-col max-h-full overflow-hidden">
      {/* Search and Preferences Controls */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="relative space-y-2">
          <div className="relative">
            <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={originQuery}
              onFocus={() => setActiveField("origin")}
              onBlur={() => setTimeout(() => setActiveField(null), 150)}
              onChange={(e) => onOriginChange(e.target.value)}
              placeholder="Origin landmark, street, or GhanaPostGPS (GA-074-3912)"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={onUseCurrentLocation}
              title="Use my live GPS location"
              className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 transition-colors ${
                gpsActive
                  ? "text-sky-600 bg-sky-50 hover:bg-sky-100"
                  : "text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative">
            <Navigation className="h-4 w-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={destinationQuery}
              onFocus={() => setActiveField("destination")}
              onBlur={() => setTimeout(() => setActiveField(null), 150)}
              onChange={(e) => onDestinationChange(e.target.value)}
              placeholder="Destination landmark, street, or GhanaPostGPS"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={onSwap}
              title="Swap origin and destination"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Accra Autocomplete Dropdown */}
          {activeField && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border border-slate-200 bg-white shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
              {suggestions.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  onMouseDown={() => handleSelectSuggestion(place)}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900 truncate">
                      {place.name}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {place.streetName} · {place.district}
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                    {place.digitalAddress}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick Accra Presets */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_TRIPS.map((trip) => (
            <button
              key={trip.label}
              type="button"
              onClick={() => onQuickPreset(trip.origin, trip.destination)}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:border-emerald-400 hover:text-emerald-700 transition-colors"
            >
              {trip.label}
            </button>
          ))}
        </div>

        {/* Transport Mode Selector */}
        <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-slate-100 p-1">
          {TRANSPORT_MODES.map(({ id, label, icon: Icon }) => {
            const active = preferences.transportMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() =>
                  onPreferencesChange({ ...preferences, transportMode: id })
                }
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Road Type and Surface Preferences */}
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {ROAD_PREFERENCES.map((item) => {
              const active = preferences.roadPreference === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onPreferencesChange({ ...preferences, roadPreference: item.id })
                  }
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                    active
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[11px] font-medium text-slate-500">
              Road Surface Filter
            </span>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
              {(
                [
                  { id: "any", label: "All Surfaces" },
                  { id: "paved_only", label: "Paved Only" },
                ] as Array<{ id: SurfacePreference; label: string }>
              ).map((opt) => {
                const active = preferences.surfacePreference === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onPreferencesChange({
                        ...preferences,
                        surfacePreference: opt.id,
                      })
                    }
                    className={`rounded px-2 py-0.5 font-medium transition-colors ${
                      active
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onSearch}
          disabled={loading}
          className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
        >
          <Route className="h-4 w-4" />
          {loading ? "Finding Accra Routes..." : "Compare All Routes"}
        </button>

        {error && (
          <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        {notice && !error && (
          <p className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600">
            {notice}
          </p>
        )}
      </div>

      {/* Proposed Routes List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Proposed Routes ({routes.length})
          </h2>
          <button
            type="button"
            onClick={onSearch}
            disabled={loading}
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-emerald-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            {lastUpdated ? `Live ${lastUpdated}` : "Refresh"}
          </button>
        </div>

        {routes.map((route) => {
          const isSelected = route.id === selectedRouteId;
          return (
            <button
              key={route.id}
              type="button"
              onClick={() => onSelectRoute(route.id)}
              className={`w-full text-left rounded-xl border p-3.5 transition-all space-y-2.5 ${
                isSelected
                  ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/20"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">
                      {route.label}
                    </span>
                    {route.isRecommended && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        <Sparkles className="h-2.5 w-2.5" />
                        Best Match
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{route.corridorSummary}</p>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-slate-900">
                    {route.durationText}
                  </p>
                  <p className="text-[11px] text-slate-500">{route.distanceText}</p>
                </div>
              </div>

              {/* Road Type Composition Bar */}
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                  <div
                    className="bg-slate-800"
                    style={{ width: `${route.roadBreakdown.mainRoadPct}%` }}
                  />
                  <div
                    className="bg-emerald-500"
                    style={{ width: `${route.roadBreakdown.innerStreetPct}%` }}
                  />
                  <div
                    className="bg-amber-500"
                    style={{ width: `${route.roadBreakdown.pathwayPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>Main {route.roadBreakdown.mainRoadPct}%</span>
                  <span>Inner {route.roadBreakdown.innerStreetPct}%</span>
                  <span>Pathway {route.roadBreakdown.pathwayPct}%</span>
                </div>
              </div>

              {/* Surface and Advisory */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium ${
                    route.surfaceQuality === "paved"
                      ? "bg-emerald-50 text-emerald-700"
                      : route.surfaceQuality === "mostly_paved"
                      ? "bg-sky-50 text-sky-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {route.surfaceLabel}
                </span>

                {isSelected && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Selected
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-600 leading-relaxed">
                {route.advisory}
              </p>

              {route.trotroStops && route.trotroStops.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-1">
                  {route.trotroStops.map((stop) => (
                    <span
                      key={stop}
                      className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600"
                    >
                      Stop: {stop}
                    </span>
                  ))}
                </div>
              )}
            </button>
          );
        })}

        {/* Selected Route Street Breakdown */}
        {selectedRoute && selectedRoute.steps.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <h3 className="text-xs font-semibold text-slate-800">
              Street Breakdown - {selectedRoute.label}
            </h3>
            <ol className="space-y-1.5">
              {selectedRoute.steps.map((step, idx) => (
                <li
                  key={`${step.streetName}-${idx}`}
                  className="flex items-start justify-between gap-2 text-xs text-slate-700"
                >
                  <span className="leading-snug">
                    <span className="font-semibold text-slate-400 mr-1.5">
                      {idx + 1}.
                    </span>
                    {step.instruction}
                  </span>
                  <span className="shrink-0 text-[11px] text-slate-500">
                    {step.distanceMeters >= 1000
                      ? `${(step.distanceMeters / 1000).toFixed(1)} km`
                      : `${step.distanceMeters} m`}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </aside>
  );
}
