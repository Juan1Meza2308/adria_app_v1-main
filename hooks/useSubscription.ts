import { useCallback, useMemo } from 'react';
import { useAuthStore } from '../store/authStore';
import { PLANS } from '../config/plans';
import type { SubscriptionPlan, SubscriptionStatus, SubscriptionFeature } from '../config/plans';

interface UseSubscriptionReturn {
  plan: SubscriptionPlan;
  planName: string;
  priceYearly: number;
  status: SubscriptionStatus;
  features: SubscriptionFeature[];
  canAccess: (feature: SubscriptionFeature) => boolean;
  isActive: boolean;
  cancelAtPeriodEnd: boolean;
  subscriptionEnd: string | null;
  stripeCustomerId: string | null;
  driverId: string | null;
}

/**
 * Hook que lee el plan de suscripción actual del conductor desde el authStore.
 * Equivalente simplificado del `useSubscription` de la plataforma web, adaptado
 * para la app móvil (sólo conductores, sin lógica de empresa/admin).
 */
export function useSubscription(): UseSubscriptionReturn {
  const { driver } = useAuthStore();

  const plan: SubscriptionPlan = (driver?.subscriptionPlan as SubscriptionPlan) || 'free';
  const status: SubscriptionStatus = (driver?.subscriptionStatus as SubscriptionStatus) || 'active';
  const stripeCustomerId = driver?.stripeCustomerId ?? null;
  const driverId = driver?.id ?? null;
  const cancelAtPeriodEnd = driver?.cancelAtPeriodEnd ?? false;
  const subscriptionEnd = driver?.subscriptionEnd ?? null;

  const planConfig = PLANS[plan] ?? PLANS.free;

  const features = useMemo(() => planConfig.features, [plan]);

  const isActive = status === 'active' || status === 'past_due';

  const canAccess = useCallback(
    (feature: SubscriptionFeature): boolean => {
      // Por regla de negocio, la digitalización por IA siempre está activa para todos los usuarios
      if (feature === 'escaneo_ia') return true;

      if (!isActive) return false;
      return features.includes(feature);
    },
    [isActive, features],
  );

  return {
    plan,
    planName: planConfig.name,
    priceYearly: planConfig.priceYearly,
    status,
    features,
    canAccess,
    isActive,
    cancelAtPeriodEnd,
    subscriptionEnd,
    stripeCustomerId,
    driverId,
  };
}

export default useSubscription;
