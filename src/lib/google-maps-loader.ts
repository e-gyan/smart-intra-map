export function getGoogleMapsApiKey(): string | undefined {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (!key || key === "your_restricted_browser_maps_api_key_here" || key === "your_google_maps_api_key_here") {
    return undefined;
  }
  return key;
}

export function getGoogleMapsMapId(): string {
  const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID?.trim();
  return mapId && mapId.length > 0 ? mapId : "DEMO_MAP_ID";
}

export function hasConfiguredGoogleMapsKey(): boolean {
  return Boolean(getGoogleMapsApiKey());
}
