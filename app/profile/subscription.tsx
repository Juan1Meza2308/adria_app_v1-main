import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, CreditCard, Sparkles, CheckCircle2 } from 'lucide-react-native';
import * as Linking from 'expo-linking';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import AppButton from '../../components/ui/AppButton';
import { useAuthStore } from '../../store/authStore';
import functions from '@react-native-firebase/functions';

// Apunta siempre a europe-west1 donde están desplegadas las Cloud Functions
const callableFn = (name: string) => functions().httpsCallable(name);

export default function SubscriptionScreen() {
  const router = useRouter();
  const { driver } = useAuthStore();
  const [loading, setLoading] = useState(false);

  const planName = driver?.subscriptionPlan || 'Sin plan activo';
  const planStatus = driver?.subscriptionStatus === 'active' 
    ? 'Activa y al día' 
    : driver?.subscriptionStatus === 'past_due' 
      ? 'Pago pendiente' 
      : driver?.subscriptionStatus === 'canceled' 
        ? 'Cancelada' 
        : 'Inactiva';
  
  const isStatusSuccess = driver?.subscriptionStatus === 'active';

  const handleManageSubscription = async () => {
    // Si no tiene stripeCustomerId, el portal no puede funcionar.
    // En este caso le indicamos al usuario que contacte al soporte o
    // debe completar el proceso de pago inicial primero.
    if (!driver?.stripeCustomerId) {
      Alert.alert(
        'Sin suscripción activa',
        'Aún no tienes una suscripción de pago configurada. Contacta con soporte para activar tu plan de conductor autónomo.',
        [{ text: 'Entendido' }]
      );
      return;
    }

    setLoading(true);
    try {
      const createPortalSession = callableFn('createPortalSession');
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
              <Text style={styles.planName}>{planName}</Text>
              <Text style={[styles.planStatus, !isStatusSuccess && { color: Colors.status.warning }]}>
                {planStatus}
              </Text>
            </View>
            <Sparkles color={Colors.orange.dark} size={32} />
          </View>
          
          <Text style={styles.planPrice}>
            {driver?.subscriptionPlan ? '19.99€' : '0.00€'}
            <Text style={styles.planPricePeriod}>/mes</Text>
          </Text>
          
          <View style={styles.featureList}>
            {['Rutas ilimitadas', 'Validación IA de paneles ADR', 'Generación de Cartas de Porte', 'Almacenamiento de fotos en la nube'].map((txt, i) => (
              <View key={i} style={styles.featureRow}>
                <CheckCircle2 color={Colors.orange.dark} size={18} />
                <Text style={styles.featureText}>{txt}</Text>
              </View>
            ))}
          </View>

          {driver?.subscriptionExpiry && (
            <View style={styles.billingBox}>
              <CreditCard color={Colors.text.secondary} size={20} />
              <View style={styles.billingInfo}>
                <Text style={styles.billingText}>
                  {driver.subscriptionStatus === 'canceled' ? 'Termina el ' : 'Próximo cobro el '}
                  {new Date(driver.subscriptionExpiry).toLocaleDateString('es-ES')}
                </Text>
              </View>
            </View>
          )}
          
          <AppButton 
            label="Gestionar pago en Stripe" 
            onPress={handleManageSubscription} 
            fullWidth 
            variant="outline" 
            style={{ marginTop: Spacing.xl }} 
            isLoading={loading}
          />
        </View>

        {!loading && driver?.subscriptionStatus === 'active' && (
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
  cancelBtn: { alignItems: 'center', padding: Spacing.xl },
  cancelText: { color: Colors.status.error, fontSize: FontSize.base, fontWeight: FontWeight.bold },
});
