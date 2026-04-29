/**
 * Google Places móvil — equivalente funcional al servicio web.
 *
 * Web usa el SDK JS `@googlemaps/js-api-loader`; móvil no puede usarlo (DOM-bound).
 * Aquí usamos la HTTP REST API con la key expuesta en `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`.
 * Endpoints: Places Autocomplete (legacy) + Place Details (legacy).
 *
 * Formato de `Place` alineado con `Adria Web/.../services/placesData.ts` para compartir UI
 * logic y forms (lat, lng, name, address, city, postalCode, country, type).
 */

const API_KEY = process.env.EXPO_PUBLIC_GOOGLE_PLACES_API_KEY ?? '';

const AUTOCOMPLETE_URL = 'https://maps.googleapis.com/maps/api/place/autocomplete/json';
const DETAILS_URL = 'https://maps.googleapis.com/maps/api/place/details/json';

export interface PlacePrediction {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
}

export interface PlaceDetails {
  placeId: string;
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
}

export type PlaceType = 'port' | 'warehouse' | 'terminal' | 'company' | 'other';

export interface Place {
  id: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  type: PlaceType;
  latitude: number;
  longitude: number;
  description?: string;
}

// Session token para Places billing optimization — una sesión = un autocomplete + un details.
let sessionToken: string | null = null;

