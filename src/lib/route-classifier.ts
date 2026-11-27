import type {
  LatLng,
  RoadBreakdown,
  RouteOption,
  RoutePreferences,
  RouteStepSummary,
  SurfaceQuality,
  TransportMode,
} from "@/types/routing";

const ACCRA_MAIN_ARTERIES = [
  "n1",
  "n4",
  "george walker bush",
  "liberation",
  "ring road",
  "spintex",
  "graphic road",
  "winneba",
  "independence ave",
  "28th february",
  "motorway",
  "achimota",
  "tetteh quarshie",
  "nsawam",
  "kanda highway",
  "cantonments road",
  "oxford street",
  "kojo thompson",
];

const ACCRA_FEEDER_HINTS = [
  "lane",
  "close",
  "alley",
  "link",
  "crescent",
  "path",
  "loop",
  "junction",
  "bypass",
  "feeder",
  "unpaved",
];

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

export function surfaceLabel(surface: SurfaceQuality): string {
  switch (surface) {
    case "paved":
      return "Fully Paved";
    case "mostly_paved":
      return "Mostly Paved";
    case "mixed_feeder":
      return "Mixed and Feeder";
  }
}

export function classifyStreetCategory(
  instructionOrName: string
): "main_road" | "inner_street" | "pathway" {
  const text = instructionOrName.toLowerCase();
  if (ACCRA_MAIN_ARTERIES.some((k) => text.includes(k))) {
    return "main_road";
  }
  if (ACCRA_FEEDER_HINTS.some((k) => text.includes(k))) {
    return "pathway";
  }
  return "inner_street";
}

export function computeRoadBreakdown(steps: RouteStepSummary[]): RoadBreakdown {
  const total = steps.reduce((acc, s) => acc + Math.max(s.distanceMeters, 1), 0);
  if (total === 0) {
    return { mainRoadPct: 60, innerStreetPct: 30, pathwayPct: 10 };
  }

  let main = 0;
  let inner = 0;
  let pathway = 0;

  for (const step of steps) {
    const d = Math.max(step.distanceMeters, 1);
    if (step.roadCategory === "main_road") main += d;
    else if (step.roadCategory === "pathway") pathway += d;
    else inner += d;
  }

  const mainRoadPct = Math.round((main / total) * 100);
  const pathwayPct = Math.round((pathway / total) * 100);
  const innerStreetPct = Math.max(0, 100 - mainRoadPct - pathwayPct);

  return { mainRoadPct, innerStreetPct, pathwayPct };
}

export function inferSurfaceQuality(breakdown: RoadBreakdown): SurfaceQuality {
  if (breakdown.pathwayPct <= 10 && breakdown.mainRoadPct >= 55) {
    return "paved";
  }
  if (breakdown.pathwayPct <= 28) {
    return "mostly_paved";
  }
  return "mixed_feeder";
}

export function adjustDurationForMode(
  baseDrivingSeconds: number,
  distanceMeters: number,
  mode: TransportMode,
  breakdown: RoadBreakdown
): number {
  switch (mode) {
    case "car":
      return Math.round(baseDrivingSeconds);
    case "trotro":
      // Trotros stop frequently along major corridors and wait at junctions
      return Math.round(baseDrivingSeconds * 1.32 + 180);
    case "okada":
      // Okadas bypass heavy main-road congestion and use inner shortcuts efficiently
      return Math.round(
        baseDrivingSeconds * (breakdown.pathwayPct >= 20 ? 0.68 : 0.76)
      );
    case "walking":
      // Average urban walking pace ~4.6 km/h (1.28 m/s)
      return Math.round(distanceMeters / 1.28);
  }
}

export function scoreRouteForPreferences(
  route: RouteOption,
  prefs: RoutePreferences,
  minDurationSeconds: number
): number {
  let score = 60;

  // Speed factor (0 to +22)
  const speedRatio = minDurationSeconds / Math.max(route.durationSeconds, 1);
  score += Math.round(speedRatio * 22);

  // Road preference alignment
  if (prefs.roadPreference === "main_roads") {
    score += Math.round(route.roadBreakdown.mainRoadPct * 0.28);
  } else if (prefs.roadPreference === "inner_pathways") {
    score += Math.round(
      (route.roadBreakdown.innerStreetPct + route.roadBreakdown.pathwayPct) * 0.28
    );
  } else if (prefs.roadPreference === "shortcuts") {
    score += Math.round(route.roadBreakdown.pathwayPct * 0.35);
    score += Math.round(speedRatio * 10);
  } else {
    // "all": balanced score favoring reliability and speed
    score += route.surfaceQuality === "paved" ? 8 : 4;
  }

  // Surface preference alignment
  if (prefs.surfacePreference === "paved_only") {
    if (route.surfaceQuality === "paved") score += 20;
    else if (route.surfaceQuality === "mostly_paved") score += 4;
    else score -= 35;
  }

  // Transport mode suitability
  if (prefs.transportMode === "trotro" && route.roadBreakdown.mainRoadPct >= 55) {
    score += 12;
  }
  if (prefs.transportMode === "okada" && route.roadBreakdown.pathwayPct >= 15) {
    score += 10;
  }
  if (prefs.transportMode === "walking" && route.distanceMeters <= 5000) {
    score += 8;
  }

  return Math.max(10, Math.min(99, score));
}

