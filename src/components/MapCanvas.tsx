"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  AdvancedMarker,
  APIProvider,
  Map,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { KeyRound, Layers } from "lucide-react";
import { ACCRA_CENTER } from "@/data/accra-places";
import {
  getGoogleMapsApiKey,
  getGoogleMapsMapId,
} from "@/lib/google-maps-loader";
import type { LatLng, RouteOption } from "@/types/routing";

interface MapCanvasProps {
  origin?: { label: string; coordinates: LatLng };
  destination?: { label: string; coordinates: LatLng };
  routes: RouteOption[];
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string) => void;
  onMapsReadyChange?: (ready: boolean) => void;
}

function RouteOverlays({
  origin,
  destination,
  routes,
  selectedRouteId,
  onSelectRoute,
  onMapsReadyChange,
}: MapCanvasProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary("maps");
  const coreLib = useMapsLibrary("core");
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    onMapsReadyChange?.(Boolean(map && mapsLib));
  }, [map, mapsLib, onMapsReadyChange]);

  useEffect(() => {
    if (!map || !mapsLib || !coreLib) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    const bounds = new coreLib.LatLngBounds();

    // Render alternative routes first, then active route on top
    const ordered = [...routes].sort((a, b) =>
      a.id === selectedRouteId ? 1 : b.id === selectedRouteId ? -1 : 0
    );

    ordered.forEach((route) => {
      const isSelected = route.id === selectedRouteId;
      const strokeColor = isSelected
        ? route.category === "local_shortcut"
          ? "#d97706"
          : "#059669"
        : "#94a3b8";

      const polyline = new mapsLib.Polyline({
        path: route.path,
        geodesic: true,
        strokeColor,
        strokeOpacity: isSelected ? 0.95 : 0.65,
        strokeWeight: isSelected ? 6 : 4,
        zIndex: isSelected ? 10 : 2,
        map,
      });

      polyline.addListener("click", () => onSelectRoute(route.id));
      polylinesRef.current.push(polyline);
      route.path.forEach((pt) => bounds.extend(pt));
    });

    if (origin) bounds.extend(origin.coordinates);
    if (destination) bounds.extend(destination.coordinates);

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
    }

    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, mapsLib, coreLib, routes, selectedRouteId, origin, destination, onSelectRoute]);

  return (
    <>
      {origin && (
        <AdvancedMarker position={origin.coordinates} title={origin.label}>
          <div className="h-7 w-7 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center border-2 border-white shadow-md">
            A
          </div>
        </AdvancedMarker>
      )}
      {destination && (
        <AdvancedMarker position={destination.coordinates} title={destination.label}>
          <div className="h-7 w-7 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center border-2 border-white shadow-md">
            B
          </div>
        </AdvancedMarker>
      )}
    </>
  );
}

