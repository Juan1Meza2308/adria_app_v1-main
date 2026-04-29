import React from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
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
  /** La feature que se debe verificar antes de ejecutar la acción */
  feature: SubscriptionFeature;
  /** El componente que se renderiza normalmente (botón, card, etc.) */
  children: React.ReactNode;
}

/**
 * Envuelve cualquier componente interactivo. Si el usuario no tiene acceso
 * a la `feature`, intercepta el tap y muestra una alerta con opción de
 * ir a la pantalla de suscripciones. Si tiene acceso, renderiza el
 * children normalmente sin ninguna modificación.
 *
 * Uso:
 * ```tsx
 * <FeatureGuard feature="rutas_adr">
 *   <TouchableOpacity onPress={() => router.push('/routes/new')}>
 *     ...
 *   </TouchableOpacity>
 * </FeatureGuard>
 * ```
 */
export default function FeatureGuard({ feature, children }: FeatureGuardProps) {
  const { canAccess } = useSubscription();
  const router = useRouter();

  // Si tiene acceso, renderizar sin modificar
  if (canAccess(feature)) {
    return <>{children}</>;
  }

  const requiredPlan = PLAN_NAMES[feature] ?? 'Copiloto Básico';

  const showUpgradeAlert = () => {
    Alert.alert(
      'Función Premium',
      `Esta función requiere el plan ${requiredPlan}. ¿Deseas ver los planes disponibles?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Ver planes',
          onPress: () => router.push('/profile/subscription' as any),
        },
      ],
    );
  };

  // Clonar el children reemplazando su onPress/onPressIn por el showUpgradeAlert
  // Esto funciona para TouchableOpacity, Pressable y cualquier elemento con onPress
  if (React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<any>, {
      onPress: showUpgradeAlert,
      onPressIn: undefined, // evitar feedback visual de la navegación original
    });
  }

  return <>{children}</>;
}
