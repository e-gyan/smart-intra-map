import { ACCRA_PLACES, GREATER_ACCRA_GPS_DISTRICTS } from "@/data/accra-places";
import type { AccraPlace, LatLng } from "@/types/routing";

const GHANA_POST_GPS_REGEX = /^([A-Z]{2})-(\d{3})-(\d{4})$/;

export interface ResolvedLocation {
  label: string;
  digitalAddress?: string;
  coordinates: LatLng;
  matchedPlace?: AccraPlace;
}

export function normalizeDigitalAddress(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

export function isGhanaPostGPS(input: string): boolean {
  return GHANA_POST_GPS_REGEX.test(normalizeDigitalAddress(input));
}

/**
 * Resolves an Accra landmark, street name, or GhanaPostGPS digital address
 * into coordinates using our Accra gazetteer and district grid fallback.
 */
export function resolveAccraLocation(query: string): ResolvedLocation | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  const normalizedCode = normalizeDigitalAddress(trimmed);
  const lower = trimmed.toLowerCase();

  // 1. Exact GhanaPostGPS match in curated Accra places
  const byDigitalAddress = ACCRA_PLACES.find(
    (p) => p.digitalAddress.toUpperCase() === normalizedCode
  );
  if (byDigitalAddress) {
    return {
      label: `${byDigitalAddress.name} (${byDigitalAddress.digitalAddress})`,
      digitalAddress: byDigitalAddress.digitalAddress,
      coordinates: byDigitalAddress.coordinates,
      matchedPlace: byDigitalAddress,
    };
  }

  // 2. Valid Greater Accra GhanaPostGPS code pattern -> deterministic district offset
  const gpsMatch = normalizedCode.match(GHANA_POST_GPS_REGEX);
  if (gpsMatch) {
    const [, prefix, areaStr, streetStr] = gpsMatch;
    const districtInfo = GREATER_ACCRA_GPS_DISTRICTS[prefix];
    if (districtInfo) {
      const areaNum = parseInt(areaStr, 10);
      const streetNum = parseInt(streetStr, 10);
      const latOffset = ((areaNum % 40) - 20) * 0.0009;
      const lngOffset = ((streetNum % 40) - 20) * 0.0009;
      return {
        label: `${normalizedCode} · ${districtInfo.district}`,
        digitalAddress: normalizedCode,
        coordinates: {
          lat: Number((districtInfo.center.lat + latOffset).toFixed(6)),
          lng: Number((districtInfo.center.lng + lngOffset).toFixed(6)),
        },
      };
    }
  }

  // 3. Name, alias, street, or district match
  const byText = ACCRA_PLACES.find(
    (p) =>
      p.name.toLowerCase().includes(lower) ||
      p.streetName.toLowerCase().includes(lower) ||
      p.district.toLowerCase().includes(lower) ||
      p.aliases.some((alias) => alias.toLowerCase().includes(lower))
  );

  if (byText) {
    return {
      label: byText.name,
      digitalAddress: byText.digitalAddress,
      coordinates: byText.coordinates,
      matchedPlace: byText,
    };
  }

  return null;
}

export function searchAccraPlaces(query: string): AccraPlace[] {
  const q = query.trim().toLowerCase();
  if (!q) return ACCRA_PLACES.slice(0, 8);

  const normalizedCode = normalizeDigitalAddress(query);
  const matches = ACCRA_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.district.toLowerCase().includes(q) ||
      p.streetName.toLowerCase().includes(q) ||
      p.digitalAddress.toUpperCase().includes(normalizedCode) ||
      p.aliases.some((a) => a.toLowerCase().includes(q))
  );

  // If user typed a valid Greater Accra GhanaPostGPS code not in static list, offer it directly
  if (matches.length === 0 && isGhanaPostGPS(query)) {
    const resolved = resolveAccraLocation(query);
    if (resolved) {
      return [
        {
          id: `gps-${normalizedCode}`,
          name: resolved.label,
          district: "Greater Accra Digital Address",
          category: "digital_address",
          digitalAddress: normalizedCode,
          streetName: "GhanaPostGPS Grid Coordinate",
          coordinates: resolved.coordinates,
          aliases: [normalizedCode],
        },
      ];
    }
  }

  return matches.slice(0, 8);
}
