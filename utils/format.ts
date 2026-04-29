/**
 * Formateadores consistentes en locale es-ES para toda la app.
 *
 * Importante: sin estos helpers, `Number.toString()` usa "." como decimal (en-US),
 * lo que en España se lee como separador de miles y confunde al conductor
 * (ej: "625.5 km" se lee como "625,5 km" pero visualmente engaña a 625.500 km).
 */

const NBSP = '\u00A0';

/**
 * Formatea una distancia en km con 1 decimal y separador español.
 * Ej: 625.5 → "625,5 km". 1234.56 → "1.234,6 km".
 */
export function formatDistanceKm(km: number | null | undefined, decimals = 1): string {
  if (km == null || !Number.isFinite(km)) return '—';
  const formatted = km.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${formatted}${NBSP}km`;
}

/**
 * Formatea una distancia en metros: usa m si <1000, km con 1 decimal en caso contrario.
 */
export function formatDistanceM(m: number | null | undefined): string {
  if (m == null || !Number.isFinite(m)) return '—';
  if (m < 1000) return `${Math.round(m)}${NBSP}m`;
  return formatDistanceKm(m / 1000);
}

/**
 * Duración "HhMm" sin ceros innecesarios: 325 min → "5h 25min", 45 min → "45min".
 */
export function formatDurationMin(min: number | null | undefined): string {
  if (min == null || !Number.isFinite(min) || min < 0) return '—';
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${NBSP}${m}min`;
}

/**
 * Duración desde segundos.
 */
export function formatDurationS(s: number | null | undefined): string {
  if (s == null || !Number.isFinite(s) || s < 0) return '—';
  return formatDurationMin(s / 60);
}

/**
 * Porcentaje entero con % pegado: 0.87 → "87%".
 */
export function formatPercent(ratio: number | null | undefined): string {
  if (ratio == null || !Number.isFinite(ratio)) return '—';
  return `${Math.round(ratio * 100)}%`;
}