function getSessionToken(): string {
  if (!sessionToken) {
    // RFC4122 v4-ish simple (no crypto needed, solo para billing grouping).
    sessionToken = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
  return sessionToken;
}

function resetSessionToken(): void {
  sessionToken = null;
}

function extractCity(address: string): string {
  if (!address) return '';
  const parts = address.split(',').map((p) => p.trim());
  if (parts.length >= 2) {
    return parts[parts.length - 2] || parts[0];
  }
  return parts[0] || '';
}

function extractPostalCode(address: string): string {
  const match = address.match(/\b(\d{5})\b/);
  return match ? match[1] : '';
}

function inferPlaceType(types: string[] | undefined): PlaceType {
  if (!types) return 'other';
  if (types.includes('port') || types.includes('seaport')) return 'port';
  if (types.includes('storage') || types.includes('warehouse')) return 'warehouse';
  if (types.includes('transit_station') || types.includes('bus_station') || types.includes('train_station')) return 'terminal';
  if (types.includes('establishment') || types.includes('company') || types.includes('business')) return 'company';
  if (types.some((t) => t.includes('industrial') || t.includes('factory'))) return 'company';
  return 'other';
}

export const googlePlacesService = {
  isAvailable(): boolean {
    return !!API_KEY;
  },

  /**
   * Busca predicciones de lugares con Autocomplete, sesgado a Europa.
   */
  async searchPlaces(query: string): Promise<PlacePrediction[]> {
    if (!query || query.trim().length < 2) return [];
    if (!API_KEY) {
      console.warn('[googlePlacesService] EXPO_PUBLIC_GOOGLE_PLACES_API_KEY no configurada');
      return [];
    }

    // Región Europa (SW 34,-25 → NE 71,45) como rectángulo para bias de resultados.
    const locationBias = 'rectangle:34.0,-25.0|71.0,45.0';

    const params = new URLSearchParams({
      input: query,
      key: API_KEY,
      sessiontoken: getSessionToken(),
      language: 'es',
      locationbias: locationBias,
    });

    try {
      const res = await fetch(`${AUTOCOMPLETE_URL}?${params.toString()}`);
      const json = await res.json();

      if (json.status !== 'OK' && json.status !== 'ZERO_RESULTS') {
        console.warn('[googlePlacesService] Autocomplete status:', json.status, json.error_message);
        return [];
      }

      const predictions: PlacePrediction[] = (json.predictions ?? []).map((p: any) => ({
        placeId: p.place_id,
        description: p.description ?? '',
        mainText: p.structured_formatting?.main_text ?? p.description ?? '',
        secondaryText: p.structured_formatting?.secondary_text ?? '',
      }));

      return predictions;
    } catch (error) {
      console.error('[googlePlacesService] searchPlaces error:', error);
      return [];
    }
  },

  /**
   * Obtiene detalles de un placeId: name, formattedAddress, lat, lng.
   * Cierra la sesión de billing al terminar (web hace lo mismo).
   */
  async getPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
    if (!placeId) return null;
    if (!API_KEY) return null;

    const params = new URLSearchParams({
      place_id: placeId,
      key: API_KEY,
      sessiontoken: getSessionToken(),
      language: 'es',
      fields: 'name,formatted_address,geometry,types,address_components',
    });

    try {
      const res = await fetch(`${DETAILS_URL}?${params.toString()}`);
      const json = await res.json();

      resetSessionToken();

      if (json.status !== 'OK' || !json.result) {
        console.warn('[googlePlacesService] Details status:', json.status, json.error_message);
        return null;
      }

      const r = json.result;
      const location = r.geometry?.location;
      if (!location) return null;

      return {
        placeId,
        name: r.name ?? '',
        formattedAddress: r.formatted_address ?? '',
        lat: location.lat,
        lng: location.lng,
      };
    } catch (error) {
      console.error('[googlePlacesService] getPlaceDetails error:', error);
      resetSessionToken();
      return null;
    }
  },

  /**
   * Forward geocoding usando Places (Autocomplete + Details) en lugar del Geocoding API.
   *
   * Por qué: la API key del proyecto solo tiene Places habilitado, no Geocoding. En vez
   * de requerir activar otra API, reusamos el mismo flujo que la selección manual:
   *  1. Autocomplete con el texto libre → top prediction
   *  2. Details del placeId → lat/lng + formatted_address
   *
   * Estrategia de fallback: si la primera query no devuelve nada (dirección muy completa),
   * intenta con una versión acortada (solo calle + ciudad).
   */
  async geocodeAddress(address: string): Promise<Place | null> {
    if (!address || address.trim().length < 3) return null;
    if (!API_KEY) return null;

    // Heurística para extraer la "última parte que parece ciudad" (típicamente la
    // penúltima sección separada por coma, después de la calle y antes del país).
    const parts = address
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    // Quitar tokens que parecen códigos postales o números puros para inferir ciudad.
    const looksLikeCity = (s: string) =>
      s.length >= 3 && !/^\d+$/.test(s) && !/^\d{4,5}/.test(s);
    const cityCandidates = parts.filter(looksLikeCity);
    const cityGuess = cityCandidates[cityCandidates.length - 1] ?? '';

    const tryQueries = [
      address.trim(),
      // Acortar: primeras 2 partes separadas por coma (calle, ciudad).
      parts.slice(0, 2).join(', '),
      // Última parte (ciudad) — siempre suele resolver al centro de la ciudad.
      cityGuess,
    ].filter((q, i, arr) => q && arr.indexOf(q) === i);

    for (const q of tryQueries) {
      const predictions = await this.searchPlaces(q);
      if (predictions.length === 0) continue;

      const details = await this.getPlaceDetails(predictions[0].placeId);
      if (!details) continue;

      return {
        id: predictions[0].placeId,
        name: details.name || predictions[0].mainText,
        address: details.formattedAddress || q,
        city: extractCity(details.formattedAddress),
        postalCode: extractPostalCode(details.formattedAddress),
        country: 'España',
        type: 'other',
        latitude: details.lat,
        longitude: details.lng,
      };
    }

    return null;
  },

  /**
   * Combinado: busca y para cada predicción obtiene sus detalles (lat/lng).
   * Limita a top 5 para no quemar cuota de Details.
   */
  async searchPlacesWithDetails(query: string): Promise<Place[]> {
    const predictions = await this.searchPlaces(query);

    const places: Place[] = [];
    for (const pred of predictions.slice(0, 5)) {
      const details = await this.getPlaceDetails(pred.placeId);
      if (details) {
        places.push({
          id: pred.placeId,
          name: details.name || pred.mainText,
          address: details.formattedAddress,
          city: extractCity(details.formattedAddress),
          postalCode: extractPostalCode(details.formattedAddress),
          country: 'España',
          type: 'other',
          latitude: details.lat,
          longitude: details.lng,
          description: pred.description,
        });
      }
    }

    return places;
  },
};

export { extractCity, extractPostalCode, inferPlaceType };
export default googlePlacesService;
