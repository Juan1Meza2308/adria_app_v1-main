import { create } from 'zustand';

/**
 * Store efímero para mantener las páginas capturadas entre la pantalla de cámara
 * (`/document/digitize`) y la pantalla de revisión (`/document/digitize-review`).
 *
 * No usamos params de URL porque cada página puede pesar ~1 MB en base64 y pasar
 * arrays grandes por expo-router vía querystring es frágil (truncado, parse lento).
 */
interface DigitizationDraft {
  /** Base64 JPEG de cada página capturada, en orden. */
  pages: string[];
  /** Document ID si venimos de un doc existente para re-digitalizar. */
  documentId?: string;

  setPages: (pages: string[], documentId?: string) => void;
  addPage: (base64: string) => void;
  removePage: (index: number) => void;
  reset: () => void;
}

export const useDigitizationDraft = create<DigitizationDraft>((set) => ({
  pages: [],
  documentId: undefined,

  setPages: (pages, documentId) => set({ pages, documentId }),
  addPage: (base64) => set((state) => ({ pages: [...state.pages, base64] })),
  removePage: (index) =>
    set((state) => ({ pages: state.pages.filter((_, i) => i !== index) })),
  reset: () => set({ pages: [], documentId: undefined }),
}));
