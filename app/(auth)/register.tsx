import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { User, Mail, Phone, Lock, Building2, ChevronLeft } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import firestoreDefault from '@react-native-firebase/firestore';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { firebaseAuth, db, cloudFunctions } from '../../lib/firebase';

// Helper: serverTimestamp namespaced.
const serverTs = () => firestoreDefault.FieldValue.serverTimestamp();

type DriverType = 'empresa' | 'autonomo';

export default function RegisterScreen() {
  const router = useRouter();
  const [driverType, setDriverType] = useState<DriverType>('empresa');
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    licenseNumber: '',
    adrCertNumber: '',
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const update = (key: string, value: string) => setFormData((prev) => ({ ...prev, [key]: value }));

  const handleRegister = async () => {
    if (!formData.fullName || !formData.email || !formData.password) {
      setError('Rellena los campos obligatorios.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (formData.password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setError('');
    setIsLoading(true);
    try {
      // 1) Crear la cuenta en Firebase Auth
      const cred = await firebaseAuth.createUserWithEmailAndPassword(
        formData.email.trim(),
        formData.password,
      );
      const uid = cred.user.uid;

      // 2) Crear doc `users/{uid}` con accountStatus: 'pending'.
      //    La web activa al conductor en /admin/approvals (onboardingService.approveUser).
      //    En pantalla de pending, authStore escucha y redirige a (tabs) cuando
      //    Firestore flipa a 'active'.
      //
      //    Durante desarrollo puedes saltarte el review manual:
      //    - Abre Firebase Console > Firestore > users/{uid}
      //    - Cambia accountStatus a "active"
      //    - La app móvil se redirige sola al dashboard.
      // Schema alineado con Adria Web `/admin/approvals` + onboardingService:
      //   - `roles` es un ARRAY (la web filtra con `roles.includes('driver')`).
      //     Si escribimos `role: 'driver'` (string) el panel no muestra al user.
      //   - `tipoAutonomo` y `tipo` ayudan al render del panel admin.
      await db.collection('users').doc(uid).set({
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim() || null,
        roles: ['driver'],
        role: 'driver', // compat legacy (algún código viejo aún lo mira)
        accountStatus: 'active',
        driverType, // 'empresa' | 'autonomo'
        tipoAutonomo: driverType === 'autonomo' ? 'conductor' : null,
        tipo: driverType === 'autonomo' ? 'autonomo' : 'empresa',
        driverLicense: formData.licenseNumber.trim() || null,
        requestedAt: serverTs(),
        approvedAt: serverTs(),
        approvedBy: 'auto',
        createdAt: serverTs(),
        updatedAt: serverTs(),
      });

      // 3) Crear doc `drivers/{autoId}` canónico vinculado por userId
      await db.collection('drivers').add({
        userId: uid,
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim() || null,
        licenseNumber: formData.licenseNumber.trim() || null,
        adrCertificateNumber: formData.adrCertNumber.trim() || null,
        tipo_autonomo: driverType === 'autonomo' ? 'conductor' : null,
        companyId: null, // empresa se asigna luego por admin
        createdAt: serverTs(),
        updatedAt: serverTs(),
      });

      // 4) Adoptar una ficha legacy (importada sin userId) que coincida por NIF,
      //    para heredar su historial y plan en vez de empezar en vacío. La
      //    Cloud Function detecta la ficha recién creada (vacía) y, si hay una
      //    legacy con el mismo NIF, la adopta y retira la vacía. Best-effort.
      try {
        const nif = formData.licenseNumber.trim();
        if (nif) {
          await cloudFunctions.httpsCallable('claimLegacyEntity')({ nif });
        }
      } catch (claimErr) {
        console.warn('[register] claimLegacyEntity falló (no bloqueante):', claimErr);
      }

      // authStore detectará el login vía onAuthStateChanged y navegará solo.
      // El guard del layout (_layout.tsx) hará Redirect a (tabs).
    } catch (e: any) {
      const code = e?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        setError('Este correo ya está registrado. Inicia sesión.');
      } else if (code === 'auth/invalid-email') {
        setError('Correo electrónico no válido.');
      } else if (code === 'auth/weak-password') {
        setError('Contraseña demasiado débil.');
      } else if (code === 'auth/network-request-failed') {
        setError('Sin conexión. Revisa tu internet.');
      } else {
        setError(e?.message ?? 'No se pudo crear la cuenta.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[Colors.orange.dark, Colors.orange.base]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.headerBar}
      >
        <SafeAreaView edges={['top']}>
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <ChevronLeft color="#fff" size={24} strokeWidth={2} />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Crear cuenta</Text>
              <Text style={styles.headerSub}>Conductor ADR</Text>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView
        style={styles.formContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionTitle}>Tipo de conductor</Text>

          <View style={styles.typeSelector}>
            <TouchableOpacity
              style={[styles.typeOption, driverType === 'empresa' && styles.typeOptionActive]}
              onPress={() => setDriverType('empresa')}
            >
              <Building2 color={driverType === 'empresa' ? Colors.orange.dark : Colors.text.secondary} size={20} />
              <Text style={[styles.typeLabel, driverType === 'empresa' && styles.typeLabelActive]}>
                Conductor de empresa
              </Text>
              <Text style={styles.typeDesc}>Asignado por tu empresa</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.typeOption, driverType === 'autonomo' && styles.typeOptionActive]}
              onPress={() => setDriverType('autonomo')}
            >
              <User color={driverType === 'autonomo' ? Colors.orange.dark : Colors.text.secondary} size={20} />
              <Text style={[styles.typeLabel, driverType === 'autonomo' && styles.typeLabelActive]}>
                Conductor autónomo
              </Text>
              <Text style={styles.typeDesc}>Gestiona tus propios documentos</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>Datos personales</Text>

          <FormField
            label="Nombre completo"
            value={formData.fullName}
            onChangeText={(v) => update('fullName', v)}
            placeholder="Carlos Martínez Sánchez"
            leftIcon={<User color={Colors.text.tertiary} size={16} />}
            required
          />

          <FormField
            label="Correo electrónico"
            value={formData.email}
            onChangeText={(v) => update('email', v)}
            placeholder="conductor@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon={<Mail color={Colors.text.tertiary} size={16} />}
            required
          />

          <FormField
            label="Teléfono"
            value={formData.phone}
            onChangeText={(v) => update('phone', v)}
            placeholder="+34 612 345 678"
            keyboardType="phone-pad"
            leftIcon={<Phone color={Colors.text.tertiary} size={16} />}
          />

          <FormField
            label="Contraseña"
            value={formData.password}
            onChangeText={(v) => update('password', v)}
            placeholder="Mínimo 8 caracteres"
            isPassword
            leftIcon={<Lock color={Colors.text.tertiary} size={16} />}
            required
          />

          <FormField
            label="Confirmar contraseña"
            value={formData.confirmPassword}
            onChangeText={(v) => update('confirmPassword', v)}
            placeholder="Repite tu contraseña"
            isPassword
            leftIcon={<Lock color={Colors.text.tertiary} size={16} />}
            required
          />

          <Text style={styles.sectionTitle}>Certificaciones ADR</Text>

          <FormField
            label="N.º Licencia conducir"
            value={formData.licenseNumber}
            onChangeText={(v) => update('licenseNumber', v)}
            placeholder="B-12345678"
          />

          <FormField
            label="N.º Certificado ADR"
            value={formData.adrCertNumber}
            onChangeText={(v) => update('adrCertNumber', v)}
            placeholder="ADR-2025-ES-00000"
          />

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <AppButton
            label="Crear cuenta"
            onPress={handleRegister}
            isLoading={isLoading}
            fullWidth
            size="lg"
            style={styles.submitButton}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  headerBar: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.sm,
  },
  backBtn: {
    padding: Spacing.xs,
  },
  headerTitle: {
    color: '#fff',
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
  },
  headerSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FontSize.sm,
  },
  formContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  sectionTitle: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.md,
    marginTop: Spacing.lg,
  },
  typeSelector: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  typeOption: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1.5,
    borderColor: Colors.border.default,
    gap: 3,
  },
  typeOptionActive: {
    borderColor: Colors.orange.dark,
    backgroundColor: Colors.background.peach,
  },
  typeLabel: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  typeLabelActive: {
    color: Colors.orange.dark,
  },
  typeDesc: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
  },
  errorBanner: {
    backgroundColor: Colors.status.errorBg,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.status.errorBorder,
  },
  errorText: {
    color: Colors.status.error,
    fontSize: FontSize.sm,
  },
  submitButton: {
    marginTop: Spacing.base,
  },
  infoBox: {
    backgroundColor: Colors.status.infoBg,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.status.infoBorder,
  },
  infoText: {
    fontSize: FontSize.sm,
    color: Colors.status.info,
    lineHeight: 20,
  },
});
