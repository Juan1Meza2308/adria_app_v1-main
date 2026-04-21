/**
 * Portado de `Adria Web/adria-platform-v1/src/utils/coordinateUtils.ts`.
 * Valida que un par de coordenadas sean reales y usables para routing.
 * Rechaza null, undefined, NaN, (0,0), y valores fuera de rango.
 */
export function hasValidCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  if (lat == null || lng == null) return false;
  if (isNaN(lat) || isNaN(lng)) return false;
  if (lat === 0 && lng === 0) return false;
  if (lat < -90 || lat > 90) return false;
  if (lng < -180 || lng > 180) return false;
  return true;
}

export function hasValidRouteCoordinates(
  originLat: number | null | undefined,
  originLng: number | null | undefined,
  destLat: number | null | undefined,
  destLng: number | null | undefined,
): boolean {
  return (
    hasValidCoordinates(originLat, originLng) &&
    hasValidCoordinates(destLat, destLng)
  );
}
