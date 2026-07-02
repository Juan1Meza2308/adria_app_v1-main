// Tipos de suscripción (sincronizados con la web)
export type SubscriptionPlan = 'free' | 'copiloto_basico' | 'copiloto_pro' | 'copiloto_empresa';
export type SubscriptionStatus = 'active' | 'past_due' | 'expired' | 'cancelled';

export type SubscriptionFeature =
  | 'documento_adr'
  | 'ver_documentos'
  | 'archivo_documentos'
  | 'validacion_adr'
  | 'exportar_pdf'
  | 'rutas_adr'
  | 'escaneo_ia'
  | 'chequeo_visual'
  | 'checklist'
  | 'analisis_senalizacion'
  | 'multi_vehiculo'
  | 'multi_conductor'
  | 'informes_anuales'
  | 'panel_administracion';

export interface PlanConfig {
  id: SubscriptionPlan;
  name: string;
  description: string;
  priceYearly: number;
  features: SubscriptionFeature[];
  featureLabels: string[];
  /**
   * Nº de beneficios iniciales que se heredan de un plan inferior.
   * Los `featureLabels` a partir de este índice se muestran como exclusivos.
   * (p. ej. Copiloto PRO hereda los 4 del Básico y añade los exclusivos).
   */
  inheritedCount?: number;
  stripePriceId?: string;
  isPopular?: boolean;
}

// Stripe Price IDs — TEST MODE (actualmente activo)
// Cuando se pase a producción, reemplazar por los IDs de LIVE MODE.
const STRIPE_PRICE_IDS: Partial<Record<SubscriptionPlan, string>> = {
  copiloto_basico: 'price_1TJg9CJRwcjxbpiWE6x4KFf6',
  copiloto_pro: 'price_1TJg9aJRwcjxbpiWYzo7vAeW',
};

export const PLANS: Record<SubscriptionPlan, PlanConfig> = {
  free: {
    id: 'free',
    name: 'Gratuito',
    description: 'Para empezar a conocer ADRIA',
    priceYearly: 0,
    features: ['documento_adr', 'ver_documentos'],
    featureLabels: [
      'Crear documento ADR (manual)',
      'Ver y consultar documentos',
    ],
  },
  copiloto_basico: {
    id: 'copiloto_basico',
    name: 'Copiloto Básico',
    description: 'Para conductores autónomos ADR',
    priceYearly: 99,
    features: [
      'documento_adr',
      'ver_documentos',
      'archivo_documentos',
      'validacion_adr',
      'exportar_pdf',
      'rutas_adr',
      'escaneo_ia',
    ],
    featureLabels: [
      'Optimización de rutas ADR',
      'Navegación segura',
      'Restricciones ADR',
      'Información del trayecto',
    ],
    stripePriceId: STRIPE_PRICE_IDS.copiloto_basico,
  },
  copiloto_pro: {
    id: 'copiloto_pro',
    name: 'Copiloto PRO',
    description: 'Para conductores que necesitan IA avanzada',
    priceYearly: 149,
    features: [
      'documento_adr',
      'ver_documentos',
      'archivo_documentos',
      'validacion_adr',
      'exportar_pdf',
      'rutas_adr',
      'escaneo_ia',
      'chequeo_visual',
      'checklist',
      'analisis_senalizacion',
    ],
    featureLabels: [
      // Heredados de Copiloto Básico (4)
      'Optimización de rutas ADR',
      'Navegación segura',
      'Restricciones ADR',
      'Información del trayecto',
      // Exclusivos Copiloto PRO (5)
      'Digitalización de documentos',
      'Validación visual mediante IA',
      'Verificación de señalización ADR',
      'Gestión documental del transporte',
      'Funcionalidades avanzadas para el conductor',
    ],
    inheritedCount: 4,
    stripePriceId: STRIPE_PRICE_IDS.copiloto_pro,
    isPopular: true,
  },
  copiloto_empresa: {
    id: 'copiloto_empresa',
    name: 'ADRIA Logistics',
    description: 'Gestión integral de flotas ADR',
    priceYearly: 999,
    features: [
      'documento_adr',
      'ver_documentos',
      'archivo_documentos',
      'validacion_adr',
      'exportar_pdf',
      'rutas_adr',
      'escaneo_ia',
      'chequeo_visual',
      'checklist',
      'analisis_senalizacion',
      'multi_vehiculo',
      'multi_conductor',
      'informes_anuales',
      'panel_administracion',
    ],
    featureLabels: [
      'Crear documento ADR (manual)',
      'Ver y consultar documentos',
      'Archivo histórico de documentos',
      'Validación automática ADR 5.4.1',
      'Exportar documentos PDF',
      'Cálculo de rutas ADR',
      'Escaneo de documentos con IA (ilimitado)',
      'Check visual del vehículo (IA, ilimitado)',
      'Checklist equipamiento ADR 8.1.5',
      'Análisis señalización ADR (IA, ilimitado)',
      'Gestión multi-vehículo',
      'Gestión multi-conductor',
      'Informes anuales ADR',
      'Panel de administración de flota',
    ],
  },
};

// Nombres de plan para UI
export const PLAN_NAMES: Record<SubscriptionPlan, string> = {
  free: 'Gratuito',
  copiloto_basico: 'Copiloto Básico',
  copiloto_pro: 'Copiloto PRO',
  copiloto_empresa: 'ADRIA Logistics',
};

// Helper: verificar si un plan tiene una feature
export function planHasFeature(plan: SubscriptionPlan, feature: SubscriptionFeature): boolean {
  return PLANS[plan]?.features.includes(feature) || false;
}
