/**
 * cercaliaService — cálculo de rutas ADR.
 *
 * 100% paridad con Adria Web: delega en la MISMA Cloud Function
 * `calculateADRRoute` (región europe-west1) que usa la web. Esa función proxea
 * al backend Nexus Geografics ADR (algoritmo de 3 fases: red europea → red
 * catalana si la ruta cruza Cataluña → resultado cosido) y mantiene la API key
 * de Cercalia en el servidor.
 *
 * Antes esta capa hacía una llamada REST directa a lb.cercalia.com/services/json
 * con la key embebida en el cliente y `weight=time`. Ahora todo el cálculo vive
 * en el backend compartido, idéntico a la web (`functions/src/cercaliaRouting.ts`).
 *
 * El shape público (CercaliaRouteResult / RouteStep / RouteBounds) se mantiene
 * intacto para no tocar routeStore ni los componentes de mapa/navegación.
 */

import { cloudFunctions } from '../lib/firebase';

export interface Coordinates {
  lat: number;
  lng: number;
  name?: string;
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

/** Opciones de vehículo ADR (paridad con la web). Todas opcionales. */
export interface ADRVehicleOptions {
  weight?: number; // kg
  height?: number; // metros
  width?: number; // metros
  length?: number; // metros
  tunnelCategory?: string; // categoría de túnel ADR A–E
}

export interface GeocodeResult {
  label: string;
  address: string;
  lat: number;
  lng: number;
  type: string;
}

// ─── Shape devuelto por la Cloud Function `calculateADRRoute` ──────────────────
// (idéntico al tipo CalculatedRouteResult de functions/src/cercaliaRouting.ts)

interface CFCoordinates {
  lat: number;
  lng: number;
}

interface CFRouteStep {
  step: number;
  instruction: string;
  maneuver: string;
  distance: number; // metros
  distanceFormatted: string;
  duration: number; // segundos
  durationFormatted: string;
  road?: string;
}

interface CFCalculatedRoute {
  distance: number; // metros
  distanceKm: number;
  duration: number; // segundos
  durationFormatted: string;
  geometry: CFCoordinates[];
  bounds: { southwest: CFCoordinates; northeast: CFCoordinates };
  instructions: CFRouteStep[];
  wkt: string;
}

const calculateADRRouteFn = cloudFunctions.httpsCallable<
  {
    origin: Coordinates;
    destination: Coordinates;
    waypoints?: Coordinates[];
    vehicleOptions?: ADRVehicleOptions;
    lang?: string;
  },
  CFCalculatedRoute
>('calculateADRRoute');

function computeBounds(points: CFCoordinates[]): RouteBounds | null {
  if (points.length === 0) return null;
  return {
    minLat: Math.min(...points.map((p) => p.lat)),
    maxLat: Math.max(...points.map((p) => p.lat)),
    minLng: Math.min(...points.map((p) => p.lng)),
    maxLng: Math.max(...points.map((p) => p.lng)),
  };
}

// ─── Vehículo ADR — paridad EXACTA con la web ─────────────────────────────────
// (src/pages/driver/DriverRouteDetail.tsx: vehicleOptions + classTunnelMap)

/** Dimensiones de camión ADR por defecto, idénticas a las que envía la web. */
export const DEFAULT_ADR_TRUCK = {
  weight: 40000, // kg
  width: 2.55, // m
  length: 16.5, // m
  defaultHeight: 4, // m (fallback cuando el driver no tiene altura configurada)
} as const;

// Mapa clase/división ADR → código de restricción de túnel (idéntico a la web).
const CLASS_TUNNEL_MAP: Record<string, string> = {
  '1': 'B',
  '1.1': 'B',
  '1.2': 'B',
  '1.3': 'C',
  '1.4': 'D',
  '1.5': 'D',
  '1.6': 'E',
  '2': 'C',
  '2.1': 'B',
  '2.2': 'A',
  '2.3': 'C',
  '3': 'D',
  '4.1': 'E',
  '4.2': 'C',
  '4.3': 'B',
  '5.1': 'D',
  '5.2': 'C',
  '6.1': 'D',
  '6.2': 'A',
  '7': 'B',
  '8': 'E',
  '9': 'E',
};

/**
 * Categoría de túnel ADR a partir de las clases de la mercancía.
 * Devuelve la categoría MÁS restrictiva (más cercana a 'A'). Sin mercancías → 'E'.
 * Réplica exacta del cálculo de la web.
 */
export function tunnelCategoryFromGoodsClasses(classes: string[]): string {
  const hierarchy = ['A', 'B', 'C', 'D', 'E'];
  let worst = 'E';
  for (const raw of classes) {
    const cls = (raw ?? '').trim();
    const code = CLASS_TUNNEL_MAP[cls] ?? 'E';
    if (hierarchy.indexOf(code) < hierarchy.indexOf(worst)) {
      worst = code;
    }
  }
  return worst;
}

/**
 * Construye las opciones de vehículo ADR idénticas a la web a partir de las
 * clases de mercancía y la altura del vehículo (default 4 m).
 */
export function buildADRVehicleOptions(
  goodsClasses: string[],
  vehicleHeight: number = DEFAULT_ADR_TRUCK.defaultHeight,
): ADRVehicleOptions {
  return {
    weight: DEFAULT_ADR_TRUCK.weight,
    height: vehicleHeight,
    width: DEFAULT_ADR_TRUCK.width,
    length: DEFAULT_ADR_TRUCK.length,
    tunnelCategory: tunnelCategoryFromGoodsClasses(goodsClasses),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

export async function calculateRoute(
  origin: Coordinates,
  destination: Coordinates,
  waypoints?: Coordinates[],
  vehicleOptions?: ADRVehicleOptions,
): Promise<CercaliaRouteResult> {
  if (
    !Number.isFinite(origin?.lat) ||
    !Number.isFinite(origin?.lng) ||
    !Number.isFinite(destination?.lat) ||
    !Number.isFinite(destination?.lng)
  ) {
    throw new Error('Coordenadas de origen o destino inválidas');
  }

  // Pre-check de cobertura (Europa aprox. lat 34-72, lng -25 a 45) para evitar
  // una llamada de red innecesaria. El backend también valida cobertura.
  const inEurope = (lat: number, lng: number) =>
    lat >= 34 && lat <= 72 && lng >= -25 && lng <= 45;

  if (
    !inEurope(origin.lat, origin.lng) ||
    !inEurope(destination.lat, destination.lng)
  ) {
    throw new Error(
      'Ruta fuera de cobertura. Cercalia solo calcula rutas dentro de Europa.',
    );
  }

  let data: CFCalculatedRoute;
  try {
    const res = await calculateADRRouteFn({
      origin,
      destination,
      waypoints: waypoints ?? [],
      vehicleOptions,
      lang: 'es',
    });
    data = res.data;
  } catch (e: any) {
    // Las HttpsError de la Cloud Function llegan con `.code` (p.ej.
    // 'functions/out-of-range') y `.message` ya traducido al español.
    const message =
      e?.message ?? 'Error desconocido contactando el servicio de rutas';
    throw new Error(message);
  }

  if (!data || !Array.isArray(data.geometry)) {
    throw new Error('El servicio de rutas no devolvió una ruta válida.');
  }

  const geometry: Coordinates[] = data.geometry.map((p) => ({
    lat: p.lat,
    lng: p.lng,
  }));

  const instructions: RouteStep[] = (data.instructions ?? []).map((i) => ({
    text: i.instruction,
    distanceM: i.distance,
    durationS: i.duration,
  }));

  const bounds: RouteBounds | null = data.bounds
    ? {
        minLat: data.bounds.southwest.lat,
        maxLat: data.bounds.northeast.lat,
        minLng: data.bounds.southwest.lng,
        maxLng: data.bounds.northeast.lng,
      }
    : computeBounds(data.geometry);

  return {
    geometry,
    instructions,
    distanceKm: data.distanceKm,
    durationMin: Math.round((data.duration ?? 0) / 60),
    bounds,
  };
}

// Geocoding se resuelve vía googlePlacesService.ts (igual que antes).
export async function geocode(
  _address: string,
  _country = 'es',
): Promise<GeocodeResult[]> {
  console.warn(
    '[cercaliaService] geocode no implementado; usa googlePlacesService.',
  );
  return [];
}

export async function reverseGeocode(
  _lat: number,
  _lng: number,
): Promise<GeocodeResult | null> {
  console.warn('[cercaliaService] reverseGeocode no implementado.');
  return null;
}
