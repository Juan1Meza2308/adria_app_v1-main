import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  ChevronLeft,
  Truck,
  Crown,
  Sparkles,
  CheckCircle2,
  Settings,
  ShieldCheck,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { PLANS } from '../../config/plans';
import type { SubscriptionPlan } from '../../config/plans';
import { useSubscription } from '../../hooks/useSubscription';
import { useAuthStore } from '../../store/authStore';
import { createCheckoutSession, createPortalSession } from '../../lib/stripe';
import AppButton from '../../components/ui/AppButton';

const PLAN_ICONS: Record<SubscriptionPlan, (color: string) => React.ReactNode> = {
  free: (color) => <Truck color={color} size={22} />,
  copiloto_basico: (color) => <Truck color={color} size={22} />,
  copiloto_pro: (color) => <Crown color={color} size={22} />,
  copiloto_empresa: (color) => <Sparkles color={color} size={22} />,
};

// Jerarquía de planes para decidir qué es "mejorar" vs "plan actual".
const PLAN_RANK: Record<SubscriptionPlan, number> = {
  free: 0,
  copiloto_basico: 1,
  copiloto_pro: 2,
  copiloto_empresa: 3,
};

// URLs de retorno tras el checkout/portal de Stripe (páginas de la web).
const SUCCESS_URL = 'https://adriaapp.com/planes/success';
const CANCEL_URL = 'https://adriaapp.com/planes';
const PORTAL_RETURN_URL = 'https://adriaapp.com/planes';

