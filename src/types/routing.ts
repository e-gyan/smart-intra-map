export type TransportMode = "car" | "trotro" | "okada" | "walking";

export type RoadPreference = "all" | "main_roads" | "inner_pathways" | "shortcuts";

export type SurfacePreference = "any" | "paved_only";

export type SurfaceQuality = "paved" | "mostly_paved" | "mixed_feeder";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface AccraPlace {
  id: string;
  name: string;
  district: string;
  category: "landmark" | "transit_hub" | "corridor" | "commercial" | "digital_address";
  digitalAddress: string;
  streetName: string;
  coordinates: LatLng;
  aliases: string[];
}

export interface RoutePreferences {
  transportMode: TransportMode;
  roadPreference: RoadPreference;
  surfacePreference: SurfacePreference;
}

export interface RoadBreakdown {
  mainRoadPct: number;
  innerStreetPct: number;
  pathwayPct: number;
}

export interface RouteStepSummary {
  instruction: string;
  streetName: string;
  distanceMeters: number;
  roadCategory: "main_road" | "inner_street" | "pathway";
  surface: SurfaceQuality;
}

export interface RouteOption {
  id: string;
  label: string;
  corridorSummary: string;
  category: "main_artery" | "inner_bypass" | "local_shortcut" | "all_paved";
  distanceMeters: number;
  distanceText: string;
  durationSeconds: number;
  durationText: string;
  surfaceQuality: SurfaceQuality;
  surfaceLabel: string;
  roadBreakdown: RoadBreakdown;
  highlights: string[];
  advisory: string;
  trotroStops?: string[];
  path: LatLng[];
  steps: RouteStepSummary[];
  matchScore: number;
  isRecommended: boolean;
  source: "google_routes" | "accra_corridor_engine";
}

export interface RouteSearchRequest {
  originQuery: string;
  destinationQuery: string;
  originCoords?: LatLng;
  destinationCoords?: LatLng;
  preferences: RoutePreferences;
}

export interface RouteSearchResponse {
  origin: {
    label: string;
    digitalAddress?: string;
    coordinates: LatLng;
  };
  destination: {
    label: string;
    digitalAddress?: string;
    coordinates: LatLng;
  };
  routes: RouteOption[];
  dataSource: "google_routes" | "accra_corridor_engine";
  notice?: string;
}
