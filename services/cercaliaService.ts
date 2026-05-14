/**
 * cercaliaService — cliente directo contra la API JSON de Cercalia.
 *
 * Paridad con Adria Web (`services/cercaliaService.ts:522-740`):
 *  - Endpoint: https://lb.cercalia.com/services/json
 *  - cmd=route, carType=truck, rimp=true (ADR activo)
 *  - Coordenadas en EPSG:3395 (Mercator)
 *  - Respuesta: WKT LINESTRING (EPSG:4326) + stages.sub_stage[] con instrucciones
 *
 * La key es la misma que usa la web (`index.html:16`). Si se rota, cambiar también allá.
 */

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

const CERCALIA_KEY =
  process.env.EXPO_PUBLIC_CERCALIA_KEY ??
  '78b387ec17925d916d6b8094a1bac0ff77eee9a427e39f7a74c8276d300979c1';
const CERCALIA_URL = 'https://lb.cercalia.com/services/json';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers (portados de Adria Web)
// ─────────────────────────────────────────────────────────────────────────────

function toMercator(lat: number, lng: number): { x: number; y: number } {
  const a = 6378137;
  const e = 0.0818191908426215;
  const x = (lng * Math.PI * a) / 180;
  const latRad = (lat * Math.PI) / 180;
  const sinLat = Math.sin(latRad);
  const y =
    a *
    Math.log(
      Math.tan(Math.PI / 4 + latRad / 2) *
        Math.pow((1 - e * sinLat) / (1 + e * sinLat), e / 2),
    );
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
}

function parseCoordPairs(coordsStr: string): Coordinates[] {
  return coordsStr
    .split(',')
    .map((pair) => {
      const parts = pair.trim().split(/\s+/).map(Number);
      if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        return { lng: parts[0], lat: parts[1] } as Coordinates;
      }
      return null;
    })
    .filter((p): p is Coordinates => p !== null);
}

function parseWktGeometry(wkt: string): Coordinates[] {
  if (!wkt || typeof wkt !== 'string') return [];
  const coords: Coordinates[] = [];

  const multiMatch = wkt.match(/MULTILINESTRING\s*\(\((.+)\)\)/i);
  if (multiMatch) {
    const segments = multiMatch[1].split('),(').map((s) => s.replace(/[()]/g, ''));
    for (const segment of segments) coords.push(...parseCoordPairs(segment));
    return coords;
  }

  const lineMatch = wkt.match(/LINESTRING\s*\((.+)\)/i);
  if (lineMatch) return parseCoordPairs(lineMatch[1]);

  return coords;
}

function parseTimeToSeconds(timeStr: string | number | undefined | null): number {
  if (!timeStr) return 0;
  if (typeof timeStr === 'number') return timeStr;
  const parts = timeStr.split(':');
  if (parts.length === 3) {
    return parseInt(parts[0], 10) * 3600 + parseInt(parts[1], 10) * 60 + parseInt(parts[2], 10);
  }
  return parseFloat(timeStr) || 0;
}

function getValue(field: unknown): string {
  if (field == null) return '';
  if (typeof field === 'string') return field;
  if (typeof field === 'object') {
    const obj = field as Record<string, unknown>;
    return (obj.$valor as string) || (obj.value as string) || '';
  }
  return String(field);
}

function toArray<T>(v: T | T[] | undefined): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function stripHtml(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, '. ')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function extractInstructions(data: any): RouteStep[] {
  const out: RouteStep[] = [];
  try {
    const stages = data?.cercalia?.route?.stages;
    const stageArr = toArray(stages?.stage);
    for (const stage of stageArr) {
      const subs = toArray((stage as any)?.sub_stage);
      if (subs.length > 0) {
        for (const sub of subs as any[]) {
          const text = stripHtml(getValue(sub.desc) || sub.name || 'Continuar');
          const distM = parseFloat(getValue(sub.dist_meters)) || 0;
          const timeS = parseFloat(getValue(sub.time_seconds)) || 0;
          out.push({ text, distanceM: distM, durationS: timeS });
        }
      } else {
        const text = stripHtml(getValue((stage as any).desc) || (stage as any).name || '');
        const distM =
          parseFloat(getValue((stage as any).dist_meters)) ||
          (parseFloat((stage as any).dist) || 0) * 1000;
        const timeS = parseTimeToSeconds(getValue((stage as any).time) || (stage as any).time);
        if (text) out.push({ text, distanceM: distM, durationS: timeS });
      }
    }
  } catch (e) {
    console.warn('[cercaliaService] extractInstructions error:', e);
  }
  return out;
}

