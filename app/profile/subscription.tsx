import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, CreditCard, Sparkles, CheckCircle2 } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import AppButton from '../../components/ui/AppButton';

export default function SubscriptionScreen() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mi Suscripción</Text>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.planCard}>
          <View style={styles.planHeader}>
            <View>
              <Text style={styles.planName}>Plan Autónomo PRO</Text>
              <Text style={styles.planStatus}>Activa y al día</Text>
            </View>
            <Sparkles color={Colors.orange.dark} size={32} />
          </View>
          <Text style={styles.planPrice}>19.99€<Text style={styles.planPricePeriod}>/mes</Text></Text>
          
          <View style={styles.featureList}>
            {['Rutas ilimitadas', 'Validación IA de paneles ADR', 'Generación de Cartas de Porte', 'Almacenamiento de fotos en la nube'].map((txt, i) => (
              <View key={i} style={styles.featureRow}>
                <CheckCircle2 color={Colors.orange.dark} size={18} />
                <Text style={styles.featureText}>{txt}</Text>
              </View>
            ))}
          </View>

          <View style={styles.billingBox}>
            <CreditCard color={Colors.text.secondary} size={20} />
            <View style={styles.billingInfo}>
              <Text style={styles.billingText}>Próximo cobro el 24 de Abril</Text>
              <Text style={styles.billingCard}>Visa terminada en •••• 1234</Text>
            </View>
          </View>
          
          <AppButton label="Gestionar pago en Stripe" onPress={() => {}} fullWidth variant="outline" style={{ marginTop: Spacing.xl }} />
        </View>

        <TouchableOpacity style={styles.cancelBtn}>
          <Text style={styles.cancelText}>Cancelar suscripción</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream, borderBottomWidth: 1, borderBottomColor: Colors.border.light
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  scrollContent: { padding: Spacing.xl, paddingBottom: Spacing['4xl'] },
  planCard: { backgroundColor: '#fff', borderRadius: Radius.xl, padding: Spacing.xl, borderWidth: 1, borderColor: Colors.border.light },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  planName: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  planStatus: { fontSize: FontSize.sm, color: Colors.status.success, fontWeight: FontWeight.bold, marginTop: 4 },
  planPrice: { fontSize: 36, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.xl },
  planPricePeriod: { fontSize: FontSize.base, color: Colors.text.secondary, fontWeight: FontWeight.regular },
  featureList: { gap: Spacing.sm, marginBottom: Spacing.xl },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  featureText: { fontSize: FontSize.base, color: Colors.text.secondary },
  billingBox: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, backgroundColor: Colors.background.beige, borderRadius: Radius.lg, gap: Spacing.md },
  billingInfo: { flex: 1 },
  billingText: { fontSize: FontSize.sm, fontWeight: FontWeight.bold, color: Colors.text.primary },
  billingCard: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
  cancelBtn: { alignItems: 'center', padding: Spacing.xl },
  cancelText: { color: Colors.status.error, fontSize: FontSize.base, fontWeight: FontWeight.bold },
});
