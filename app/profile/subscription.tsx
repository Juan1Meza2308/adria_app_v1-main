import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, CreditCard, Sparkles, CheckCircle2, XCircle, User, Building2 } from 'lucide-react-native';
import * as Linking from 'expo-linking';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import AppButton from '../../components/ui/AppButton';
import { useAuthStore } from '../../store/authStore';
import { cloudFunctions } from '../../lib/firebase';
import { useSubscription } from '../../hooks/useSubscription';

const callableFn = (name: string) => cloudFunctions.httpsCallable(name);

// ── Plan definitions ───────────────────────────────────────────────────────────
const PLAN_INFO: Record<string, {
  label: string;
  price: string;
  period: string;
  color: string;
  features: { label: string; included: boolean }[];
}> = {
  free: {
    label: 'Plan Gratuito',
    price: '0€',
    period: '/mes',
    color: Colors.text.secondary,
    features: [
      { label: 'Checklist de cabina', included: true },
      { label: 'Rutas ADR ilimitadas', included: false },
      { label: 'Archivo de documentos', included: false },
      { label: 'Chequeo visual del vehículo', included: false },
    ],
  },
  conductor: {
    label: 'Conductor',
    price: '99€',
    period: '/año',
    color: Colors.status.info,
    features: [
      { label: 'Rutas ADR ilimitadas', included: true },
      { label: 'Archivo de documentos completo', included: true },
      { label: 'Checklist de cabina', included: true },
      { label: 'Soporte por email', included: true },
      { label: 'Chequeo visual del vehículo', included: false },
    ],
  },
  conductor_pro: {
    label: 'Conductor PRO',
    price: '149€',
    period: '/año',
    color: Colors.orange.dark,
    features: [
      { label: 'Todo lo del plan Conductor', included: true },
      { label: 'Chequeo visual del vehículo', included: true },
      { label: 'IA para validación ADR', included: true },
      { label: 'Soporte prioritario', included: true },
    ],
  },
  empresa: {
    label: 'Empresa',
    price: 'A medida',
    period: '',
    color: Colors.text.primary,
    features: [
      { label: 'Multi-vehículo / Multi-conductor', included: true },
      { label: 'Informes anuales ADR', included: true },
      { label: 'Gestión de flota avanzada', included: true },
      { label: 'Soporte dedicado', included: true },
    ],
  },
};

