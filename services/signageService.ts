import { cloudFunctions } from '../lib/firebase';
import { db } from '../lib/firebase';
import { GeminiSignageResponse, SignagePosition, SignageValidation } from '../types/signage';

const analyzeSignagePhotoFn = cloudFunctions.httpsCallable('analyzeSignagePhoto');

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
  return result.data as GeminiSignageResponse & { validationId: string };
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
