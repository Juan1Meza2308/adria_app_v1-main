import { cloudFunctions } from '../lib/firebase';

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

const calculateADRRoute = cloudFunctions.httpsCallable('calculateADRRoute');

export async function calculateRoute(
  origin: Coordinates,
  destination: Coordinates,
  waypoints?: Coordinates[]
): Promise<CercaliaRouteResult> {
  const result = await calculateADRRoute({
    origin,
    destination,
    waypoints: waypoints ?? [],
  });
  return result.data as CercaliaRouteResult;
}

// Geocoding not available as Cloud Function yet — placeholder
export async function geocode(address: string, _country = 'es'): Promise<GeocodeResult[]> {
  console.warn('[cercaliaService] geocode not yet available via Cloud Function');
  return [];
}

export async function reverseGeocode(_lat: number, _lng: number): Promise<GeocodeResult | null> {
  console.warn('[cercaliaService] reverseGeocode not yet available via Cloud Function');
  return null;
}