export default function SubscriptionScreen() {
  const router = useRouter();
  const { driver } = useAuthStore();
  const { remainingTrialDays, trialActive } = useSubscription();
  const [loading, setLoading] = useState(false);

  const planKey = driver?.subscriptionPlan ?? 'free';
  const plan = PLAN_INFO[planKey] ?? PLAN_INFO['free'];

  const statusLabel = driver?.subscriptionStatus === 'active'
    ? '✅ Activa y al día'
    : trialActive
      ? `🟡 Prueba activa (${remainingTrialDays} días rest.)`
      : driver?.subscriptionStatus === 'trialing' && !trialActive
        ? '🔴 Prueba caducada'
        : driver?.subscriptionStatus === 'past_due'
          ? '🔴 Pago pendiente'
          : driver?.subscriptionStatus === 'canceled'
            ? '⛔ Cancelada'
            : '⚪ Sin suscripción activa';

  const statusColor = driver?.subscriptionStatus === 'active'
    ? Colors.status.success
    : driver?.subscriptionStatus === 'trialing'
      ? Colors.status.warning
      : driver?.subscriptionStatus === 'past_due' || driver?.subscriptionStatus === 'canceled'
        ? Colors.status.error
        : Colors.text.tertiary;

  const handleManageSubscription = async () => {
    if (!driver?.stripeCustomerId) {
      Alert.alert(
        'Sin suscripción activa',
        'Aún no tienes una suscripción configurada. Elige un plan para empezar.',
        [
          { text: 'Ver planes', onPress: () => router.push('/(onboarding)/plans' as any) },
          { text: 'Cancelar', style: 'cancel' },
        ]
      );
      return;
    }

    setLoading(true);
    try {
      const createPortalSession = callableFn('createPortalSessionMobile');
      const response = await createPortalSession({});
      const { url } = response.data as { url?: string };
      if (url) {
        await Linking.openURL(url);
      } else {
        throw new Error('No se recibió URL del portal');
      }
    } catch (error: any) {
      console.error('Error al abrir el portal de Stripe:', error);
      Alert.alert('Error', 'No se pudo abrir el portal de suscripción. Inténtalo más tarde.');
    } finally {
      setLoading(false);
    }
  };

  const isFreePlan = planKey === 'free' || !driver?.subscriptionPlan;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mi Suscripción</Text>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* ── Current Plan Card ── */}
        <View style={[styles.planCard, { borderColor: plan.color + '55' }]}>
          <View style={styles.planHeader}>
            <View style={[styles.planIconBubble, { backgroundColor: plan.color + '18' }]}>
              {planKey === 'empresa'
                ? <Building2 color={plan.color} size={26} />
                : <User color={plan.color} size={26} />}
            </View>
            <View style={{ flex: 1, marginLeft: Spacing.md }}>
              <Text style={styles.planName}>{plan.label}</Text>
              <Text style={[styles.statusLabel, { color: statusColor }]}>{statusLabel}</Text>
            </View>
            <Sparkles color={plan.color} size={24} />
          </View>

          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: plan.color }]}>{plan.price}</Text>
            {plan.period ? <Text style={styles.period}>{plan.period}</Text> : null}
          </View>

          {/* Features */}
          <View style={styles.featureList}>
            {plan.features.map((f, i) => (
              <View key={i} style={styles.featureRow}>
                {f.included
                  ? <CheckCircle2 color={Colors.status.success} size={18} />
                  : <XCircle color={Colors.border.default} size={18} />}
                <Text style={[styles.featureText, !f.included && styles.featureOff]}>{f.label}</Text>
              </View>
            ))}
          </View>

          {/* Renewal date */}
          {driver?.subscriptionExpiry && (
            <View style={styles.billingBox}>
              <CreditCard color={Colors.text.secondary} size={18} />
              <Text style={styles.billingText}>
                {driver.subscriptionStatus === 'canceled' ? 'Activa hasta el ' : 'Próxima renovación el '}
                <Text style={{ fontWeight: FontWeight.bold }}>
                  {new Date(driver.subscriptionExpiry).toLocaleDateString('es-ES')}
                </Text>
              </Text>
            </View>
          )}
        </View>

        {/* ── CTA ── */}
        {isFreePlan ? (
          <AppButton
            label="Ver planes y contratar →"
            onPress={() => router.push('/(onboarding)/plans' as any)}
            fullWidth
            size="lg"
            style={{ marginTop: Spacing.md }}
          />
        ) : (
          <AppButton
            label="Gestionar suscripción en Stripe"
            onPress={handleManageSubscription}
            fullWidth
            variant="outline"
            style={{ marginTop: Spacing.md }}
            isLoading={loading}
          />
        )}

        {/* ── Upgrade prompt for Conductor → PRO ── */}
        {planKey === 'conductor' && (
          <TouchableOpacity
            style={styles.upgradeCard}
            onPress={() => router.push('/(onboarding)/plans' as any)}
          >
            <Sparkles color={Colors.orange.dark} size={20} />
            <View style={{ flex: 1, marginLeft: Spacing.md }}>
              <Text style={styles.upgradeTitle}>Mejora a Conductor PRO</Text>
              <Text style={styles.upgradeSubtitle}>Desbloquea el chequeo visual ADR del vehículo por solo 50€ más/año</Text>
            </View>
            <ChevronLeft color={Colors.orange.dark} size={20} style={{ transform: [{ rotate: '180deg' }] }} />
          </TouchableOpacity>
        )}

        {/* Cancel */}
        {driver?.subscriptionStatus === 'active' && !isFreePlan && (
          <TouchableOpacity style={styles.cancelBtn} onPress={handleManageSubscription}>
            <Text style={styles.cancelText}>Cancelar suscripción</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream, borderBottomWidth: 1, borderBottomColor: Colors.border.light,
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  scrollContent: { padding: Spacing.xl, paddingBottom: Spacing['4xl'], gap: Spacing.md },
  planCard: {
    backgroundColor: '#fff', borderRadius: Radius.xl, padding: Spacing.xl,
    borderWidth: 2, gap: Spacing.lg,
  },
  planHeader: { flexDirection: 'row', alignItems: 'center' },
  planIconBubble: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  planName: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  statusLabel: { fontSize: FontSize.sm, fontWeight: FontWeight.medium, marginTop: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  price: { fontSize: 38, fontWeight: FontWeight.bold },
  period: { fontSize: FontSize.base, color: Colors.text.secondary },
  featureList: { gap: Spacing.sm },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  featureText: { fontSize: FontSize.base, color: Colors.text.secondary },
  featureOff: { color: Colors.text.tertiary, textDecorationLine: 'line-through' },
  billingBox: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    padding: Spacing.md, backgroundColor: Colors.background.beige, borderRadius: Radius.lg,
  },
  billingText: { fontSize: FontSize.sm, color: Colors.text.secondary },
  upgradeCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.background.peach, borderRadius: Radius.xl,
    padding: Spacing.base, borderWidth: 1, borderColor: Colors.orange.light,
  },
  upgradeTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: Colors.orange.dark },
  upgradeSubtitle: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 2 },
  cancelBtn: { alignItems: 'center', paddingVertical: Spacing.md },
  cancelText: { color: Colors.status.error, fontSize: FontSize.sm, fontWeight: FontWeight.medium },
});
