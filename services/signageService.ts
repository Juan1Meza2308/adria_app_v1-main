import { cloudFunctions } from '../lib/firebase';
import { db } from '../lib/firebase';
import { doc, updateDoc, serverTimestamp } from '@react-native-firebase/firestore';
import { GeminiSignageResponse, SignagePosition, SignageValidation } from '../types/signage';
import { SignageStatus } from '../types/route';

const analyzeSignagePhotoFn = cloudFunctions.httpsCallable('analyzeSignagePhoto');

/**
 * Mapea el resultado textual de Gemini a nuestro enum `SignageStatus`.
 * - compliant: score ≥ 80 y result == "ok"
 * - warning: score entre 50-79 o result == "warning"
 * - non_compliant: score < 50 o result == "fail"
 */
function mapResultToStatus(result: string | undefined, score: number | undefined): SignageStatus {
  const s = score ?? 0;
  if (s >= 80 && (!result || result === 'ok' || result === 'passed' || result === 'compliant')) return 'compliant';
  if (s < 50 || result === 'fail' || result === 'failed' || result === 'non_compliant') return 'non_compliant';
  return 'warning';
}

/**
 * Vincula el resultado de una validación con la ruta (persistido en Firestore).
 * Llamar justo después de que el Cloud Function devuelve el `validationId`.
 */
export async function linkValidationToRoute(
  routeId: string,
  validationId: string,
  score: number,
  status: SignageStatus,
): Promise<void> {
  const ref = doc(db, 'routes', routeId);
  await updateDoc(ref, {
    signageValidationId: validationId,
    signageStatus: status,
    signageScore: score,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Analyze ADR signage photo via Cloud Function (Gemini proxy).
 * Also saves the result to Firestore signageValidations collection.
 * Returns the Gemini result plus the Firestore validationId.
 */
export async function analyzeAndSaveSignage(
  base64Image: string,
  position: SignagePosition,
  routeId: string,
  driverId: string
): Promise<GeminiSignageResponse & { validationId: string }> {
  const result = await analyzeSignagePhotoFn({
    imageBase64: base64Image,
    position,
    routeId,
    driverId,
  });
  const data = result.data as GeminiSignageResponse & { validationId: string };

  // Persistir vínculo con la ruta
  if (data?.validationId && routeId) {
    try {
      const status = mapResultToStatus((data as any).result, data.score);
      await linkValidationToRoute(routeId, data.validationId, data.score ?? 0, status);
    } catch (e) {
      console.warn('[signageService] linkValidationToRoute falló (no bloqueante):', e);
    }
  }

  return data;
}

/**
 * Get signage validation history for a route from Firestore.
 */
export async function getRouteSignageHistory(routeId: string): Promise<SignageValidation[]> {
  const snap = await db
    .collection('signageValidations')
    .where('route_id', '==', routeId)
    .orderBy('created_at', 'desc')
    .get();

  return snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  } as SignageValidation));
}
