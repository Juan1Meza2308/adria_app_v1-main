import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Shield, Truck, FileCheck, Mail, Lock } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

const FEATURES = [
  { icon: <Shield color={Colors.orange.dark} size={16} strokeWidth={2} />, text: 'Certificados ADR en regla' },
  { icon: <Truck color={Colors.orange.dark} size={16} strokeWidth={2} />, text: 'Rutas con GPS tracking' },
  { icon: <FileCheck color={Colors.orange.dark} size={16} strokeWidth={2} />, text: 'Documentos digitalizados' },
];

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, isLoading } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Por favor, introduce tu email y contraseña.');
      return;
    }
    setError('');
    try {
      await signIn(email.trim(), password);
      // No navegamos manualmente: el guard de (auth)/_layout.tsx detecta
      // `isAuthenticated` y redirige según `accountStatus`
      // (active → tabs, pending → pending screen, rejected → onboarding).
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo iniciar sesión.');
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[Colors.orange.dark, Colors.orange.base, '#FFAA66']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.topSection}
      >
        <SafeAreaView edges={['top']}>
          <View style={styles.brandBlock}>
            <View style={styles.logoCircle}>
              <Text style={styles.logoText}>A</Text>
            </View>
            <View>
              <Text style={styles.brandName}>ADRIA Driver</Text>
              <Text style={styles.brandTagline}>Transporte ADR · Profesional</Text>
            </View>
          </View>

          <View style={styles.featuresList}>
            {FEATURES.map((f, i) => (
              <View key={i} style={styles.featureRow}>
                <View style={styles.featureIcon}>{f.icon}</View>
                <Text style={styles.featureText}>{f.text}</Text>
              </View>
            ))}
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
          <Text style={styles.formTitle}>Acceder</Text>
          <Text style={styles.formSubtitle}>Introduce tus credenciales de conductor</Text>

          <View style={styles.form}>
            <FormField
              label="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              placeholder="conductor@empresa.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              leftIcon={<Mail color={Colors.text.tertiary} size={16} />}
            />

            <FormField
              label="Contraseña"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              isPassword
              leftIcon={<Lock color={Colors.text.tertiary} size={16} />}
            />

            {error ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <AppButton
              label="Entrar"
              onPress={handleLogin}
              isLoading={isLoading}
              fullWidth
              size="lg"
              style={styles.loginButton}
            />

            <TouchableOpacity style={styles.forgotLink} onPress={() => router.push('/(auth)/forgot-password')}>
              <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.registerSection}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>¿Eres conductor autónomo?</Text>
            <View style={styles.divider} />
          </View>

          <AppButton
            label="Registrarme como conductor"
            onPress={() => router.push('/(auth)/register')}
            variant="outline"
            fullWidth
            size="md"
          />

          <View style={styles.legalBlock}>
            <Text style={styles.legalText}>
              Al acceder aceptas los{' '}
              <Text style={styles.legalLink}>Términos de servicio</Text>
              {' '}y la{' '}
              <Text style={styles.legalLink}>Política de privacidad</Text>
            </Text>
          </View>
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
  topSection: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['2xl'],
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  logoCircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  logoText: {
    color: '#fff',
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
  },
  brandName: {
    color: '#fff',
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
  },
  brandTagline: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FontSize.sm,
  },
  featuresList: {
    gap: Spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  featureIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    color: 'rgba(255,255,255,0.95)',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
  },
  formContainer: {
    flex: 1,
    backgroundColor: Colors.background.cream,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -24,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  formTitle: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    marginBottom: Spacing.xl,
  },
  form: {
    gap: 0,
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
  loginButton: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  forgotLink: {
    alignSelf: 'center',
    paddingVertical: Spacing.sm,
  },
  forgotText: {
    color: Colors.orange.dark,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.medium,
  },
  registerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginVertical: Spacing.lg,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border.light,
  },
  dividerText: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    fontWeight: FontWeight.medium,
  },
  legalBlock: {
    marginTop: Spacing.xl,
    alignItems: 'center',
  },
  legalText: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
  legalLink: {
    color: Colors.orange.dark,
    fontWeight: FontWeight.medium,
  },
});
