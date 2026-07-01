import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  Truck,
  Crown,
  Sparkles,
  CheckCircle2,
  Star,
  Globe,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { PLANS } from '../../config/plans';
import type { SubscriptionPlan } from '../../config/plans';
import { useSubscription } from '../../hooks/useSubscription';

const PLAN_ICONS: Record<SubscriptionPlan, (color: string) => React.ReactNode> = {
  free: (color) => <Truck color={color} size={22} />,
  copiloto_basico: (color) => <Truck color={color} size={22} />,
  copiloto_pro: (color) => <Crown color={color} size={22} />,
  copiloto_empresa: (color) => <Sparkles color={color} size={22} />,
};

export default function SubscriptionScreen() {
  const router = useRouter();
  const { plan: currentPlan, planName, cancelAtPeriodEnd, subscriptionEnd } = useSubscription();

  // Solo los planes para conductores de la APP: Copiloto PRO y Copiloto Básico.
  // No se muestran planes de Platform (Logistics/empresa) ni el plan gratuito.
  const visiblePlans = [PLANS.copiloto_pro, PLANS.copiloto_basico];

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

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
          <Text style={styles.currentStatus}>
            {currentPlan === 'free'
              ? 'Sin suscripción activa'
              : cancelAtPeriodEnd && subscriptionEnd
                ? `Cancelada · acceso hasta el ${fmtDate(subscriptionEnd)}`
                : subscriptionEnd
                  ? `Activa · renueva el ${fmtDate(subscriptionEnd)}`
                  : 'Activa'}
          </Text>
        </View>

        {/* CTA web */}
        <View style={styles.webBox}>
          <Globe color={Colors.orange.dark} size={28} />
          <Text style={styles.webTitle}>Gestiona tu suscripción en la web</Text>
          <Text style={styles.webBody}>
            Para contratar o cambiar tu plan, accede a{' '}
            <Text style={styles.webUrl}>adriaapp.com</Text>
            {' '}desde tu navegador con tu cuenta de Adria.
          </Text>
        </View>

        {/* Comparativa de planes (solo informativa) */}
        <Text style={styles.sectionTitle}>Planes disponibles</Text>

        {visiblePlans.map((plan) => {
          const isCurrent = plan.id === currentPlan;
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

              {plan.inheritedCount != null && (
                <View style={styles.proHighlight}>
                  <Star color={Colors.orange.dark} size={14} fill={Colors.orange.dark} />
                  <Text style={styles.proHighlightText}>
                    Todo lo del Básico +{' '}
                    {plan.featureLabels.length - plan.inheritedCount} funciones con IA
                  </Text>
                </View>
              )}

              <View style={styles.featureList}>
                {plan.featureLabels.map((label, idx) => {
                  const isExclusive =
                    plan.inheritedCount != null && idx >= plan.inheritedCount;
                  const showExclusiveHeader =
                    plan.inheritedCount != null && idx === plan.inheritedCount;
                  return (
                    <React.Fragment key={idx}>
                      {showExclusiveHeader && (
                        <View style={styles.exclusiveHeader}>
                          <Star
                            color={Colors.orange.dark}
                            size={13}
                            fill={Colors.orange.dark}
                          />
                          <Text style={styles.exclusiveHeaderText}>
                            Exclusivo {plan.name}
                          </Text>
                        </View>
                      )}
                      <View style={styles.featureRow}>
                        {isExclusive ? (
                          <Star
                            color={Colors.orange.dark}
                            size={15}
                            fill={Colors.orange.dark}
                          />
                        ) : (
                          <CheckCircle2 color={Colors.status.success} size={15} />
                        )}
                        <Text
                          style={[
                            styles.featureText,
                            isExclusive && styles.featureTextExclusive,
                          ]}
                        >
                          {label}
                        </Text>
                      </View>
                    </React.Fragment>
                  );
                })}
              </View>
            </View>
          );
        })}

        <Text style={styles.footer}>
          Para contratar, cambiar o cancelar tu plan visita{' '}
          <Text style={styles.webUrl}>adriaapp.com</Text>
        </Text>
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
  webBox: {
    backgroundColor: Colors.background.peach,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.orange.lighter,
  },
  webTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  webBody: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  webUrl: {
    fontWeight: FontWeight.bold,
    color: Colors.orange.dark,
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
  featureTextExclusive: {
    color: Colors.text.primary,
    fontWeight: FontWeight.semibold,
  },
  proHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: '#FFF0E0',
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  proHighlightText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.orange.dark,
    fontWeight: FontWeight.semibold,
  },
  exclusiveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.divider,
  },
  exclusiveHeaderText: {
    fontSize: FontSize.xs,
    color: Colors.orange.dark,
    fontWeight: FontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  footer: {
    fontSize: FontSize.sm,
    color: Colors.text.tertiary,
    textAlign: 'center',
    marginTop: Spacing.md,
    lineHeight: 20,
  },
});
