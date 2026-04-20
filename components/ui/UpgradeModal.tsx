import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Sparkles, X, CheckCircle2, ShieldCheck } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import AppButton from './AppButton';
import { AppFeature, PLANS, SubscriptionPlan } from '../../lib/subscription';

interface UpgradeModalProps {
  visible: boolean;
  onClose: () => void;
  feature?: AppFeature;
  requiredPlan?: SubscriptionPlan;
}

export default function UpgradeModal({ visible, onClose, feature, requiredPlan = 'conductor' }: UpgradeModalProps) {
  const router = useRouter();
  const plan = PLANS[requiredPlan];

  const handleGoToPlans = () => {
    onClose();
    router.push('/(onboarding)/plans' as any);
  };

  const featureLabels: Record<AppFeature, string> = {
    routes: 'Rutas ADR ilimitadas',
    documents: 'Archivo de documentos completo',
    checklist: 'Checklist de cabina avanzado',
    vehicle_check: 'Chequeo visual del vehículo con IA',
    company_tools: 'Gestión de flotas y conductores',
    support_priority: 'Soporte prioritario 24/7',
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X color={Colors.text.tertiary} size={24} />
          </TouchableOpacity>

          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <View style={styles.iconBubble}>
                <Sparkles color={Colors.orange.dark} size={32} />
              </View>
              <Text style={styles.title}>Función Premium</Text>
              <Text style={styles.subtitle}>
                La función {feature ? <Text style={styles.bold}>"{featureLabels[feature]}"</Text> : 'seleccionada'} requiere el plan {plan.label} o superior.
              </Text>
            </View>

            <View style={styles.planPreview}>
              <View style={[styles.planHeader, { backgroundColor: plan.id === 'conductor_pro' ? Colors.background.peach : Colors.background.cream }]}>
                <ShieldCheck color={Colors.orange.dark} size={20} />
                <Text style={styles.planName}>Mejora a {plan.label}</Text>
              </View>
              
              <View style={styles.featuresList}>
                {plan.features.slice(0, 4).map((f, i) => (
                  <View key={i} style={styles.featureRow}>
                    <CheckCircle2 color={Colors.status.success} size={16} />
                    <Text style={styles.featureText}>{featureLabels[f] || f}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.footer}>
              <AppButton
                label="Ver todos los planes"
                onPress={handleGoToPlans}
                fullWidth
                size="lg"
              />
              <TouchableOpacity onPress={onClose} style={styles.maybeLater}>
                <Text style={styles.maybeLaterText}>Quizá más tarde</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  container: {
    backgroundColor: Colors.background.white,
    borderRadius: Radius.xl,
    width: '100%',
    maxHeight: '80%',
    overflow: 'hidden',
    ...Shadow.lg,
  },
  closeBtn: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    zIndex: 10,
    padding: Spacing.xs,
  },
  content: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  iconBubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  subtitle: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: Spacing.md,
  },
  bold: {
    fontWeight: FontWeight.bold,
    color: Colors.orange.dark,
  },
  planPreview: {
    width: '100%',
    borderWidth: 1,
    borderColor: Colors.border.light,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    marginBottom: Spacing.xl,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.background.cream,
  },
  planName: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  featuresList: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  featureText: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
  },
  footer: {
    width: '100%',
    gap: Spacing.md,
  },
  maybeLater: {
    alignItems: 'center',
    padding: Spacing.sm,
  },
  maybeLaterText: {
    fontSize: FontSize.sm,
    color: Colors.text.tertiary,
    textDecorationLine: 'underline',
  },
});
