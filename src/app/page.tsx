"use client";

import { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/Header";
import { MapCanvas } from "@/components/MapCanvas";
import { RoutePanel } from "@/components/RoutePanel";
import type {
  RouteOption,
  RoutePreferences,
  RouteSearchResponse,
} from "@/types/routing";

const DEFAULT_ORIGIN = "Kwame Nkrumah Circle Interchange";
const DEFAULT_DESTINATION = "Accra Mall";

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

  const fetchRoutes = useCallback(
    async (
      originText: string,
      destinationText: string,
      prefs: RoutePreferences
    ) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            originQuery: originText,
            destinationQuery: destinationText,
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
        setSelectedRouteId(data.routes[0]?.id ?? null);
      } catch {
        setError("Network error while fetching Accra routes.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchRoutes(originQuery, destinationQuery, preferences);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferences]);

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
          onOriginChange={setOriginQuery}
          onDestinationChange={setDestinationQuery}
          onSwap={handleSwap}
          onPreferencesChange={setPreferences}
          onSearch={() => fetchRoutes(originQuery, destinationQuery, preferences)}
          onSelectRoute={setSelectedRouteId}
          onQuickPreset={handleQuickPreset}
        />

        <MapCanvas
          origin={result?.origin}
          destination={result?.destination}
          routes={routes}
          selectedRouteId={selectedRouteId}
          onSelectRoute={setSelectedRouteId}
          onMapsReadyChange={setMapsReady}
        />
      </main>
    </div>
  );
}
