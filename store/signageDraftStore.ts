import { create } from 'zustand';
import { SignagePosition } from '../types/signage';

/**
 * Borrador de la validación de señalización: guarda las 4 fotos (base64) por
 * posición mientras el conductor las captura, para no pasar imágenes gigantes
 * como params de navegación.
 *
 * Regla: setRoute sólo reinicia las fotos si el routeId CAMBIA a uno diferente
 * (cambio real de ruta). Pasar el mismo routeId dos veces no borra fotos,
 * lo que evita pérdidas accidentales al re-renderizar.
 */
interface SignageDraftStore {
  routeId: string | null;
  photos: Partial<Record<SignagePosition, string>>;
  setRoute: (routeId: string) => void;
  setPhoto: (position: SignagePosition, base64: string) => void;
  removePhoto: (position: SignagePosition) => void;
  reset: () => void;
  count: () => number;
}

export const useSignageDraftStore = create<SignageDraftStore>((set, get) => ({
  routeId: null,
  photos: {},
  setRoute: (routeId) =>
    set((s) => {
      // Solo reinicia las fotos si CAMBIA a una ruta distinta (no si es el mismo id).
      if (s.routeId === routeId) return s;
      return { routeId, photos: {} };
    }),
  setPhoto: (position, base64) =>
    set((s) => ({ photos: { ...s.photos, [position]: base64 } })),
  removePhoto: (position) =>
    set((s) => {
      const photos = { ...s.photos };
      delete photos[position];
      return { photos };
    }),
  reset: () => set({ routeId: null, photos: {} }),
  count: () => Object.values(get().photos).filter(Boolean).length,
}));
