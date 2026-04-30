import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import {
  ChevronLeft,
  CreditCard,
  Sparkles,
  Truck,
  Crown,
  CheckCircle2,
  X,
  AlertTriangle,
  Clock,
  RefreshCw,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { PLANS } from '../../config/plans';
import type { PlanConfig, SubscriptionPlan } from '../../config/plans';
import { useSubscription } from '../../hooks/useSubscription';
import { useAuthStore } from '../../store/authStore';
import { createCheckoutSession, createPortalSession } from '../../lib/stripe';
import AppButton from '../../components/ui/AppButton';

// --- Plan Card ---

const PLAN_ICONS: Record<SubscriptionPlan, (color: string) => React.ReactNode> = {
  free: (color) => <Truck color={color} size={22} />,
  copiloto_basico: (color) => <Truck color={color} size={22} />,
  copiloto_pro: (color) => <Crown color={color} size={22} />,
  copiloto_empresa: (color) => <Sparkles color={color} size={22} />,
};

interface PlanCardProps {
  config: PlanConfig;
  isCurrentPlan: boolean;
  isProcessing: boolean;
  onSelect: (planId: SubscriptionPlan) => void;
}

function PlanCard({ config, isCurrentPlan, isProcessing, onSelect }: PlanCardProps) {
  const borderColor = isCurrentPlan
    ? Colors.status.success
    : config.isPopular
      ? Colors.orange.base
      : Colors.border.light;

  return (
    <View style={[styles.planCard, { borderColor }]}>
      {/* Badge */}
      {isCurrentPlan && (
        <View style={[styles.badge, { backgroundColor: Colors.status.success }]}>
          <Text style={styles.badgeText}>Plan Actual</Text>
        </View>
      )}
      {!isCurrentPlan && config.isPopular && (
        <View style={[styles.badge, { backgroundColor: Colors.orange.base }]}>
          <Text style={styles.badgeText}>Recomendado</Text>
        </View>
      )}

      {/* Header */}
      <View style={styles.planHeader}>
        <View style={[styles.planIconBox, config.isPopular && styles.planIconBoxPopular]}>
          {PLAN_ICONS[config.id](config.isPopular ? Colors.orange.dark : Colors.text.secondary)}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.planName}>{config.name}</Text>
          <Text style={styles.planDesc}>{config.description}</Text>
        </View>
      </View>

      {/* Price */}
      <View style={styles.priceRow}>
        <Text style={styles.priceValue}>
          {config.priceYearly === 0 ? '0' : `${config.priceYearly}`}
        </Text>
        <Text style={styles.priceSuffix}>
          {config.priceYearly === 0 ? ' EUR' : ' EUR/año'}
        </Text>
      </View>

      {/* Features (max 4 visible) */}
      <View style={styles.featureList}>
        {config.featureLabels.slice(0, 4).map((label, idx) => (
          <View key={idx} style={styles.featureRow}>
            <CheckCircle2 color={Colors.status.success} size={16} />
            <Text style={styles.featureText}>{label}</Text>
          </View>
        ))}
        {config.featureLabels.length > 4 && (
          <Text style={styles.featureExtra}>
            + {config.featureLabels.length - 4} funciones extra
          </Text>
        )}
      </View>

      {/* CTA */}
      <AppButton
        label={
          isProcessing
            ? 'Procesando...'
            : isCurrentPlan
              ? 'Plan Actual'
              : config.priceYearly === 0
                ? 'Cambiar a gratis'
                : 'Contratar'
        }
        onPress={() => onSelect(config.id)}
        disabled={isCurrentPlan || isProcessing}
        isLoading={isProcessing}
        variant={isCurrentPlan ? 'ghost' : config.isPopular ? 'primary' : 'outline'}
        fullWidth
      />
    </View>
  );
}

// --- Main Screen ---