export function MapCanvas({
  origin,
  destination,
  routes,
  selectedRouteId,
  onSelectRoute,
  onMapsReadyChange,
}: MapCanvasProps) {
  const apiKey = getGoogleMapsApiKey();
  const mapId = getGoogleMapsMapId();

  useEffect(() => {
    if (!apiKey) {
      onMapsReadyChange?.(false);
    }
  }, [apiKey, onMapsReadyChange]);

  // Interactive SVG projection fallback when local .env.local key is not yet added
  const svgProjection = useMemo(() => {
    const allPoints: LatLng[] = [];
    routes.forEach((r) => allPoints.push(...r.path));
    if (origin) allPoints.push(origin.coordinates);
    if (destination) allPoints.push(destination.coordinates);

    if (allPoints.length === 0) return null;

    const lats = allPoints.map((p) => p.lat);
    const lngs = allPoints.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    const padLat = Math.max((maxLat - minLat) * 0.25, 0.01);
    const padLng = Math.max((maxLng - minLng) * 0.25, 0.01);

    const width = 800;
    const height = 560;

    const project = (pt: LatLng) => {
      const x =
        ((pt.lng - (minLng - padLng)) / (maxLng - minLng + padLng * 2)) * width;
      const y =
        height -
        ((pt.lat - (minLat - padLat)) / (maxLat - minLat + padLat * 2)) * height;
      return { x, y };
    };

    return { width, height, project };
  }, [routes, origin, destination]);

  return (
    <div className="relative flex-1 min-h-[360px] h-full bg-slate-100 overflow-hidden">
      {apiKey ? (
        <APIProvider apiKey={apiKey} region="GH" language="en">
          <Map
            className="h-full w-full"
            mapId={mapId}
            defaultCenter={ACCRA_CENTER}
            defaultZoom={12}
            gestureHandling="greedy"
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
          >
            <RouteOverlays
              origin={origin}
              destination={destination}
              routes={routes}
              selectedRouteId={selectedRouteId}
              onSelectRoute={onSelectRoute}
              onMapsReadyChange={onMapsReadyChange}
            />
          </Map>
        </APIProvider>
      ) : (
        <div className="relative h-full w-full flex flex-col items-center justify-center bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] p-6">
          <div className="absolute top-4 left-4 right-4 z-10 max-w-xl rounded-xl border border-amber-200 bg-white/95 backdrop-blur-xs px-4 py-3 shadow-xs flex items-start gap-3">
            <KeyRound className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">
                Keep Your API Key Off GitHub:
              </span>{" "}
              Copy <code className="rounded bg-slate-100 px-1 py-0.5">.env.example</code>{" "}
              to <code className="rounded bg-slate-100 px-1 py-0.5">.env.local</code>{" "}
              (git-ignored) and set{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5">
                NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
              </code>
              . Interactive Accra corridor preview is active below.
            </div>
          </div>

          {svgProjection ? (
            <svg
              viewBox={`0 0 ${svgProjection.width} ${svgProjection.height}`}
              className="w-full h-full max-w-4xl"
              role="img"
              aria-label="Accra multi-route corridor preview"
            >
              {routes
                .slice()
                .sort((a, b) =>
                  a.id === selectedRouteId ? 1 : b.id === selectedRouteId ? -1 : 0
                )
                .map((route) => {
                  const isSelected = route.id === selectedRouteId;
                  const pts = route.path
                    .map((p) => {
                      const { x, y } = svgProjection.project(p);
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(" ");

                  const stroke = isSelected
                    ? route.category === "local_shortcut"
                      ? "#d97706"
                      : "#059669"
                    : "#94a3b8";

                  return (
                    <g
                      key={route.id}
                      onClick={() => onSelectRoute(route.id)}
                      className="cursor-pointer"
                    >
                      <polyline
                        points={pts}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                      />
                      <polyline
                        points={pts}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isSelected ? 6 : 3.5}
                        strokeDasharray={
                          route.category === "local_shortcut" ? "8 5" : undefined
                        }
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={isSelected ? 1 : 0.7}
                      />
                    </g>
                  );
                })}

              {origin && (() => {
                const { x, y } = svgProjection.project(origin.coordinates);
                return (
                  <g>
                    <circle cx={x} cy={y} r={11} fill="#0f172a" />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                    >
                      A
                    </text>
                  </g>
                );
              })()}

              {destination && (() => {
                const { x, y } = svgProjection.project(destination.coordinates);
                return (
                  <g>
                    <circle cx={x} cy={y} r={11} fill="#059669" />
                    <text
                      x={x}
                      y={y + 4}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                    >
                      B
                    </text>
                  </g>
                );
              })()}
            </svg>
          ) : (
            <div className="text-center max-w-sm">
              <p className="text-sm font-medium text-slate-700">
                Select an origin and destination in Accra to compare all routes.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Minimalist Map Legend */}
      <div className="absolute bottom-4 right-4 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-xs px-3 py-2 shadow-xs flex items-center gap-4 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          <Layers className="h-3.5 w-3.5 text-slate-500" />
          Routes
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-emerald-600" />
          Selected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-amber-600" />
          Shortcut
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-slate-400" />
          Alternative
        </span>
      </div>
    </div>
  );
}