export default function SubscriptionScreen() {
  const router = useRouter();
  const {
    plan: currentPlan,
    planName,
    status,
    isActive,
    cancelAtPeriodEnd,
    subscriptionEnd,
    stripeCustomerId,
    driverId,
  } = useSubscription();
  const refreshProfile = useAuthStore((s) => s.refreshProfile);

  const [busyPlan, setBusyPlan] = useState<SubscriptionPlan | null>(null);
  const [managing, setManaging] = useState(false);

  // Solo planes de conductor contratables (REQ-APP-01): NO el gratuito (no es
  // contratable) ni planes de Platform (Logistics/Shipping).
  const visiblePlans = [PLANS.copiloto_pro, PLANS.copiloto_basico];
  const isPaidActive = currentPlan !== 'free' && isActive;

  // Al volver de Stripe (in-app browser cerrado) refrescamos el plan desde
  // Firestore, ya que el webhook actualiza la suscripción del conductor.
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
    }, [refreshProfile]),
  );

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

  const openStripe = async (url: string) => {
    // dismissButtonStyle y presentationStyle son solo iOS; en Android se ignoran
    // (se abre a pantalla completa). Los pasamos solo en iOS para evitar ruido.
    const options =
      Platform.OS === 'ios'
        ? {
            dismissButtonStyle: 'close' as const,
            presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
          }
        : {};
    await WebBrowser.openBrowserAsync(url, options);
    // Tras cerrar el navegador, refrescamos para reflejar el nuevo plan.
    await refreshProfile();
  };

  const handleSubscribe = async (planId: SubscriptionPlan) => {
    if (!driverId) {
      Alert.alert('Error', 'No se encontró tu perfil de conductor. Inténtalo más tarde.');
      return;
    }
    setBusyPlan(planId);
    try {
      const url = await createCheckoutSession(planId, 'driver', driverId, SUCCESS_URL, CANCEL_URL);
      await openStripe(url);
    } catch (e: any) {
      Alert.alert('No se pudo iniciar el pago', e?.message ?? 'Inténtalo de nuevo en unos minutos.');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleManage = async () => {
    if (!stripeCustomerId) {
      Alert.alert(
        'Sin datos de pago',
        'Aún no tienes un cliente de pago asociado. Contrata un plan primero.',
      );
      return;
    }
    setManaging(true);
    try {
      const url = await createPortalSession(stripeCustomerId, PORTAL_RETURN_URL);
      await openStripe(url);
    } catch (e: any) {
      Alert.alert('No se pudo abrir el portal', e?.message ?? 'Inténtalo de nuevo en unos minutos.');
    } finally {
      setManaging(false);
    }
  };

  const statusText =
    currentPlan === 'free'
      ? 'Sin suscripción activa'
      : cancelAtPeriodEnd && subscriptionEnd
        ? `Cancelada · acceso hasta el ${fmtDate(subscriptionEnd)}`
        : subscriptionEnd
          ? `Activa · renueva el ${fmtDate(subscriptionEnd)}`
          : status === 'past_due'
            ? 'Pago pendiente'
            : 'Activa';

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mi Suscripción</Text>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Plan actual */}
        <View style={styles.currentCard}>
          <Text style={styles.currentLabel}>TU PLAN ACTUAL</Text>
          <Text style={styles.currentPlanName}>{planName}</Text>
          <Text style={styles.currentStatus}>{statusText}</Text>

          {isPaidActive && (
            <TouchableOpacity
              onPress={handleManage}
              disabled={managing}
              style={styles.manageBtn}
              activeOpacity={0.8}
            >
              <Settings color="#fff" size={16} />
              <Text style={styles.manageBtnText}>
                {managing ? 'Abriendo…' : 'Gestionar suscripción'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Planes disponibles */}
        <Text style={styles.sectionTitle}>Planes disponibles</Text>

        {visiblePlans.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          const isUpgrade =
            plan.id !== 'free' && PLAN_RANK[plan.id] > PLAN_RANK[currentPlan];
          const ctaLabel = currentPlan === 'free' ? 'Contratar' : 'Mejorar a este plan';

          return (
            <View
              key={plan.id}
              style={[
                styles.planCard,
                isCurrent && styles.planCardCurrent,
                plan.isPopular && !isCurrent && styles.planCardPopular,
              ]}
            >
              {isCurrent && (
                <View style={[styles.badge, { backgroundColor: Colors.status.success }]}>
                  <Text style={styles.badgeText}>Plan actual</Text>
                </View>
              )}
              {!isCurrent && plan.isPopular && (
                <View style={[styles.badge, { backgroundColor: Colors.orange.base }]}>
                  <Text style={styles.badgeText}>Recomendado</Text>
                </View>
              )}

              <View style={styles.planHeader}>
                <View style={[styles.planIconBox, plan.isPopular && styles.planIconBoxPopular]}>
                  {PLAN_ICONS[plan.id](plan.isPopular ? Colors.orange.dark : Colors.text.secondary)}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.planDesc}>{plan.description}</Text>
                </View>
              </View>

              <Text style={styles.planPrice}>
                {plan.priceYearly === 0 ? 'Gratis' : `${plan.priceYearly} €/año`}
              </Text>

              <View style={styles.featureList}>
                {plan.featureLabels.slice(0, 4).map((label, idx) => (
                  <View key={idx} style={styles.featureRow}>
                    <CheckCircle2 color={Colors.status.success} size={15} />
                    <Text style={styles.featureText}>{label}</Text>
                  </View>
                ))}
                {plan.featureLabels.length > 4 && (
                  <Text style={styles.featureExtra}>
                    + {plan.featureLabels.length - 4} funciones más
                  </Text>
                )}
              </View>

              {isCurrent ? (
                <View style={styles.currentTag}>
                  <CheckCircle2 color={Colors.status.success} size={16} />
                  <Text style={styles.currentTagText}>Es tu plan actual</Text>
                </View>
              ) : isUpgrade ? (
                <AppButton
                  label={ctaLabel}
                  onPress={() => handleSubscribe(plan.id)}
                  isLoading={busyPlan === plan.id}
                  disabled={busyPlan !== null}
                  variant={plan.isPopular ? 'primary' : 'outline'}
                  fullWidth
                />
              ) : isPaidActive ? (
                // Bajar de plan: se gestiona desde el portal de Stripe.
                <Text style={styles.downgradeNote}>
                  Para cambiar a este plan, usa “Gestionar suscripción”.
                </Text>
              ) : null}
            </View>
          );
        })}

        <View style={styles.secureRow}>
          <ShieldCheck color={Colors.text.tertiary} size={14} />
          <Text style={styles.secureText}>Pagos seguros procesados por Stripe</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  scrollContent: {
    padding: Spacing.base,
    paddingBottom: Spacing['4xl'],
    gap: Spacing.base,
  },
  currentCard: {
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.xs,
    ...Shadow.md,
  },
  currentLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 1,
  },
  currentPlanName: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
  currentStatus: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.8)',
  },
  manageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  manageBtnText: {
    color: '#fff',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginTop: Spacing.sm,
  },
  planCard: {
    backgroundColor: '#fff',
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    borderWidth: 2,
    borderColor: Colors.border.light,
    ...Shadow.sm,
    gap: Spacing.md,
  },
  planCardCurrent: {
    borderColor: Colors.status.success,
  },
  planCardPopular: {
    borderColor: Colors.orange.base,
  },
  badge: {
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
    marginTop: -Spacing.md,
    marginBottom: Spacing.xs,
  },
  badgeText: {
    color: '#fff',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  planIconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.lg,
    backgroundColor: Colors.background.beige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planIconBoxPopular: {
    backgroundColor: '#FFF0E0',
  },
  planName: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  planDesc: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
  },
  planPrice: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  featureList: { gap: Spacing.sm },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  featureText: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    flex: 1,
  },
  featureExtra: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.semibold,
    textTransform: 'uppercase',
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  currentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  currentTagText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.status.success,
  },
  downgradeNote: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  secureText: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
  },
});
