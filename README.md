# Smart Intra Map - Accra, Ghana

**Version:** `0.2.0` (Accra MVP)  
**Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, `@vis.gl/react-google-maps`, Google Maps JavaScript API, Google Routes API

---

## 1. Product Overview

**Smart Intra Map** is an intra-city navigation application purpose-built for the Ghanaian road network, starting with Greater Accra. Standard mapping tools optimize for single-metric highway ETA. In Accra, however, multiple viable corridors - main arteries, neighborhood collector streets, inner pathways, and feeder shortcuts - serve the same destination with very different congestion, surface quality, and transport-mode tradeoffs.

Smart Intra Map surfaces **all viable routes side by side** and gives users direct control over how they travel.

### Core Value Proposition (Accra MVP)
- **Road-Type Transparency:** Every proposed route breaks down its share of Main Roads, Inner Streets, and Pathways or Shortcuts.
- **Surface Condition Awareness:** Classifies routes as `Fully Paved`, `Mostly Paved`, or `Mixed and Feeder`, with a one-click `Paved Only` filter.
- **Hybrid Ghanaian Addressing:** Resolves popular Accra landmarks, street names, transit hubs, and **GhanaPostGPS** digital addresses (for example `GA-183-8164`, `GD-041-2910`).
- **Local Transport Modes:** Adapts route ranking, ETAs, and transit stops for **Car**, **Trotro**, **Okada**, and **Walking**.

---

## 2. System Architecture

```mermaid
flowchart LR
    U[User Browser] --> UI[Next.js Client UI\nHeader, RoutePanel, MapCanvas]
    UI -->|GET /api/places| PL[/api/places\nAccra Gazetteer and GhanaPostGPS/]
    UI -->|POST /api/routes| RT[/api/routes\nRouting Orchestrator/]
    UI -->|Client Map Tiles| GMJS[Google Maps JS API]
    RT --> GPS[GhanaPostGPS and Accra Resolver]
    RT --> GR[Google Routes API v2\ncomputeAlternativeRoutes]
    RT --> RC[Accra Route Classifier\nRoad Type, Surface, Mode Scoring]
    GR --> RC
    RC --> UI
```

### Architectural Principles
1. **Server-Mediated Routing:** All route calculation and preference ranking runs through `/api/routes`, keeping server keys protected and ensuring consistent classification across clients.
2. **Graceful Degradation:** When `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is configured, Smart Intra Map renders live Google Maps tiles and queries Google Routes API v2. Before a key is added, Smart Intra Map automatically runs on its built-in **Accra Corridor Preview Engine** so the full UX remains testable immediately.
3. **Strict Type Safety:** Shared domain contracts in `src/types/routing.ts` govern both API routes and UI components.

---

## 3. Directory and Component Inventory

| Path | Layer | Responsibility |
| :--- | :--- | :--- |
| `src/app/page.tsx` | UI Entrypoint | Orchestrates search state, preferences, selected route, and map synchronization. |
| `src/app/layout.tsx` | App Shell | Root HTML metadata, global styling, and responsive viewport setup. |
| `src/components/Header.tsx` | UI Component | Minimalist top navigation bar with brand identity, version badge, and live map status. |
| `src/components/RoutePanel.tsx` | UI Component | Origin and destination search with Accra autocomplete, transport mode tabs, road and surface filters, route comparison cards, and turn-by-turn street breakdown. |
| `src/components/MapCanvas.tsx` | UI Component | Interactive `@vis.gl/react-google-maps` canvas with `AdvancedMarker`, clickable multi-route polylines, auto-bounds fitting, and interactive SVG fallback preview. |
| `src/app/api/routes/route.ts` | API Route | Resolves Accra locations, queries Google Routes API v2 with alternative routes, classifies roads, and returns ranked options. |
| `src/app/api/places/route.ts` | API Route | Instant autocomplete across Accra landmarks, corridors, transit hubs, and GhanaPostGPS codes. |
| `src/lib/route-classifier.ts` | Domain Engine | Classifies Accra road categories, infers surface quality, adjusts ETAs by transport mode, and scores routes against user preferences. |
| `src/lib/ghana-post-gps.ts` | Domain Engine | Validates and resolves Greater Accra GhanaPostGPS codes (`GA`, `GL`, `GD`, `GM`, `GT`, `GS`, `GE`, `GW`, `GZ`) and curated Accra places. |
| `src/lib/google-maps-loader.ts` | Client Config | Reads client Google Maps key and Map ID safely from environment variables. |
| `src/lib/polyline.ts` | Utility | Decodes Google encoded polylines into coordinate arrays. |
| `src/lib/version.ts` | Metadata | Single source of truth for structured application versioning. |
| `src/data/accra-places.ts` | Data | Curated Greater Accra landmarks, transit hubs, corridors, and GhanaPostGPS district centroids. |
| `src/types/routing.ts` | Types | Shared TypeScript interfaces for routing, preferences, and places. |

---

## 4. API Reference

### `GET /api/places?q=<query>`
Returns matching Accra landmarks, corridors, transit hubs, or validated GhanaPostGPS digital addresses.

### `POST /api/routes`
Computes and ranks all viable routes between origin and destination.

**Request Body:**
```json
{
  "originQuery": "Kwame Nkrumah Circle Interchange",
  "destinationQuery": "Accra Mall",
  "preferences": {
    "transportMode": "car",
    "roadPreference": "all",
    "surfacePreference": "any"
  }
}
```

**Response Summary:**
- `origin` and `destination`: Resolved labels, coordinates, and optional digital address.
- `routes`: Ranked array of `RouteOption` objects containing ETA, distance, road breakdown percentages, surface quality, advisories, optional Trotro stops, decoded coordinates, and street steps.
- `dataSource`: `"google_routes"` or `"accra_corridor_engine"`.

---

## 5. Setup and Configuration

### Prerequisites
- Node.js 20 or newer
- npm 10 or newer
- A Google Cloud project with **Maps JavaScript API**, **Routes API**, **Places API**, and **Geocoding API** enabled

### Installation
```bash
npm install
cp .env.example .env.local
```

Add your restricted keys to `.env.local` (this file is git-ignored so keys never appear on GitHub):
```env
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_restricted_browser_maps_api_key
NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID=
GOOGLE_MAPS_SERVER_API_KEY=your_server_only_routes_and_geocoding_key
```

### API Key Security Best Practices
- Restrict `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` by **HTTP referrers** and **Maps JavaScript API** only.
- Keep `GOOGLE_MAPS_SERVER_API_KEY` strictly server-side and restrict it to **Routes API** and **Geocoding API**.
- Store production keys in your hosting provider's Secrets or Environment Variables panel, never in source code.

### Running Locally
```bash
npm run dev
```
Open `http://localhost:3000`.

