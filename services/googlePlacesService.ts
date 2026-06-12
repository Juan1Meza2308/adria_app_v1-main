/**
 * Google Places móvil — vía PROXY server-side (Cloud Functions).
 *
 * Antes esto llamaba directo a la REST API de Google con una key embebida en el
 * binario (`EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`). Esa key caducó/se borró y, al
 * estar dentro del build, no se podía rotar sin recompilar y volver a publicar.
 *
 * Ahora llamamos a las MISMAS Cloud Functions que usa la web
 * (`searchPlaces` / `getPlaceDetails`), con la API key guardada en Secret
 * Manager del backend. Ventajas:
 *  - La app ya no lleva ninguna key de Places → no se puede filtrar ni caducar.
 *  - Rotar la key es un cambio de servidor, sin recompilar ni pasar por la store.
 *  - Mismo origen/región que la web (europe-west1), comportamiento consistente.
 *
 * Se conserva la interfaz pública (searchPlaces / getPlaceDetails /
 * geocodeAddress / searchPlacesWithDetails / isAvailable) para no tocar a los
 * consumidores (PlaceAutocomplete, DocumentWizard, etc.).
 */

import { cloudFunctions } from '../lib/firebase';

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

// Callables al proxy server-side (misma región que el resto: europe-west1).
const searchPlacesFn = cloudFunctions.httpsCallable<
  { query: string },
  PlacePrediction[]
>('searchPlaces');
const getPlaceDetailsFn = cloudFunctions.httpsCallable<
  { placeId: string },
  PlaceDetails | null
>('getPlaceDetails');

export const googlePlacesService = {
  /**
   * Siempre disponible: ya no depende de una key embebida, sino de nuestras
   * propias Cloud Functions.
   */
  isAvailable(): boolean {
    return true;
  },

  /**
   * Busca predicciones de lugares vía proxy (la key de Places vive en el backend).
   */
  async searchPlaces(query: string): Promise<PlacePrediction[]> {
    if (!query || query.trim().length < 2) return [];
    try {
      const res = await searchPlacesFn({ query: query.trim() });
      return (res.data as PlacePrediction[]) ?? [];
    } catch (error) {
      console.warn('[googlePlacesService] searchPlaces error:', error);
      return [];
    }
  },

  /**
   * Detalles de un placeId (name, formattedAddress, lat, lng) vía proxy.
   */
  async getPlaceDetails(placeId: string): Promise<PlaceDetails | null> {
    if (!placeId) return null;
    try {
      const res = await getPlaceDetailsFn({ placeId });
      return (res.data as PlaceDetails | null) ?? null;
    } catch (error) {
      console.warn('[googlePlacesService] getPlaceDetails error:', error);
      return null;
    }
  },

  /**
   * Forward geocoding reusando Autocomplete + Details (no usamos Geocoding API).
   *  1. Autocomplete con el texto libre → top prediction
   *  2. Details del placeId → lat/lng + formatted_address
   * Fallback: si la query completa no resuelve, prueba versiones acortadas.
   */
  async geocodeAddress(address: string): Promise<Place | null> {
    if (!address || address.trim().length < 3) return null;

    const parts = address
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    const looksLikeCity = (s: string) =>
      s.length >= 3 && !/^\d+$/.test(s) && !/^\d{4,5}/.test(s);
    const cityCandidates = parts.filter(looksLikeCity);
    const cityGuess = cityCandidates[cityCandidates.length - 1] ?? '';

    const tryQueries = [
      address.trim(),
      parts.slice(0, 2).join(', '),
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

export default googlePlacesService;
