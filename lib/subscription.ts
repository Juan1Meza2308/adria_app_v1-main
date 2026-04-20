import { Driver } from '../types/auth';

export type SubscriptionPlan = 'free' | 'conductor' | 'conductor_pro' | 'empresa';

export type AppFeature = 
  | 'routes'          // Rutas ADR ilimitadas
  | 'documents'       // Archivo de documentos completo
  | 'checklist'       // Checklist de cabina
  | 'vehicle_check'   // Chequeo visual del vehículo (PRO)
  | 'company_tools'   // Multi-vehículo, multi-conductor, informes anuales
  | 'support_priority'; // Soporte prioritario

export interface PlanDefinition {
  id: SubscriptionPlan;
  label: string;
  features: AppFeature[];
}

export const PLANS: Record<SubscriptionPlan, PlanDefinition> = {
  free: {
    id: 'free',
    label: 'Plan Gratuito',
    features: ['checklist'], // Only basic checklist in free
  },
  conductor: {
    id: 'conductor',
    label: 'Conductor',
    features: ['routes', 'documents', 'checklist', 'support_priority'],
  },
  conductor_pro: {
    id: 'conductor_pro',
    label: 'Conductor PRO',
    features: ['routes', 'documents', 'checklist', 'support_priority', 'vehicle_check'],
  },
  empresa: {
    id: 'empresa',
    label: 'Empresa',
    features: ['routes', 'documents', 'checklist', 'support_priority', 'vehicle_check', 'company_tools'],
  },
};

/**
 * Checks if a driver has access to a specific feature based on their plan and trial status.
 */
export function canAccessFeature(driver: Driver | null, feature: AppFeature): boolean {
  if (!driver) return false;

  const planId = driver.subscriptionPlan ?? 'free';
  const status = driver.subscriptionStatus;

  // 1. If active subscription, check plan features
  if (status === 'active') {
    return PLANS[planId].features.includes(feature);
  }

  // 2. If trialing, allow Conductor level features
  if (status === 'trialing') {
    // During trial, user gets 'conductor' level access
    return PLANS['conductor'].features.includes(feature);
  }

  // 3. If past_due or canceled, fallback to free features
  return PLANS['free'].features.includes(feature);
}

/**
 * Calculates remaining trial days.
 */
export function getRemainingTrialDays(driver: Driver | null): number {
  if (!driver?.trialEndDate) return 0;
  
  const end = new Date(driver.trialEndDate).getTime();
  const now = Date.now();
  const diffTime = end - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays > 0 ? diffDays : 0;
}

/**
 * Checks if the trial is currently active.
 */
export function isTrialActive(driver: Driver | null): boolean {
  if (driver?.subscriptionStatus !== 'trialing') return false;
  return getRemainingTrialDays(driver) > 0;
}
