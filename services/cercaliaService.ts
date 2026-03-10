const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
const PROXY_URL = `${SUPABASE_URL}/functions/v1/cercalia-proxy`;

const defaultHeaders = {
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
};

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface RouteStep {
  text: string;
  distanceM: number;
  durationS: number;
}

export interface RouteBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface CercaliaRouteResult {
  geometry: Coordinates[];
  instructions: RouteStep[];
  distanceKm: number;
  durationMin: number;
  bounds: RouteBounds | null;
}

export interface GeocodeResult {
  label: string;
  address: string;
  lat: number;
  lng: number;
  type: string;
}

export async function calculateRoute(
  origin: Coordinates,
  destination: Coordinates,
  waypoints?: Coordinates[]
): Promise<CercaliaRouteResult> {
  const params = new URLSearchParams({
    cmd: 'route',
    originLat: String(origin.lat),
    originLng: String(origin.lng),
    destLat: String(destination.lat),
    destLng: String(destination.lng),
  });

  if (waypoints && waypoints.length > 0) {
    params.set('waypoints', JSON.stringify(waypoints));
  }

  const res = await fetch(`${PROXY_URL}?${params}`, { headers: defaultHeaders });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error ?? `Cercalia route error ${res.status}`);
  }
  return res.json();
}

export async function geocode(
  address: string,
  country = 'es'
): Promise<GeocodeResult[]> {
  const params = new URLSearchParams({ cmd: 'geocode', address, country });
  const res = await fetch(`${PROXY_URL}?${params}`, { headers: defaultHeaders });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error ?? `Cercalia geocode error ${res.status}`);
  }
  const data = await res.json();
  return data.results ?? [];
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<GeocodeResult | null> {
  const params = new URLSearchParams({
    cmd: 'reversegeocode',
    lat: String(lat),
    lng: String(lng),
  });
  const res = await fetch(`${PROXY_URL}?${params}`, { headers: defaultHeaders });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error ?? `Cercalia reversegeocode error ${res.status}`);
  }
  const data = await res.json();
  return data.result ?? null;
}
