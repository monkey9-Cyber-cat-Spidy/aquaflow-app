import * as Location from "expo-location";

export type GeoAddress = { line1: string; line2: string; city: string; state: string; pincode: string; lat: number; lon: number };

/**
 * Current position → street address via OpenStreetMap Nominatim (free, no key).
 * Nominatim's policy asks for an identifying User-Agent and ≤1 request/second;
 * we only call it when the user taps "Use current location".
 */
export async function locateMe(): Promise<GeoAddress> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== "granted") throw new Error("Location permission was denied. You can still type the address.");
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const { latitude: lat, longitude: lon } = pos.coords;
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lon}`, {
    headers: { "User-Agent": "AquaFlow-Mobile/1.0 (assignment demo)", "Accept-Language": "en-IN" },
  });
  if (!res.ok) throw new Error("Couldn't look up the address for your location.");
  const j = await res.json();
  const a = j.address ?? {};
  return {
    line1: [a.house_number, a.building, a.road].filter(Boolean).join(", ") || a.neighbourhood || "",
    line2: [a.neighbourhood, a.suburb].filter(Boolean).join(", "),
    city: a.city || a.town || a.village || a.county || "",
    state: a.state || "",
    pincode: (a.postcode || "").replace(/\s/g, ""),
    lat,
    lon,
  };
}

/** One OSM raster tile around a point plus where the point sits inside it (0–1). */
export function osmTile(lat: number, lon: number, zoom = 16) {
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n;
  const rad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  return {
    url: `https://tile.openstreetmap.org/${zoom}/${Math.floor(x)}/${Math.floor(y)}.png`,
    fx: x - Math.floor(x),
    fy: y - Math.floor(y),
  };
}
