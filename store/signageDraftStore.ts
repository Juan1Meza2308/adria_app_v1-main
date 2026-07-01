import { create } from 'zustand';
import { SignagePosition } from '../types/signage';

/**
 * Borrador de la validación de señalización: guarda las 4 fotos (base64) por
 * posición mientras el conductor las captura, para no pasar imágenes gigantes
 * como params de navegación.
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
    set((s) => (s.routeId === routeId ? s : { routeId, photos: {} })),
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
