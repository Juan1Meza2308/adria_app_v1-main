import { useAuthStore } from '../store/authStore';
import { canAccessFeature, AppFeature, getRemainingTrialDays, isTrialActive } from '../lib/subscription';

/**
 * Custom hook to access subscription-related data and logic.
 */
export function useSubscription() {
  const { driver } = useAuthStore();

  const canAccess = (feature: AppFeature) => canAccessFeature(driver, feature);
  
  const remainingTrialDays = getRemainingTrialDays(driver);
  const trialActive = isTrialActive(driver);
  
  const planId = driver?.subscriptionPlan ?? 'free';
  const status = driver?.subscriptionStatus ?? 'inactive';

  return {
    driver,
    planId,
    status,
    canAccess,
    trialActive,
    remainingTrialDays,
    isFree: planId === 'free' && status !== 'trialing',
    isPro: planId === 'conductor_pro' || planId === 'empresa',
    isCompany: planId === 'empresa',
  };
}
