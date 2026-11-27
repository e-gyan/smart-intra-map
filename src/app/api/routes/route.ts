import { NextRequest, NextResponse } from "next/server";
import { resolveAccraLocation } from "@/lib/ghana-post-gps";
import { decodePolyline } from "@/lib/polyline";
import {
  adjustDurationForMode,
  classifyStreetCategory,
  computeRoadBreakdown,
  formatDistance,
  formatDuration,
  generateAccraFallbackRoutes,
  inferSurfaceQuality,
  rankAndFilterRoutes,
  surfaceLabel,
} from "@/lib/route-classifier";
import type {
  LatLng,
  RouteOption,
  RouteSearchRequest,
  RouteSearchResponse,
  RouteStepSummary,
  TransportMode,
} from "@/types/routing";

interface GoogleRouteLegStep {
  distanceMeters?: number;
  navigationInstruction?: {
    instructions?: string;
  };
}

interface GoogleRouteResponseItem {
  distanceMeters?: number;
  duration?: string;
  description?: string;
  polyline?: {
    encodedPolyline?: string;
  };
  legs?: Array<{
    steps?: GoogleRouteLegStep[];
  }>;
}

function getApiKey(): string | undefined {
  const key = (
    process.env.GOOGLE_MAPS_SERVER_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  )?.trim();
  if (
    !key ||
    key === "your_google_maps_api_key_here" ||
    key === "your_restricted_browser_maps_api_key_here"
  ) {
    return undefined;
  }
  return key;
}

function toGoogleTravelMode(mode: TransportMode): "DRIVE" | "TWO_WHEELER" | "WALK" {
  switch (mode) {
    case "walking":
      return "WALK";
    case "okada":
      return "TWO_WHEELER";
    case "car":
    case "trotro":
      return "DRIVE";
  }
}

function parseGoogleDurationSeconds(duration?: string): number {
  if (!duration) return 900;
  const parsed = parseInt(duration.replace("s", ""), 10);
  return Number.isFinite(parsed) ? parsed : 900;
}

