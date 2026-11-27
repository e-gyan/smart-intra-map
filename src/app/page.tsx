"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { MapCanvas } from "@/components/MapCanvas";
import { RoutePanel } from "@/components/RoutePanel";
import type {
  LatLng,
  RouteOption,
  RoutePreferences,
  RouteSearchResponse,
} from "@/types/routing";

const DEFAULT_ORIGIN = "Kwame Nkrumah Circle Interchange";
const DEFAULT_DESTINATION = "Accra Mall";
const LIVE_LOCATION_LABEL = "My Current Location";

export default function HomePage() {
  const [originQuery, setOriginQuery] = useState(DEFAULT_ORIGIN);
  const [destinationQuery, setDestinationQuery] = useState(DEFAULT_DESTINATION);
  const [preferences, setPreferences] = useState<RoutePreferences>({
    transportMode: "car",
    roadPreference: "all",
    surfacePreference: "any",
  });

  const [result, setResult] = useState<RouteSearchResponse | null>(null);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapsReady, setMapsReady] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [gpsActive, setGpsActive] = useState(false);
  const watchIdRef = useRef<number | null>(null);

  const fetchRoutes = useCallback(
    async (
      originText: string,
      destinationText: string,
      prefs: RoutePreferences,
      overrideOriginCoords?: LatLng
    ) => {
      setLoading(true);
      setError(null);
      try {
        const useGpsOrigin =
          originText === LIVE_LOCATION_LABEL
            ? overrideOriginCoords ?? userLocation ?? undefined
            : overrideOriginCoords;

        const res = await fetch("/api/routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            originQuery: originText,
            destinationQuery: destinationText,
            originCoords: useGpsOrigin,
            preferences: prefs,
          }),
        });

        const data = (await res.json()) as RouteSearchResponse & {
          error?: string;
        };

        if (!res.ok) {
          setError(data.error ?? "Unable to compute routes.");
          setLoading(false);
          return;
        }

        setResult(data);
        setSelectedRouteId((prev) =>
          prev && data.routes.some((r) => r.id === prev)
            ? prev
            : data.routes[0]?.id ?? null
        );
        setLastUpdated(
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
      } catch {
        setError("Network error while fetching Accra routes.");
      } finally {
        setLoading(false);
      }
    },
    [userLocation]
  );

  // Load routes on preference changes
  useEffect(() => {
    fetchRoutes(originQuery, destinationQuery, preferences);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferences]);

  // Real-time traffic ETA refresh every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchRoutes(originQuery, destinationQuery, preferences);
    }, 60000);
    return () => clearInterval(interval);
  }, [fetchRoutes, originQuery, destinationQuery, preferences]);

  // Clean up GPS watcher on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== "undefined") {
        navigator.geolocation?.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const startLiveGps = useCallback(
    (setAsOrigin: boolean) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setError("Live GPS is not supported in this browser.");
        return;
      }

      setGpsActive(true);
      setError(null);

      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }

      let routedOnce = false;
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const coords: LatLng = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          };
          setUserLocation(coords);
          if (setAsOrigin && !routedOnce) {
            routedOnce = true;
            setOriginQuery(LIVE_LOCATION_LABEL);
            fetchRoutes(LIVE_LOCATION_LABEL, destinationQuery, preferences, coords);
          }
        },
        () => {
          setGpsActive(false);
          setError("Location permission denied. Allow browser location to use Live GPS.");
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
      );
    },
    [destinationQuery, fetchRoutes, preferences]
  );

  const handleToggleGps = () => {
    if (gpsActive && watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setGpsActive(false);
      return;
    }
    startLiveGps(false);
  };

  const handleSwap = () => {
    const nextOrigin = destinationQuery;
    const nextDestination = originQuery;
    setOriginQuery(nextOrigin);
    setDestinationQuery(nextDestination);
    fetchRoutes(nextOrigin, nextDestination, preferences);
  };

  const handleQuickPreset = (origin: string, destination: string) => {
    setOriginQuery(origin);
    setDestinationQuery(destination);
    fetchRoutes(origin, destination, preferences);
  };

  const routes: RouteOption[] = result?.routes ?? [];

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50">
      <Header
        dataSource={result?.dataSource ?? null}
        mapsReady={mapsReady}
      />

      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <RoutePanel
          originQuery={originQuery}
          destinationQuery={destinationQuery}
          preferences={preferences}
          routes={routes}
          selectedRouteId={selectedRouteId}
          loading={loading}
          error={error}
          notice={result?.notice}
          lastUpdated={lastUpdated}
          gpsActive={gpsActive}
          onOriginChange={setOriginQuery}
          onDestinationChange={setDestinationQuery}
          onUseCurrentLocation={() => startLiveGps(true)}
          onSwap={handleSwap}
          onPreferencesChange={setPreferences}
          onSearch={() => fetchRoutes(originQuery, destinationQuery, preferences)}
          onSelectRoute={setSelectedRouteId}
          onQuickPreset={handleQuickPreset}
        />

        <MapCanvas
          origin={result?.origin}
          destination={result?.destination}
          userLocation={userLocation}
          gpsActive={gpsActive}
          routes={routes}
          selectedRouteId={selectedRouteId}
          onSelectRoute={setSelectedRouteId}
          onToggleGps={handleToggleGps}
          onMapsReadyChange={setMapsReady}
        />
      </main>
    </div>
  );
}
