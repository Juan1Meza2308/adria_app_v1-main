import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppFeature, SubscriptionPlan } from '../../lib/subscription';
import { useSubscription } from '../../hooks/useSubscription';
import UpgradeModal from './UpgradeModal';
import { Colors } from '../../constants/colors';
import { Spacing, Radius, FontSize, FontWeight } from '../../constants/theme';
import AppButton from './AppButton';
import { Lock } from 'lucide-react-native';

interface FeatureGateProps {
  feature: AppFeature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  requiredPlan?: SubscriptionPlan;
  hideLocked?: boolean;
}

/**
 * A component that conditionally renders its children based on whether the user 
 * has access to the specified feature. If access is denied, it shows a 
 * "locked" UI or an upgrade modal.
 */
export default function FeatureGate({ 
  feature, 
  children, 
  fallback, 
  requiredPlan = 'conductor',
  hideLocked = false 
}: FeatureGateProps) {
  const { canAccess } = useSubscription();
  const [showModal, setShowModal] = useState(false);

  const hasAccess = canAccess(feature);

  if (hasAccess) {
    return <>{children}</>;
  }

  if (hideLocked) {
    return null;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  // Default "Locked" UI
  return (
    <View style={styles.lockedContainer}>
      <UpgradeModal 
        visible={showModal} 
        onClose={() => setShowModal(false)} 
        feature={feature}
        requiredPlan={requiredPlan}
      />
      
      <View style={styles.lockIconBox}>
        <Lock color={Colors.orange.dark} size={32} />
      </View>
      
      <Text style={styles.lockedTitle}>Función Premium</Text>
      <Text style={styles.lockedText}>
        Esta funcionalidad está disponible únicamente para usuarios con un plan de suscripción activo.
      </Text>
      
      <AppButton 
        label="Desbloquear ahora" 
        onPress={() => setShowModal(true)}
        size="lg"
        style={styles.unlockBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  lockedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.background.cream,
    borderRadius: Radius.xl,
    margin: Spacing.md,
  },
  lockIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  lockedTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  lockedText: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 20,
  },
  unlockBtn: {
    minWidth: 200,
  },
});