export function rankAndFilterRoutes(
  routes: RouteOption[],
  prefs: RoutePreferences
): RouteOption[] {
  if (routes.length === 0) return [];

  const minDuration = Math.min(...routes.map((r) => r.durationSeconds));

  const scored = routes.map((route) => ({
    ...route,
    matchScore: scoreRouteForPreferences(route, prefs, minDuration),
    isRecommended: false,
  }));

  // Keep paved routes prioritized when paved_only is enabled, while still showing alternatives clearly
  const filtered =
    prefs.surfacePreference === "paved_only"
      ? scored.filter((r) => r.surfaceQuality !== "mixed_feeder")
      : scored;

  const finalList = filtered.length > 0 ? filtered : scored;
  finalList.sort((a, b) => b.matchScore - a.matchScore);

  if (finalList.length > 0) {
    finalList[0].isRecommended = true;
  }

  return finalList;
}

function haversineMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function buildCurvedPath(origin: LatLng, destination: LatLng, offsetFactor: number): LatLng[] {
  const points: LatLng[] = [];
  const steps = 16;
  const dLat = destination.lat - origin.lat;
  const dLng = destination.lng - origin.lng;
  const perpLat = -dLng * offsetFactor;
  const perpLng = dLat * offsetFactor;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const curve = Math.sin(Math.PI * t);
    points.push({
      lat: Number((origin.lat + dLat * t + perpLat * curve).toFixed(6)),
      lng: Number((origin.lng + dLng * t + perpLng * curve).toFixed(6)),
    });
  }
  return points;
}

/**
 * Generates realistic multi-corridor Accra route options when Google Routes API
 * is not configured yet, preserving the exact UX and preference engine.
 */
