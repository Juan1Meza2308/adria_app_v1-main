import { cloudFunctions } from '../lib/firebase';
import {
  ExpectedSignage,
  GeminiPhotoResult,
  SignagePosition,
} from '../types/signage';
import { SignageStatus } from '../types/route';
import { useRouteStore } from '../store/routeStore';
import { useDocumentStore } from '../store/documentStore';

// El backend (analyzeSignagePhoto.ts) está provisionado con timeoutSeconds: 120.
// Sin un timeout explícito aquí, el cliente usa el default del SDK, que puede
// desconectar antes de que Gemini responda y mostrar un error aunque el backend
// termine bien (mismo patrón que forzó a fijar el timeout de extractDocumentData).
const analyzeSignagePhotoFn = cloudFunctions.httpsCallable('analyzeSignagePhoto', {
  timeout: 110000,
});

/**
 * Mapea el `complianceScore` (0-100) del backend a nuestro enum `SignageStatus`.
 * - compliant: ≥ 80
 * - warning: 50-79
 * - non_compliant: < 50
 */
export function statusFromScore(score: number): SignageStatus {
  if (score >= 80) return 'compliant';
  if (score < 50) return 'non_compliant';
  return 'warning';
}

/**
 * Construye la señalización esperada a partir de las mercancías del documento
 * asociado a la ruta. Si la ruta no tiene documento/mercancías devuelve arrays
 * vacíos (el backend lo tolera).
 */
export async function buildExpectedSignage(
  routeId: string,
): Promise<ExpectedSignage> {
  const empty: ExpectedSignage = { unNumbers: [], classes: [], isCisterna: false };
  if (!routeId) return empty;
  try {
    const route = await useRouteStore.getState().getRouteById(routeId);
    if (!route?.documentId) return empty;
    const docData = await useDocumentStore
      .getState()
      .getDocumentById(route.documentId);
    const goods = docData?.dangerousGoods ?? [];
    const unNumbers = Array.from(
      new Set(goods.map((g) => g.unNumber).filter(Boolean)),
    );
    const classes = Array.from(
      new Set(goods.map((g) => g.classDivision).filter(Boolean)),
    );
    return { unNumbers, classes, isCisterna: false };
  } catch (e) {
    console.warn('[signageService] buildExpectedSignage falló:', e);
    return empty;
  }
}

/**
 * Analiza una foto de señalización vía Cloud Function (proxy Gemini).
 * Envía exactamente lo que exige el backend: {imageBase64, mimeType, position,
 * expectedSignage}. Devuelve el `GeminiPhotoResult` de esa foto.
 */
export async function analyzeSignagePhoto(
  base64Image: string,
  position: SignagePosition,
  expectedSignage: ExpectedSignage,
): Promise<GeminiPhotoResult> {
  const result = await analyzeSignagePhotoFn({
    imageBase64: base64Image,
    mimeType: 'image/jpeg',
    position,
    expectedSignage,
  });
  return result.data as GeminiPhotoResult;
}
