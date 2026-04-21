import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, CircleCheck as CheckCircle, Mail, LogOut, RefreshCw } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import AppButton from '../../components/ui/AppButton';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';

const STEPS = [
  { icon: <CheckCircle color={Colors.status.success} size={20} />, label: 'Solicitud enviada', done: true },
  { icon: <Clock color={Colors.status.warning} size={20} />, label: 'Revisión del equipo ADRIA', done: false },
  { icon: <Mail color={Colors.text.tertiary} size={20} />, label: 'Email de activación', done: false },
];

export default function PendingApprovalScreen() {
  const router = useRouter();
  const { profile, isAuthenticated, signOut, refreshProfile } = useAuthStore();
  const [loggingOut, setLoggingOut] = React.useState(false);

  // Si la cuenta ya está activa, redirigir al dashboard automáticamente.
  useEffect(() => {
    if (isAuthenticated && profile?.accountStatus === 'active') {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, profile?.accountStatus]);

  // Polling cada 15s: re-lee users/{uid} para detectar que el admin nos activó.
  // onAuthStateChanged no dispara cuando cambia el doc de Firestore, sólo cuando
  // cambia el usuario de Firebase Auth. Por eso necesitamos el polling.
  useEffect(() => {
    if (!isAuthenticated) return;
    const id = setInterval(() => {
      refreshProfile();
    }, 15_000);
    return () => clearInterval(id);
  }, [isAuthenticated, refreshProfile]);

  const handleLogout = () => {
    if (loggingOut) return; // guard anti doble-tap
    Alert.alert('Cerrar sesión', '¿Salir de esta cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            await signOut();
          } catch (e) {
            console.warn('[pending] signOut error:', e);
          } finally {
            // Navegamos explícitamente a onboarding. El guard de (auth)/_layout
            // sólo redirige cuando isAuthenticated es true; al quedar en false
            // simplemente renderiza la stack sin sacarnos de /pending.
            setLoggingOut(false);
            router.replace('/(auth)/onboarding');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <LinearGradient
        colors={[Colors.background.cream, Colors.background.peach]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.content}>
        <View style={styles.iconBlock}>
          <Clock color={Colors.orange.dark} size={40} strokeWidth={1.5} />
        </View>

        <Text style={styles.title}>Solicitud en revisión</Text>
        <Text style={styles.message}>
          Tu cuenta de conductor autónomo está siendo revisada por el equipo de ADRIA. Te avisaremos por correo cuando esté activada.
        </Text>

        <View style={styles.stepsCard}>
          {STEPS.map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <View style={[styles.stepIconBlock, step.done && styles.stepIconDone]}>
                {step.icon}
              </View>
              <Text style={[styles.stepLabel, !step.done && styles.stepLabelPending]}>{step.label}</Text>
              {step.done && (
                <View style={styles.doneTag}>
                  <Text style={styles.doneTagText}>Listo</Text>
                </View>
              )}
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <AppButton
            label="Comprobar estado"
            onPress={refreshProfile}
            fullWidth
            icon={<RefreshCw color="#fff" size={16} />}
            style={{ marginBottom: Spacing.sm }}
          />
          <AppButton
            label="Cerrar sesión"
            onPress={handleLogout}
            variant="outline"
            fullWidth
            icon={<LogOut color={Colors.orange.dark} size={16} />}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
  },
  iconBlock: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.orange.light,
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: FontSize['3xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  message: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  stepsCard: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    width: '100%',
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border.light,
    ...Shadow.sm,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  stepIconBlock: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.status.neutralBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconDone: {
    backgroundColor: Colors.status.successBg,
  },
  stepLabel: {
    flex: 1,
    fontSize: FontSize.base,
    color: Colors.text.primary,
    fontWeight: FontWeight.medium,
  },
  stepLabelPending: {
    color: Colors.text.secondary,
  },
  doneTag: {
    backgroundColor: Colors.status.successBg,
    borderRadius: Radius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.status.successBorder,
  },
  doneTagText: {
    fontSize: FontSize.xs,
    color: Colors.status.success,
    fontWeight: FontWeight.semibold,
  },
  actions: {
    width: '100%',
    marginTop: Spacing.sm,
  },
});