export function generateAccraFallbackRoutes(
  origin: LatLng,
  destination: LatLng,
  originLabel: string,
  destinationLabel: string,
  prefs: RoutePreferences
): RouteOption[] {
  const straightMeters = Math.max(1200, haversineMeters(origin, destination));

  const templates: Array<{
    id: string;
    label: string;
    corridorSummary: string;
    category: RouteOption["category"];
    distanceMultiplier: number;
    speedMps: number;
    curveOffset: number;
    breakdown: RoadBreakdown;
    surface: SurfaceQuality;
    highlights: string[];
    advisory: string;
    trotroStops: string[];
    streets: Array<{
      name: string;
      category: RouteStepSummary["roadCategory"];
      surface: SurfaceQuality;
      share: number;
    }>;
  }> = [
    {
      id: "accra-main-artery",
      label: "Main Artery Corridor",
      corridorSummary: "Via Liberation Road and Ring Road Central",
      category: "main_artery",
      distanceMultiplier: 1.32,
      speedMps: 7.4,
      curveOffset: 0.14,
      breakdown: { mainRoadPct: 82, innerStreetPct: 14, pathwayPct: 4 },
      surface: "paved",
      highlights: ["Liberation Road", "37 Roundabout", "Ring Road Central"],
      advisory: "Fully paved dual carriageway. Heavy peak-hour congestion possible.",
      trotroStops: ["37 Station", "Flagstaff House", "Circle Overpass"],
      streets: [
        { name: "Connector onto Liberation Road", category: "inner_street", surface: "paved", share: 0.14 },
        { name: "Liberation Road (Main Artery)", category: "main_road", surface: "paved", share: 0.48 },
        { name: "Ring Road Central", category: "main_road", surface: "paved", share: 0.34 },
        { name: `Final approach to ${destinationLabel}`, category: "pathway", surface: "paved", share: 0.04 },
      ],
    },
    {
      id: "accra-inner-bypass",
      label: "Balanced Inner Bypass",
      corridorSummary: "Via Cantonments, Labone, and Osu Badu Inner Streets",
      category: "inner_bypass",
      distanceMultiplier: 1.21,
      speedMps: 8.1,
      curveOffset: -0.11,
      breakdown: { mainRoadPct: 38, innerStreetPct: 46, pathwayPct: 16 },
      surface: "mostly_paved",
      highlights: ["Switchback Road", "Labone Link", "Osu Badu Street"],
      advisory: "Bypasses main junction gridlock using neighborhood collector streets.",
      trotroStops: ["Labone Junction", "Danquah Circle", "Dzorwulu"],
      streets: [
        { name: "Main corridor entry", category: "main_road", surface: "paved", share: 0.38 },
        { name: "Neighborhood collector streets", category: "inner_street", surface: "paved", share: 0.46 },
        { name: "Short connector lane", category: "pathway", surface: "mostly_paved", share: 0.16 },
      ],
    },
    {
      id: "accra-local-shortcut",
      label: "Local Shortcut and Pathways",
      corridorSummary: "Via Inner Quarter Lanes and Feeder Cut-Through",
      category: "local_shortcut",
      distanceMultiplier: 1.09,
      speedMps: 7.9,
      curveOffset: 0.03,
      breakdown: { mainRoadPct: 18, innerStreetPct: 42, pathwayPct: 40 },
      surface: "mixed_feeder",
      highlights: ["Inner Quarter Lane", "Feeder Cut-Through", "Local Footbridge Link"],
      advisory: "Shortest distance through inner pathways. Includes unpaved feeder segments.",
      trotroStops: ["Local Junction Drop-Off"],
      streets: [
        { name: `Exit ${originLabel} via local street`, category: "inner_street", surface: "mostly_paved", share: 0.42 },
        { name: "Inner quarter pathway and feeder cut-through", category: "pathway", surface: "mixed_feeder", share: 0.4 },
        { name: "Collector road into destination", category: "main_road", surface: "paved", share: 0.18 },
      ],
    },
    {
      id: "accra-paved-comfort",
      label: "All-Paved Comfort Route",
      corridorSummary: "Via N1 Highway and Airport Residential Boulevard",
      category: "all_paved",
      distanceMultiplier: 1.41,
      speedMps: 9.2,
      curveOffset: -0.22,
      breakdown: { mainRoadPct: 90, innerStreetPct: 10, pathwayPct: 0 },
      surface: "paved",
      highlights: ["N1 George Walker Bush Highway", "Airport Bypass", "Paved Boulevard"],
      advisory: "Smooth asphalt throughout. Ideal for low-clearance sedans and rainy weather.",
      trotroStops: ["Dzorwulu Junction", "Airport Second", "Tetteh Quarshie"],
      streets: [
        { name: "N1 George Walker Bush Highway", category: "main_road", surface: "paved", share: 0.62 },
        { name: "Airport Residential Boulevard", category: "main_road", surface: "paved", share: 0.28 },
        { name: `Direct paved approach to ${destinationLabel}`, category: "inner_street", surface: "paved", share: 0.1 },
      ],
    },
  ];

  const generated: RouteOption[] = templates.map((tpl) => {
    const distanceMeters = Math.round(straightMeters * tpl.distanceMultiplier);
    const baseDrivingSeconds = Math.round(distanceMeters / tpl.speedMps);
    const durationSeconds = adjustDurationForMode(
      baseDrivingSeconds,
      distanceMeters,
      prefs.transportMode,
      tpl.breakdown
    );

    const steps: RouteStepSummary[] = tpl.streets.map((st, idx) => ({
      instruction:
        idx === 0
          ? `Depart ${originLabel} along ${st.name}`
          : idx === tpl.streets.length - 1
          ? `Continue on ${st.name}`
          : `Take ${st.name}`,
      streetName: st.name,
      distanceMeters: Math.round(distanceMeters * st.share),
      roadCategory: st.category,
      surface: st.surface,
    }));

    return {
      id: tpl.id,
      label: tpl.label,
      corridorSummary: tpl.corridorSummary,
      category: tpl.category,
      distanceMeters,
      distanceText: formatDistance(distanceMeters),
      durationSeconds,
      durationText: formatDuration(durationSeconds),
      surfaceQuality: tpl.surface,
      surfaceLabel: surfaceLabel(tpl.surface),
      roadBreakdown: tpl.breakdown,
      highlights: tpl.highlights,
      advisory: tpl.advisory,
      trotroStops: prefs.transportMode === "trotro" ? tpl.trotroStops : undefined,
      path: buildCurvedPath(origin, destination, tpl.curveOffset),
      steps,
      matchScore: 75,
      isRecommended: false,
      source: "accra_corridor_engine",
    };
  });

  return rankAndFilterRoutes(generated, prefs);
}
