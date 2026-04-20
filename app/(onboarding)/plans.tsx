import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Check, Sparkles, Building2, User, ChevronRight } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import AppButton from '../../components/ui/AppButton';
import { useAuthStore } from '../../store/authStore';
import { db } from '../../lib/firebase';
import { doc, updateDoc } from '@react-native-firebase/firestore';
import { cloudFunctions } from '../../lib/firebase';

interface PlanFeature {
  label: string;
  included: boolean;
}

interface Plan {
  id: 'conductor' | 'conductor_pro' | 'empresa';
  title: string;
  price: string;
  period: string;
  badge?: string;
  color: string;
  features: PlanFeature[];
}

const PLANS: Plan[] = [
  {
    id: 'conductor',
    title: 'Conductor',
    price: '99€',
    period: '/año',
    color: Colors.status.info,
    features: [
      { label: 'Rutas ADR ilimitadas', included: true },
      { label: 'Archivo de cartas de porte', included: true },
      { label: 'Checklist cabina', included: true },
      { label: 'Soporte básico (email)', included: true },
      { label: 'Chequeo visual vehículo', included: false },
      { label: 'Multi-vehículo / empresa', included: false },
    ],
  },
  {
    id: 'conductor_pro',
    title: 'Conductor PRO',
    price: '149€',
    period: '/año',
    badge: 'Recomendado',
    color: Colors.orange.dark,
    features: [
      { label: 'Todo lo del plan Conductor', included: true },
      { label: 'Chequeo visual del vehículo', included: true },
      { label: 'IA para validación ADR', included: true },
      { label: 'Soporte prioritario (teléfono)', included: true },
      { label: 'Multi-vehículo / empresa', included: false },
    ],
  },
  {
    id: 'empresa',
    title: 'Empresa',
    price: 'A medida',
    period: '',
    color: Colors.text.primary,
    features: [
      { label: 'Multi-vehículo ilimitado', included: true },
      { label: 'Multi-conductor ilimitado', included: true },
      { label: 'Informes anuales ADR', included: true },
      { label: 'Panel de gestión empresa', included: true },
      { label: 'Soporte dedicado', included: true },
    ],
  },
];

function PlanCard({ plan, isSelected, onSelect }: { plan: Plan; isSelected: boolean; onSelect: () => void }) {
  const isRecommended = !!plan.badge;
  return (
    <TouchableOpacity
      onPress={onSelect}
      style={[
        styles.card,
        isSelected && styles.cardSelected,
        isRecommended && styles.cardRecommended,
      ]}
      activeOpacity={0.85}
    >
      {plan.badge && (
        <View style={[styles.badge, { backgroundColor: plan.color }]}>
          <Sparkles color="#fff" size={12} />
          <Text style={styles.badgeText}>{plan.badge}</Text>
        </View>
      )}

      <View style={styles.cardHeader}>
        <View style={[styles.planIconBubble, { backgroundColor: plan.color + '18' }]}>
          {plan.id === 'empresa'
            ? <Building2 color={plan.color} size={26} />
            : <User color={plan.color} size={26} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.planTitle}>{plan.title}</Text>
          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: plan.color }]}>{plan.price}</Text>
            <Text style={styles.period}>{plan.period}</Text>
          </View>
        </View>
        {isSelected && (
          <View style={[styles.selectedDot, { backgroundColor: plan.color }]}>
            <Check color="#fff" size={14} />
          </View>
        )}
      </View>

      <View style={styles.featureList}>
        {plan.features.map((f, i) => (
          <View key={i} style={styles.featureRow}>
            <View style={[styles.featureDot, { backgroundColor: f.included ? plan.color : Colors.border.default }]}>
              {f.included
                ? <Check color="#fff" size={10} />
                : <Text style={styles.featureX}>✕</Text>}
            </View>
            <Text style={[styles.featureLabel, !f.included && styles.featureLabelOff]}>{f.label}</Text>
          </View>
        ))}
      </View>
    </TouchableOpacity>
  );
}

