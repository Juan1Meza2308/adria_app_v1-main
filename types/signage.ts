export type SignagePosition = 'front' | 'rear' | 'left_side' | 'right_side';
export type SignagePanelType = 'numbered' | 'plain' | 'none';

// Orden de captura (delantera, 2 laterales, trasera)
export const SIGNAGE_POSITIONS: SignagePosition[] = [
  'front',
  'left_side',
  'right_side',
  'rear',
];

/**
 * Señalización esperada del vehículo, derivada de las mercancías de la ruta.
 * Es uno de los campos requeridos por el Cloud Function `analyzeSignagePhoto`.
 */
export interface ExpectedSignage {
  unNumbers: string[];
  classes: string[];
  isCisterna: boolean;
}

/**
 * Respuesta REAL del Cloud Function `analyzeSignagePhoto` (una por foto).
 * Debe coincidir con `GeminiPhotoResult` del backend
 * (functions/src/signage/analyzeSignagePhoto.ts).
 */
export interface GeminiPhotoResult {
  detectedPlate: string | null;
  detectedPanelNumbers: string[];
  detectedLabels: string[];
  detectedPanelType: SignagePanelType;
  complianceScore: number;
  irregularities: string[];
  recommendations: string;
}

/** Resultado de una posición concreta, para la pantalla de resultado agregado. */
export interface SignagePhotoOutcome {
  position: SignagePosition;
  result: GeminiPhotoResult;
}
