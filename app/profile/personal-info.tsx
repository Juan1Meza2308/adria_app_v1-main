import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, User, Phone, Mail, FileCheck } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';

export default function PersonalInfoScreen() {
  const router = useRouter();
  const { user, profile, driver } = useAuthStore();

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Datos personales</Text>
      </SafeAreaView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.sectionHeader}>
            <View style={styles.iconCircle}>
              <User color={Colors.orange.dark} size={20} />
            </View>
            <Text style={styles.sectionTitle}>Información básica</Text>
          </View>
          
          <FormField
            label="Nombre completo"
            value={profile?.fullName || ''}
            onChangeText={() => {}}
            editable={false}
            leftIcon={<User color={Colors.text.tertiary} size={16} />}
          />
          <FormField
            label="Correo electrónico"
            value={user?.email || ''}
            onChangeText={() => {}}
            editable={false}
            leftIcon={<Mail color={Colors.text.tertiary} size={16} />}
          />
          <FormField
            label="Teléfono"
            value={(profile as any)?.phone || ''}
            onChangeText={() => {}}
            editable={false}
            leftIcon={<Phone color={Colors.text.tertiary} size={16} />}
          />

          {driver && (
            <>
              <View style={[styles.sectionHeader, { marginTop: Spacing.xl }]}>
                <View style={[styles.iconCircle, { backgroundColor: Colors.status.infoBg }]}>
                  <FileCheck color={Colors.status.info} size={20} />
                </View>
                <Text style={styles.sectionTitle}>Datos profesionales</Text>
              </View>

              <FormField
                label="Licencia de Conducir"
                value={driver.licenseNumber || ''}
                onChangeText={() => {}}
                editable={false}
              />
              <FormField
                label="Certificado ADR"
                value={driver.adrCertNumber || ''}
                onChangeText={() => {}}
                editable={false}
              />
            </>
          )}

          <AppButton
            label="Solicitar modificación"
            onPress={() => {}}
            variant="outline"
            style={{ marginTop: Spacing.xl }}
            fullWidth
          />
          <Text style={styles.infoText}>
            Para cambiar tus datos, debes comunicarte con soporte técnico por motivos de seguridad legal.
          </Text>

        </ScrollView>
      </KeyboardAvoidingView>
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
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.md },
  iconCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.background.peach, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  infoText: { fontSize: FontSize.sm, color: Colors.text.secondary, textAlign: 'center', marginTop: Spacing.md, lineHeight: 20 },
});
