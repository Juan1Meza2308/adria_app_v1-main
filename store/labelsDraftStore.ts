import { create } from 'zustand';

/**
 * Borrador para el flujo "Etiquetas / Señales adhesivas": guarda la foto
 * (base64) de la carta de porte entre la pantalla de captura y la de resultado,
 * para no pasar una imagen grande como param de navegación.
 */
interface LabelsDraftStore {
  imageBase64: string | null;
  setImage: (base64: string) => void;
  reset: () => void;
}

export const useLabelsDraftStore = create<LabelsDraftStore>((set) => ({
  imageBase64: null,
  setImage: (imageBase64) => set({ imageBase64 }),
  reset: () => set({ imageBase64: null }),
}));