export default function PlansScreen() {
  const router = useRouter();
  const { driver } = useAuthStore();
  const [selected, setSelected] = useState<Plan['id']>('conductor_pro');
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async () => {
    const plan = PLANS.find(p => p.id === selected)!;

    if (plan.id === 'empresa') {
      // Company plan: ask to contact sales
      Alert.alert(
        'Plan Empresa',
        'Contacta con nuestro equipo comercial para obtener un presupuesto personalizado.\n\n📞 615 182 601',
        [{ text: 'Entendido' }]
      );
      return;
    }

    setLoading(true);
    try {
      const priceId = plan.id === 'conductor'
        ? process.env.EXPO_PUBLIC_STRIPE_PRICE_CONDUCTOR
        : process.env.EXPO_PUBLIC_STRIPE_PRICE_CONDUCTOR_PRO;

      // Call Cloud Function to create Stripe Checkout session
      const createCheckout = cloudFunctions.httpsCallable('createCheckoutSessionMobile');
      const result = await createCheckout({ plan: plan.id, priceId });
      const { url } = result.data as { url?: string };
      if (url) {
        // Open Stripe Checkout in browser
        const { Linking } = await import('react-native');
        await Linking.openURL(url);
      } else {
        throw new Error('No URL returned');
      }
    } catch (e: any) {
      // If Cloud Function not available, navigate to dashboard
      console.warn('Checkout CF not available:', e.message);
      Alert.alert(
        'Pago no disponible',
        'El proceso de pago no está configurado aún. Puedes continuar usando ADRIA en modo gratuito.',
        [{ text: 'Continuar gratis', onPress: handleContinueFree }]
      );
    } finally {
      setLoading(false);
    }
  };

  const handleContinueFree = async () => {
    if (driver?.id) {
      try {
        await updateDoc(doc(db, 'drivers', driver.id), {
          guidedOnboardingCompleted: true,
          subscriptionPlan: 'free',
        });
      } catch (e) {
        console.warn('Could not update driver plan', e);
      }
    }
    router.replace('/(tabs)' as any);
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <Text style={styles.title}>Elige tu plan</Text>
        <Text style={styles.subtitle}>Empieza hoy mismo. Cancela cuando quieras.</Text>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {PLANS.map(plan => (
          <PlanCard
            key={plan.id}
            plan={plan}
            isSelected={selected === plan.id}
            onSelect={() => setSelected(plan.id)}
          />
        ))}

        <View style={styles.guarantee}>
          <Text style={styles.guaranteeText}>✅ Pago seguro con Stripe · 🔒 Sin compromisos · 📄 Factura incluida</Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <AppButton
          label={selected === 'empresa' ? 'Contactar ventas →' : 'Contratar plan seleccionado →'}
          onPress={handleSubscribe}
          isLoading={loading}
          fullWidth
          size="lg"
          icon={<ChevronRight color="#fff" size={20} />}
        />
        <TouchableOpacity onPress={handleContinueFree} style={styles.freeBtn}>
          <Text style={styles.freeBtnText}>Continuar gratis con funciones limitadas</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    backgroundColor: Colors.background.white,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    alignItems: 'center',
  },
  title: { fontSize: FontSize['2xl'], fontWeight: FontWeight.bold, color: Colors.text.primary },
  subtitle: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 4 },
  scrollContent: { padding: Spacing.xl, gap: Spacing.md, paddingBottom: Spacing['4xl'] },
  card: {
    backgroundColor: Colors.background.white,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    borderWidth: 2,
    borderColor: Colors.border.light,
    position: 'relative',
    overflow: 'hidden',
  },
  cardSelected: { borderColor: Colors.orange.dark },
  cardRecommended: {
    borderColor: Colors.orange.dark,
    shadowColor: Colors.orange.dark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    marginBottom: Spacing.sm,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: FontWeight.bold },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.lg },
  planIconBubble: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  planTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  price: { fontSize: FontSize['2xl'], fontWeight: FontWeight.bold },
  period: { fontSize: FontSize.sm, color: Colors.text.secondary },
  selectedDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  featureList: { gap: Spacing.sm },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  featureDot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  featureX: { color: Colors.text.tertiary, fontSize: 9, fontWeight: 'bold' },
  featureLabel: { fontSize: FontSize.sm, color: Colors.text.secondary, flex: 1 },
  featureLabelOff: { textDecorationLine: 'line-through', color: Colors.text.tertiary },
  guarantee: { alignItems: 'center', marginTop: Spacing.md },
  guaranteeText: { fontSize: FontSize.xs, color: Colors.text.tertiary, textAlign: 'center' },
  footer: {
    padding: Spacing.xl,
    backgroundColor: Colors.background.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
    gap: Spacing.sm,
  },
  freeBtn: { alignItems: 'center', paddingVertical: Spacing.xs },
  freeBtnText: { fontSize: FontSize.sm, color: Colors.text.tertiary, textDecorationLine: 'underline' },
});
