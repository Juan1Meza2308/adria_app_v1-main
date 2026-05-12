import React from 'react';
import { Alert } from 'react-native';
import { useSubscription } from '../../hooks/useSubscription';
import type { SubscriptionFeature } from '../../config/plans';

const PLAN_NAMES: Partial<Record<SubscriptionFeature, string>> = {
  rutas_adr: 'Copiloto Básico',
  archivo_documentos: 'Copiloto Básico',
  validacion_adr: 'Copiloto Básico',
  exportar_pdf: 'Copiloto Básico',
  chequeo_visual: 'Copiloto PRO',
  checklist: 'Copiloto PRO',
  analisis_senalizacion: 'Copiloto PRO',
};

interface FeatureGuardProps {
  feature: SubscriptionFeature;
  children: React.ReactNode;
}

export default function FeatureGuard({ feature, children }: FeatureGuardProps) {
  const { canAccess } = useSubscription();

  if (canAccess(feature)) {
    return <>{children}</>;
  }

  const requiredPlan = PLAN_NAMES[feature] ?? 'Copiloto Básico';

  const showUpgradeAlert = () => {
    Alert.alert(
      `Requiere ${requiredPlan}`,
      'Para suscribirte, accede a adriaapp.com desde tu navegador con tu cuenta de Adria y elige el plan que mejor se adapte a ti.',
      [{ text: 'Entendido' }],
    );
  };

  if (React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<any>, {
      onPress: showUpgradeAlert,
      onPressIn: undefined,
    });
  }

  return <>{children}</>;
}