function computeBounds(points: Coordinates[]): RouteBounds | null {
  if (points.length === 0) return null;
  return {
    minLat: Math.min(...points.map((p) => p.lat)),
    maxLat: Math.max(...points.map((p) => p.lat)),
    minLng: Math.min(...points.map((p) => p.lng)),
    maxLng: Math.max(...points.map((p) => p.lng)),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

export async function calculateRoute(
  origin: Coordinates,
  destination: Coordinates,
  waypoints?: Coordinates[],
): Promise<CercaliaRouteResult> {
  if (
    !Number.isFinite(origin?.lat) ||
    !Number.isFinite(origin?.lng) ||
    !Number.isFinite(destination?.lat) ||
    !Number.isFinite(destination?.lng)
  ) {
    throw new Error('Coordenadas de origen o destino inválidas');
  }

  // Cercalia solo cubre Europa (aprox. lat 34-72, lng -25 a 45)
  const inEurope = (lat: number, lng: number) =>
    lat >= 34 && lat <= 72 && lng >= -25 && lng <= 45;

  if (!inEurope(origin.lat, origin.lng) || !inEurope(destination.lat, destination.lng)) {
    throw new Error('Ruta fuera de cobertura. Cercalia solo calcula rutas dentro de Europa.');
  }

  const o = toMercator(origin.lat, origin.lng);
  const d = toMercator(destination.lat, destination.lng);

  const params = new URLSearchParams({
    key: CERCALIA_KEY,
    cmd: 'route',
    mo_o: `${o.x},${o.y}`,
    mo_d: `${d.x},${d.y}`,
    weight: 'time',
    stagegeometry: '1',
    stagegeometrysrs: 'EPSG:4326',
    report: '1',
    lang: 'es',
    isLogistics: 'true',
    carType: 'truck',
    rimp: 'true', // ADR activo
  });

  // Waypoints intermedios
  if (waypoints && waypoints.length > 0) {
    const mo_i = waypoints
      .map((w) => {
        const m = toMercator(w.lat, w.lng);
        return `${m.x},${m.y}`;
      })
      .join(';');
    params.append('mo_i', mo_i);
  }

  const url = `${CERCALIA_URL}?${params.toString()}`;
  let response: Response;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      response = await fetch(url, { method: 'GET', signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  } catch (e: any) {
    if (e?.name === 'AbortError') {
      throw new Error('La API de Cercalia tardó demasiado. Comprueba tu conexión e inténtalo de nuevo.');
    }
    throw new Error(`Error de red contactando Cercalia: ${e?.message ?? 'sin detalle'}`);
  }

  if (!response.ok) {
    throw new Error(`Cercalia respondió ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  // Cercalia puede devolver errores dentro del body con status != "ok"
  const status = data?.cercalia?.status;
  if (status && status !== 'ok' && status !== 'OK') {
    const msg = data?.cercalia?.msg || data?.cercalia?.error || `Cercalia status=${status}`;
    throw new Error(msg);
  }

  const route = data?.cercalia?.route;
  if (!route) {
    throw new Error('No se encontró ruta entre los puntos indicados. Cercalia solo cubre rutas dentro de Europa.');
  }

  const distanceKm = parseFloat(route.dist) || 0;
  const durationS = parseTimeToSeconds(route.time);
  const durationMin = Math.round(durationS / 60);

  // Geometría: juntamos todos los stages.wkt
  const stageArr = toArray(route.stages?.stage);
  const geometry: Coordinates[] = [];
  for (const s of stageArr as any[]) {
    const w = getValue(s.wkt);
    if (w) geometry.push(...parseWktGeometry(w));
  }

  const instructions = extractInstructions(data);
  const bounds = computeBounds(geometry);

  return {
    geometry,
    instructions,
    distanceKm,
    durationMin,
    bounds,
  };
}

// Geocoding queda pendiente — la web lo hace con /services/json&cmd=geocode.
// Por ahora lo dejo como no-op; Places API se usa vía `googlePlacesService.ts`.
export async function geocode(_address: string, _country = 'es'): Promise<GeocodeResult[]> {
  console.warn('[cercaliaService] geocode no implementado; usa googlePlacesService.');
  return [];
}

export async function reverseGeocode(_lat: number, _lng: number): Promise<GeocodeResult | null> {
  console.warn('[cercaliaService] reverseGeocode no implementado.');
  return null;
}
