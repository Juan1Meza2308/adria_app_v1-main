/**
 * UN Materials Service — Local Fuse.js fuzzy search
 *
 * Loads the full ADR catalog (2939 materials) from a local JSON file.
 * No network requests — search is instantaneous and works offline.
 */

import Fuse from 'fuse.js';

export interface UNMaterialRaw {
  unNumber: string;
  nameEs: string;
  class: string;
  classificationCode?: string;
  packingGroup: string | null;
  labels: string[];
}

export interface UNMaterial {
  unNumber: string;   // e.g. "1203"
  name: string;       // nombre en español
  class: string;      // clase ADR, e.g. "3", "2.1", "6.1"
  packingGroup: string | null; // "I", "II", "III" or null
  labels: string[];
  isMarinePollutant: boolean; // autodetectado (override manual en el formulario)
}

/**
 * Autodetección de "contaminante del mar" (REQ-1). Se infiere del código de
 * clasificación (M6/M7) o del nombre. SIEMPRE editable en el formulario.
 */
export function detectMarinePollutant(raw: {
  classificationCode?: string;
  nameEs?: string;
}): boolean {
  const code = (raw.classificationCode ?? '').toUpperCase();
  if (code === 'M6' || code === 'M7') return true;
  return (raw.nameEs ?? '').toUpperCase().includes('MEDIO AMBIENTE');
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const rawData: UNMaterialRaw[] = require('../data/unMaterials.json');

function resolveClass(raw: UNMaterialRaw): string {
  // Class 2 gases: use the 2.x label to get the subdivision
  if (raw.class === '2' && raw.labels?.length > 0) {
    const sub = raw.labels.find((l) => l.startsWith('2.'));
    if (sub) return sub;
  }
  return raw.class;
}

function toMaterial(raw: UNMaterialRaw): UNMaterial {
  return {
    unNumber: raw.unNumber,
    name: raw.nameEs,
    class: resolveClass(raw),
    packingGroup: raw.packingGroup,
    labels: raw.labels ?? [],
    isMarinePollutant: detectMarinePollutant(raw),
  };
}

const fuse = new Fuse(rawData, {
  keys: [
    { name: 'unNumber', weight: 2 },   // UN number match has priority
    { name: 'nameEs', weight: 1.5 },   // Spanish name
    { name: 'class', weight: 0.5 },    // ADR class
  ],
  threshold: 0.3,          // Moderate fuzzy tolerance (0=exact, 1=match anything)
  ignoreLocation: true,    // Don't penalize matches at end of string
  includeScore: true,
  minMatchCharLength: 2,
  findAllMatches: true,
});

export const unMaterialsService = {
  /**
   * Fuzzy search. Works instantly from local data.
   * Accepts UN number (e.g. "1203"), name fragment (e.g. "gasol"), or class.
   */
  search(query: string, limit = 15): UNMaterial[] {
    const q = query.trim();
    if (q.length < 1) return [];
    const results = fuse.search(q, { limit });
    return results.map((r) => toMaterial(r.item));
  },

  /**
   * Exact lookup by 4-digit UN number.
   */
  getByUN(unNumber: string): UNMaterial | null {
    const padded = unNumber.padStart(4, '0');
    const found = rawData.find((m) => m.unNumber === padded);
    return found ? toMaterial(found) : null;
  },

  getTotalCount(): number {
    return rawData.length;
  },
};
