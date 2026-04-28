import { cloudFunctions } from './firebase';
import type { SubscriptionPlan } from '../config/plans';

/**
 * Llama a la Cloud Function `createCheckoutSession` y devuelve la URL de la
 * sesión de pago de Stripe. La app abrirá esta URL en un In-App Browser.
 */
export async function createCheckoutSession(
  planId: SubscriptionPlan,
  entityType: 'driver' | 'company',
  entityId: string,
  successUrl: string,
  cancelUrl: string,
): Promise<string> {
  const result = await cloudFunctions.httpsCallable('createCheckoutSession')({
    planId,
    entityType,
    entityId,
    successUrl,
    cancelUrl,
  });

  const data = result.data as { sessionUrl?: string };
  if (!data.sessionUrl) {
    throw new Error('No se recibió la URL de pago de Stripe.');
  }
  return data.sessionUrl;
}

/**
 * Llama a la Cloud Function `createPortalSession` y devuelve la URL del portal
 * de cliente de Stripe (para gestionar método de pago, cancelar, etc.).
 */
export async function createPortalSession(
  stripeCustomerId: string,
  returnUrl: string,
): Promise<string> {
  const result = await cloudFunctions.httpsCallable('createPortalSession')({
    stripeCustomerId,
    returnUrl,
  });

  const data = result.data as { portalUrl?: string };
  if (!data.portalUrl) {
    throw new Error('No se recibió la URL del portal de Stripe.');
  }
  return data.portalUrl;
}