### Quality Checks
```bash
npm run typecheck
npm run build
```

---

## 6. Versioning Policy

Smart Intra Map follows **Semantic Versioning (`MAJOR.MINOR.PATCH`)** tracked in both `package.json` and `src/lib/version.ts`:
- **MAJOR:** Breaking architectural or API contract changes.
- **MINOR:** New user-facing features, cities, or routing capabilities.
- **PATCH:** Bug fixes, data updates, and UI refinements.

---

## 7. Changelog

### `v0.2.0` - Real-Time Traffic, Live GPS, and Local Key Isolation (2026-11-27)
- Migrated Google Maps API key into git-ignored `.env.local` and restored `.env.example` to safe placeholders.
- Added real-time Google Maps `TrafficLayer` with a `Live Traffic` toggle on `MapCanvas`.
- Added live browser GPS tracking (`navigator.geolocation.watchPosition`) with a live user marker and one-click `Use My Location` origin routing.
- Added 60-second automatic traffic-aware ETA refresh and a manual live refresh button in `RoutePanel`.

### `v0.1.3` - Hyphen Formatting Standardization (2026-11-27)
- Replaced all em-dash characters with standard hyphens (`-`) across UI labels, page metadata, and `README.md`.

### `v0.1.2` - Brand Rename to Smart Intra Map (2026-11-27)
- Renamed application identity to **Smart Intra Map** across app metadata, header UI, `package.json`, and `README.md`.

### `v0.1.1` - Google Maps Platform SDK and Key Security Upgrade (2026-11-27)
- Migrated `MapCanvas` to `@vis.gl/react-google-maps` with `APIProvider`, `Map`, and `AdvancedMarker` (removing legacy `google.maps.Marker`).
- Added mandatory `mapId` support (`NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` with `DEMO_MAP_ID` fallback) and `internalUsageAttributionIds`.
- Hardened split client and server API key configuration in `.env.example`, `src/lib/google-maps-loader.ts`, and `src/app/api/routes/route.ts` to prevent key exposure on GitHub.
- Updated `README.md` with split-key security practices and `v0.1.1` changelog.

### `v0.1.0` - Accra MVP Foundation (2026-11-27)
- Initialized Next.js 15 TypeScript full-stack architecture.
- Built Google Maps JavaScript API canvas with clickable multi-route polylines and graceful corridor preview fallback.
- Implemented Google Routes API v2 integration with Accra road-type classification (Main Roads, Inner Streets, Pathways and Shortcuts).
- Added road surface awareness (`Fully Paved`, `Mostly Paved`, `Mixed and Feeder`) and `Paved Only` filtering.
- Added Accra landmark, street, and GhanaPostGPS digital address autocomplete and resolution.
- Added transport-mode support for Car, Trotro (with transit stops), Okada, and Walking.
- Authored enterprise documentation in `README.md`.