async function geocodeInAccra(
  query: string,
  apiKey: string
): Promise<{ label: string; coordinates: LatLng } | null> {
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", `${query}, Accra, Ghana`);
  url.searchParams.set("region", "gh");
  url.searchParams.set("key", apiKey);

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    status: string;
    results?: Array<{
      formatted_address: string;
      geometry: { location: { lat: number; lng: number } };
    }>;
  };

  if (data.status !== "OK" || !data.results?.length) return null;
  const first = data.results[0];
  return {
    label: first.formatted_address,
    coordinates: first.geometry.location,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RouteSearchRequest;
    const { originQuery, destinationQuery, originCoords, destinationCoords, preferences } =
      body;

    if (!originQuery?.trim() || !destinationQuery?.trim()) {
      return NextResponse.json(
        { error: "Both origin and destination are required." },
        { status: 400 }
      );
    }

    const apiKey = getApiKey();

    let origin = originCoords
      ? { label: originQuery.trim(), coordinates: originCoords, digitalAddress: undefined as string | undefined }
      : resolveAccraLocation(originQuery);

    let destination = destinationCoords
      ? { label: destinationQuery.trim(), coordinates: destinationCoords, digitalAddress: undefined as string | undefined }
      : resolveAccraLocation(destinationQuery);

    if (!origin && apiKey) {
      const geocoded = await geocodeInAccra(originQuery, apiKey);
      if (geocoded) origin = { ...geocoded, digitalAddress: undefined };
    }

    if (!destination && apiKey) {
      const geocoded = await geocodeInAccra(destinationQuery, apiKey);
      if (geocoded) destination = { ...geocoded, digitalAddress: undefined };
    }

    if (!origin || !destination) {
      return NextResponse.json(
        {
          error:
            "Could not locate one of the Accra addresses. Try an Accra landmark, street name, or GhanaPostGPS code (for example GA-183-8164).",
        },
        { status: 404 }
      );
    }

    // Attempt live Google Routes API when key is configured
    if (apiKey) {
      try {
        const googleRes = await fetch(
          "https://routes.googleapis.com/directions/v2:computeRoutes",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": apiKey,
              "X-Goog-FieldMask":
                "routes.duration,routes.distanceMeters,routes.description,routes.polyline.encodedPolyline,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction",
            },
            body: JSON.stringify({
              origin: {
                location: {
                  latLng: {
                    latitude: origin.coordinates.lat,
                    longitude: origin.coordinates.lng,
                  },
                },
              },
              destination: {
                location: {
                  latLng: {
                    latitude: destination.coordinates.lat,
                    longitude: destination.coordinates.lng,
                  },
                },
              },
              travelMode: toGoogleTravelMode(preferences.transportMode),
              computeAlternativeRoutes: true,
              routingPreference:
                preferences.transportMode === "walking"
                  ? undefined
                  : "TRAFFIC_AWARE",
              routeModifiers: {
                avoidHighways: preferences.roadPreference === "inner_pathways",
              },
              languageCode: "en-US",
              units: "METRIC",
            }),
            cache: "no-store",
          }
        );

        if (googleRes.ok) {
          const payload = (await googleRes.json()) as {
            routes?: GoogleRouteResponseItem[];
          };

          if (payload.routes && payload.routes.length > 0) {
            const enriched: RouteOption[] = payload.routes.map((item, idx) => {
              const distanceMeters = item.distanceMeters ?? 3000;
              const rawSeconds = parseGoogleDurationSeconds(item.duration);
              const rawSteps = item.legs?.[0]?.steps ?? [];

              const steps: RouteStepSummary[] = rawSteps.slice(0, 12).map((step) => {
                const instruction =
                  step.navigationInstruction?.instructions || "Continue along road";
                const category = classifyStreetCategory(instruction);
                const surface =
                  category === "main_road"
                    ? "paved"
                    : category === "pathway"
                    ? "mixed_feeder"
                    : "mostly_paved";
                return {
                  instruction,
                  streetName: instruction,
                  distanceMeters: step.distanceMeters ?? 250,
                  roadCategory: category,
                  surface,
                };
              });

              const breakdown = computeRoadBreakdown(steps);
              const surface = inferSurfaceQuality(breakdown);
              const durationSeconds = adjustDurationForMode(
                rawSeconds,
                distanceMeters,
                preferences.transportMode,
                breakdown
              );

              const category: RouteOption["category"] =
                breakdown.mainRoadPct >= 65
                  ? "main_artery"
                  : breakdown.pathwayPct >= 25
                  ? "local_shortcut"
                  : surface === "paved"
                  ? "all_paved"
                  : "inner_bypass";

              const label =
                category === "main_artery"
                  ? `Main Artery Route ${idx + 1}`
                  : category === "local_shortcut"
                  ? `Inner Shortcut Route ${idx + 1}`
                  : category === "all_paved"
                  ? `Paved Corridor Route ${idx + 1}`
                  : `Balanced Inner Bypass ${idx + 1}`;

              const path = item.polyline?.encodedPolyline
                ? decodePolyline(item.polyline.encodedPolyline)
                : [origin.coordinates, destination.coordinates];

              const highlights = item.description
                ? item.description.split(/,| and /i).map((s) => s.trim()).filter(Boolean)
                : ["Accra Road Network"];

              return {
                id: `google-route-${idx + 1}`,
                label,
                corridorSummary: item.description
                  ? `Via ${item.description}`
                  : "Via Accra Road Network",
                category,
                distanceMeters,
                distanceText: formatDistance(distanceMeters),
                durationSeconds,
                durationText: formatDuration(durationSeconds),
                surfaceQuality: surface,
                surfaceLabel: surfaceLabel(surface),
                roadBreakdown: breakdown,
                highlights,
                advisory:
                  surface === "paved"
                    ? "Primarily paved arterial roads with traffic-aware timing."
                    : surface === "mostly_paved"
                    ? "Mix of paved roads and neighborhood collector streets."
                    : "Includes inner pathways and feeder streets. Watch road surface.",
                path,
                steps,
                matchScore: 80,
                isRecommended: false,
                source: "google_routes",
              };
            });

            const ranked = rankAndFilterRoutes(enriched, preferences);
            const response: RouteSearchResponse = {
              origin: {
                label: origin.label,
                digitalAddress: origin.digitalAddress,
                coordinates: origin.coordinates,
              },
              destination: {
                label: destination.label,
                digitalAddress: destination.digitalAddress,
                coordinates: destination.coordinates,
              },
              routes: ranked,
              dataSource: "google_routes",
            };
            return NextResponse.json(response);
          }
        }
      } catch {
        // Fall through cleanly to Accra Corridor Engine if Routes API is restricted or unavailable
      }
    }

    const fallbackRoutes = generateAccraFallbackRoutes(
      origin.coordinates,
      destination.coordinates,
      origin.label,
      destination.label,
      preferences
    );

    const response: RouteSearchResponse = {
      origin: {
        label: origin.label,
        digitalAddress: origin.digitalAddress,
        coordinates: origin.coordinates,
      },
      destination: {
        label: destination.label,
        digitalAddress: destination.digitalAddress,
        coordinates: destination.coordinates,
      },
      routes: fallbackRoutes,
      dataSource: "accra_corridor_engine",
      notice: apiKey
        ? "Live Google Routes API did not return routes (check Routes API enablement in Google Cloud). Showing Accra Corridor Engine routes."
        : "Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local to enable live Google Maps and Routes API.",
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json(
      { error: "Unable to process route request." },
      { status: 500 }
    );
  }
}
