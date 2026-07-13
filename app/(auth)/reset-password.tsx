import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Lock, ShieldCheck, AlertTriangle } from 'lucide-react-native';
import { firebaseAuth } from '../../lib/firebase';
import FormField from '../../components/ui/FormField';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

const MIN_PASSWORD_LENGTH = 8;

/**
 * Pantalla de restablecimiento de contraseña dentro de la app.
 *
 * Se abre cuando el usuario pulsa el enlace del correo de recuperación:
 * el enlace https://adriaapp.com/reset-password?oobCode=... lo intercepta la app
 * vía Universal Links (iOS) / App Links (Android) y expo-router lo enruta aquí.
 * Si la app no está instalada, el mismo enlace abre la web como fallback.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const { oobCode } = useLocalSearchParams<{ oobCode?: string }>();

  const [verifying, setVerifying] = useState(true);
  const [validCode, setValidCode] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Verificar el código de restablecimiento al abrir la pantalla.
  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!oobCode) {
        if (active) {
          setValidCode(false);
          setVerifying(false);
        }
        return;
      }
      try {
        const email = await firebaseAuth.verifyPasswordResetCode(oobCode);
        if (active) {
          setAccountEmail(email);
          setValidCode(true);
        }
      } catch {
        if (active) setValidCode(false);
      } finally {
        if (active) setVerifying(false);
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [oobCode]);

  const handleConfirm = async () => {
    if (!password || !confirmPassword) {
      setError('Introduce y confirma tu nueva contraseña.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await firebaseAuth.confirmPasswordReset(oobCode as string, password);
      setSuccess(true);
    } catch (err: any) {
      const code = String(err?.code ?? '');
      if (code.includes('expired-action-code')) {
        setError('El enlace ha expirado. Solicita uno nuevo desde "Olvidé mi contraseña".');
      } else if (code.includes('invalid-action-code')) {
        setError('El enlace no es válido o ya se usó. Solicita uno nuevo.');
      } else if (code.includes('weak-password')) {
        setError('La contraseña es demasiado débil. Usa al menos 8 caracteres.');
      } else {
        setError('No se pudo restablecer la contraseña. Inténtalo de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  const renderBody = () => {
    if (verifying) {
      return (
        <View style={styles.centerBlock}>
          <ActivityIndicator size="large" color={Colors.orange.dark} />
          <Text style={styles.infoText}>Verificando el enlace…</Text>
        </View>
      );
    }

    if (!validCode) {
      return (
        <View style={styles.centerBlock}>
          <View style={[styles.iconCircle, styles.iconCircleError]}>
            <AlertTriangle color={Colors.status.error} size={48} />
          </View>
          <Text style={styles.successTitle}>Enlace no válido</Text>
          <Text style={styles.infoText}>
            Este enlace de recuperación ha expirado o ya se ha utilizado. Solicita uno nuevo.
          </Text>
          <AppButton
            label="Solicitar nuevo enlace"
            onPress={() => router.replace('/(auth)/forgot-password')}
            fullWidth
            size="lg"
            style={{ marginTop: Spacing.xl }}
          />
        </View>
      );
    }

    if (success) {
      return (
        <View style={styles.centerBlock}>
          <View style={styles.iconCircle}>
            <ShieldCheck color={Colors.status.success} size={48} />
          </View>
          <Text style={styles.successTitle}>Contraseña actualizada</Text>
          <Text style={styles.infoText}>
            Tu contraseña se ha restablecido correctamente. Ya puedes iniciar sesión.
          </Text>
          <AppButton
            label="Iniciar sesión"
            onPress={() => router.replace('/(auth)/login')}
            fullWidth
            size="lg"
            style={{ marginTop: Spacing.xl }}
          />
        </View>
      );
    }

    return (
      <View style={styles.formContainer}>
        <View style={styles.instructionsBlock}>
          <Text style={styles.instructionsTitle}>Crea una nueva contraseña</Text>
          <Text style={styles.instructionsText}>
            {accountEmail
              ? `Establece una nueva contraseña para ${accountEmail}.`
              : 'Establece una nueva contraseña para tu cuenta.'}
          </Text>
        </View>

        <FormField
          label="Nueva contraseña"
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          isPassword
          leftIcon={<Lock color={Colors.text.tertiary} size={16} />}
        />

        <FormField
          label="Confirmar contraseña"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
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
          label="Restablecer contraseña"
          onPress={handleConfirm}
          isLoading={loading}
          fullWidth
          size="lg"
          style={styles.submitButton}
        />
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <Text style={styles.headerTitle}>Restablecer contraseña</Text>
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
          {renderBody()}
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
  centerBlock: {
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
  iconCircleError: {
    backgroundColor: Colors.status.errorBg,
    borderColor: Colors.status.errorBorder,
  },
  successTitle: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  infoText: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