// Helper: formats ISO date string to 'dd de mes de yyyy' in Spanish
function formatDate(iso: string): string {
  if (!iso) return 'Fecha no disponible';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return 'Fecha no disponible';
  
  return date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function SubscriptionScreen() {
  const router = useRouter();
  const { plan: currentPlan, stripeCustomerId, driverId, cancelAtPeriodEnd, subscriptionEnd } = useSubscription();
  const { refreshProfile } = useAuthStore();

  const [processingPlan, setProcessingPlan] = useState<SubscriptionPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [portalModalVisible, setPortalModalVisible] = useState(false);

  // Planes en orden descendente: PRO primero, Gratis al final
  const visiblePlans = [PLANS.copiloto_pro, PLANS.copiloto_basico, PLANS.free];

  const handleSelectPlan = async (planId: SubscriptionPlan) => {
    if (!driverId) {
      setError('No se encontró la entidad asociada a tu cuenta.');
      return;
    }

    setProcessingPlan(planId);
    setError(null);

    try {
      // Deep links nativos: Stripe devuelve al usuario directamente a la app
      const successUrl = Linking.createURL('profile/subscription');
      const cancelUrl = Linking.createURL('profile/subscription');

      // Si ya tiene suscripción activa con Stripe → mostrar modal de confirmación
      if (stripeCustomerId && currentPlan !== 'free') {
        setPortalModalVisible(true);
        setProcessingPlan(null);
        return;
      }

      // Plan gratis seleccionado sin suscripción activa → volver
      if (planId === 'free') {
        router.back();
        return;
      }

      // Nueva suscripción → crear checkout session
      const sessionUrl = await createCheckoutSession(
        planId,
        'driver',
        driverId,
        successUrl,
        cancelUrl,
      );

      await WebBrowser.openBrowserAsync(sessionUrl);
      // Refresh profile after user closes the browser
      await refreshProfile();
    } catch (err: unknown) {
      console.error('[Subscription] Error:', err);
      setError(
        err instanceof Error ? err.message : 'Error al procesar. Intenta de nuevo.',
      );
    } finally {
      setProcessingPlan(null);
    }
  };

  const handleManagePayment = async () => {
    if (!stripeCustomerId) return;

    setProcessingPlan(currentPlan);
    setError(null);
    try {
      const returnUrl = Linking.createURL('profile/subscription');
      const portalUrl = await createPortalSession(stripeCustomerId, returnUrl);
      await WebBrowser.openBrowserAsync(portalUrl);
      await refreshProfile();
    } catch (err: unknown) {
      console.error('[Subscription] Portal error:', err);
      setError(
        err instanceof Error ? err.message : 'Error al abrir el portal de pago.',
      );
    } finally {
      setProcessingPlan(null);
    }
  };

  const currentConfig = PLANS[currentPlan] ?? PLANS.free;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mi Suscripción</Text>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Current plan summary — tarjeta naranja */}
        <View style={styles.currentPlanCard}>
          {/* Etiqueta superior */}
          <View style={styles.currentPlanLabel}>
            <Text style={styles.currentPlanLabelText}>TU PLAN ACTUAL</Text>
          </View>

          <View style={styles.currentPlanHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.currentPlanName}>{currentConfig.name}</Text>
              <Text style={[
                styles.currentPlanStatus,
                cancelAtPeriodEnd && { color: 'rgba(255,255,255,0.75)' },
              ]}>
                {currentPlan === 'free'
                  ? 'Sin suscripción activa'
                  : cancelAtPeriodEnd
                    ? 'Cancelada — acceso activo'
                    : 'Activa y al día ✓'}
              </Text>
            </View>
            <Sparkles color="rgba(255,255,255,0.85)" size={32} />
          </View>

          <Text style={styles.currentPlanPrice}>
            {currentConfig.priceYearly}€
            <Text style={styles.currentPlanPeriod}>
              {currentConfig.priceYearly === 0 ? '' : '/año'}
            </Text>
          </Text>

          {/* Banner: cancelado con periodo de gracia */}
          {cancelAtPeriodEnd && subscriptionEnd && currentPlan !== 'free' && (
            <View style={styles.cancelBanner}>
              <AlertTriangle color="rgba(255,255,255,0.9)" size={16} />
              <Text style={styles.cancelBannerText}>
                Suscripción cancelada. Acceso hasta el{' '}
                <Text style={{ fontWeight: FontWeight.bold }}>{formatDate(subscriptionEnd)}</Text>.
              </Text>
            </View>
          )}

          {/* Texto: próxima renovación */}
          {!cancelAtPeriodEnd && subscriptionEnd && currentPlan !== 'free' && (
            <View style={styles.renewalRow}>
              <RefreshCw color="rgba(255,255,255,0.7)" size={14} />
              <Text style={styles.renewalText}>
                Próxima renovación: {formatDate(subscriptionEnd)}
              </Text>
            </View>
          )}

          {stripeCustomerId && currentPlan !== 'free' && (
            <AppButton
              label={cancelAtPeriodEnd ? 'Reactivar suscripción' : 'Gestionar pago en Stripe'}
              onPress={handleManagePayment}
              fullWidth
              variant="outline"
              isLoading={processingPlan === currentPlan}
              icon={<CreditCard color={Colors.orange.dark} size={16} />}
              style={{ marginTop: Spacing.md, backgroundColor: '#fff', borderColor: '#fff' }}
            />
          )}
        </View>

        {/* Error message */}
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => setError(null)}>
              <X color={Colors.status.error} size={18} />
            </TouchableOpacity>
          </View>
        )}

        {/* Available plans */}
        <Text style={styles.sectionTitle}>Planes disponibles</Text>

        {visiblePlans.map((plan) => (
          <PlanCard
            key={plan.id}
            config={plan}
            // Si está en periodo de cancelación, ningún plan muestra "Plan Actual" estáticamente
            // para incentivar la reactivación o cambio desde el portal
            isCurrentPlan={plan.id === currentPlan && !cancelAtPeriodEnd}
            isProcessing={processingPlan === plan.id}
            onSelect={handleSelectPlan}
          />
        ))}
      </ScrollView>

      {/* ── Portal Confirmation Modal ───────────────────────────── */}
      <Modal
        visible={portalModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPortalModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setPortalModalVisible(false)}>
          <Pressable style={styles.modalCard} onPress={() => {/* prevent bubble */}}>
            {/* Icon */}
            <View style={styles.modalIconBox}>
              <CreditCard color={Colors.orange.dark} size={28} />
            </View>

            {/* Title */}
            <Text style={styles.modalTitle}>Cambio de plan</Text>

            {/* Body */}
            <Text style={styles.modalBody}>
              Para cambiar o cancelar tu plan actual te llevaremos al{' '}
              <Text style={styles.modalBodyBold}>Portal de Gestión de Stripe</Text>.
              Allí podrás actualizar tu suscripción de forma segura.
            </Text>

            {/* Divider */}
            <View style={styles.modalDivider} />

            {/* Buttons */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalBtnCancel}
                activeOpacity={0.75}
                onPress={() => setPortalModalVisible(false)}
              >
                <Text style={styles.modalBtnCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalBtnConfirm}
                activeOpacity={0.85}
                onPress={async () => {
                  setPortalModalVisible(false);
                  if (!stripeCustomerId) return;
                  setProcessingPlan(currentPlan);
                  try {
                    const returnUrl = Linking.createURL('profile/subscription');
                    const portalUrl = await createPortalSession(stripeCustomerId, returnUrl);
                    await WebBrowser.openBrowserAsync(portalUrl);
                    await refreshProfile();
                  } catch (e: any) {
                    setError(e instanceof Error ? e.message : 'Error al abrir el portal.');
                  } finally {
                    setProcessingPlan(null);
                  }
                }}
              >
                {processingPlan ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalBtnConfirmText}>Ir al Portal</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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

  // Current plan card — fondo naranja
  currentPlanCard: {
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    ...Shadow.md,
    overflow: 'hidden',
  },
  currentPlanLabel: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    marginBottom: Spacing.md,
  },
  currentPlanLabelText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
    color: '#fff',
    letterSpacing: 1,
  },
  currentPlanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  currentPlanName: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
  currentPlanStatus: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.80)',
    fontWeight: FontWeight.semibold,
    marginTop: 4,
  },
  currentPlanPrice: {
    fontSize: 36,
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
  currentPlanPeriod: {
    fontSize: FontSize.base,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: FontWeight.regular,
  },
  cancelBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    padding: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  cancelBannerText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.92)',
    lineHeight: 20,
  },
  renewalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  renewalText: {
    fontSize: FontSize.sm,
    color: 'rgba(255,255,255,0.75)',
  },

  // Error
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    backgroundColor: Colors.status.errorBg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.status.errorBorder,
  },
  errorText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.status.error,
    marginRight: Spacing.sm,
  },

  // Section title
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginTop: Spacing.sm,
  },

  // Plan cards
  planCard: {
    backgroundColor: '#fff',
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    borderWidth: 2,
    ...Shadow.sm,
    gap: Spacing.md,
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
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceValue: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  priceSuffix: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    marginLeft: 4,
  },
  featureList: {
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

  // ── Portal modal ────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  modalCard: {
    width: '100%',
    backgroundColor: Colors.background.white,
    borderRadius: Radius.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    ...Shadow.md,
  },
  modalIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.orange.lighter,
  },
  modalTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  modalBody: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  modalBodyBold: {
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  modalDivider: {
    height: 1,
    backgroundColor: Colors.border.light,
    width: '100%',
    marginVertical: Spacing.lg,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
  },
  modalBtnCancel: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background.cream,
  },
  modalBtnCancelText: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.semibold,
    color: Colors.text.secondary,
  },
  modalBtnConfirm: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.orange.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnConfirmText: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
});

