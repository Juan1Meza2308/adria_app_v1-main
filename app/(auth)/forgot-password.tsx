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
import { Mail, ChevronLeft, ShieldCheck } from 'lucide-react-native';
import { cloudFunctions } from '../../lib/firebase';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Cloud Function `sendPasswordResetEmail` (misma que usa la web): envía el correo
// con marca ADRIA vía SMTP de IONOS en lugar del correo genérico por defecto de
// Firebase, que llega desde un dominio sin SPF/DKIM propio y suele caer en spam.
const sendPasswordResetEmailFn = cloudFunctions.httpsCallable('sendPasswordResetEmail');

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleResetPassword = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Por favor, introduce tu correo electrónico.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError('El correo electrónico no es válido.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      // www: es el dominio canónico que sirve el AASA/assetlinks sin redirect
      // (adriaapp.com redirige a www, y ni iOS ni Android siguen redirects al
      // validar los deep links).
      await sendPasswordResetEmailFn({ email: trimmedEmail, baseUrl: 'https://www.adriaapp.com' });
      setSuccess(true);
    } catch (err: any) {
      // La Cloud Function siempre devuelve success cuando llega a ejecutarse
      // (anti-enumeración: no revela si el correo existe). Por eso NO restauramos
      // 'user-not-found'. Aquí solo caen fallos reales de red/servicio.
      const code = String(err?.code ?? '');
      const message = String(err?.message ?? '');
      if (/unavailable|deadline|network|timeout/i.test(code) || /network/i.test(message)) {
        setError('No pudimos conectar. Revisa tu conexión a internet e inténtalo de nuevo.');
      } else {
        setError('Ocurrió un error al enviar el correo de recuperación. Inténtalo de nuevo.');
      }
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
        <Text style={styles.headerTitle}>Recuperar contraseña</Text>
      </SafeAreaView>

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {success ? (
            <View style={styles.successBlock}>
              <View style={styles.iconCircle}>
                <ShieldCheck color={Colors.status.success} size={48} />
              </View>
              <Text style={styles.successTitle}>Correo enviado</Text>
              <Text style={styles.successText}>
                Hemos enviado un enlace de recuperación a:{'\n'}
                <Text style={{ fontWeight: 'bold' }}>{email}</Text>
              </Text>
              <AppButton
                label="Volver a Iniciar sesión"
                onPress={() => router.replace('/(auth)/login')}
                fullWidth
                size="lg"
                style={{ marginTop: Spacing.xl }}
              />
            </View>
          ) : (
            <View style={styles.formContainer}>
              <View style={styles.instructionsBlock}>
                <Text style={styles.instructionsTitle}>¿Olvidaste tu contraseña?</Text>
                <Text style={styles.instructionsText}>
                  Introduce la dirección de correo electrónico asociada a tu cuenta y te enviaremos un enlace para restablecer tu contraseña.
                </Text>
              </View>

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

              {error ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <AppButton
                label="Enviar enlace de recuperación"
                onPress={handleResetPassword}
                isLoading={loading}
                fullWidth
                size="lg"
                style={styles.submitButton}
              />
            </View>
          )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream,
  },
  backBtn: {
    padding: Spacing.xs,
    marginRight: Spacing.xs,
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing['4xl'],
  },
  formContainer: {
    gap: 0,
    marginTop: Spacing.lg,
  },
  instructionsBlock: {
    marginBottom: Spacing.xl,
  },
  instructionsTitle: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    marginBottom: Spacing.sm,
  },
  instructionsText: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    lineHeight: 22,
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
    marginTop: Spacing.md,
  },
  successBlock: {
    alignItems: 'center',
    paddingVertical: Spacing['4xl'],
    gap: Spacing.md,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.status.successBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.status.successBorder,
  },
  successTitle: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  successText: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
