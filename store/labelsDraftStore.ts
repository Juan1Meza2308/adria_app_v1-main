import { create } from 'zustand';

type SignagePosition = 'front' | 'rear' | 'left_side' | 'right_side';

interface ExpectedSignage {
  unNumbers: string[];
  classes: string[];
  isCisterna: boolean;
}

/**
 * Borrador para el flujo "Etiquetas / Señales adhesivas": guarda la foto
 * (base64) de la señalización del vehículo entre la pantalla de captura y la de resultado.
 */
interface LabelsDraftStore {
  imageBase64: string | null;
  position: SignagePosition | null;
  expectedSignage: ExpectedSignage | null;
  setImage: (base64: string) => void;
  setPosition: (position: SignagePosition) => void;
  setExpectedSignage: (expected: ExpectedSignage) => void;
  reset: () => void;
}

export const useLabelsDraftStore = create<LabelsDraftStore>((set) => ({
  imageBase64: null,
  position: 'rear',
  expectedSignage: { unNumbers: [], classes: [], isCisterna: false },
  setImage: (imageBase64) => set({ imageBase64 }),
  setPosition: (position) => set({ position }),
  setExpectedSignage: (expectedSignage) => set({ expectedSignage }),
  reset: () => set({ imageBase64: null, position: 'rear', expectedSignage: { unNumbers: [], classes: [], isCisterna: false } }),
}));
