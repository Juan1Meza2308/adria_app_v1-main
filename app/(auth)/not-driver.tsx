import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, LogOut, Globe } from 'lucide-react-native';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import AppButton from '../../components/ui/AppButton';
import { useAuthStore } from '../../store/authStore';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';

/**
 * Pantalla de bloqueo para usuarios que inician sesión en la app móvil
 * pero no tienen rol 'driver' (admins, empresas, cargadores).
 *
 * La app móvil es exclusiva para conductores. Los otros roles deben usar
 * el panel web.
 */
export default function NotDriverScreen() {
  const router = useRouter();
  const { profile, signOut } = useAuthStore();
  const [loggingOut, setLoggingOut] = useState(false);

  const roleLabel = (() => {
    const roles = profile?.roles ?? [];
    if (roles.includes('admin' as any)) return 'Administrador';
    if (roles.includes('company' as any)) return 'Empresa';
    if (roles.length > 0) return roles.join(', ');
    return 'Usuario sin rol asignado';
  })();

  const handleLogout = () => {
    if (loggingOut) return;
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
            console.warn('[not-driver] signOut error:', e);
          } finally {
            setLoggingOut(false);
            router.replace('/(auth)/onboarding');
          }
        },
      },
    ]);
  };

  const openWeb = () => {
    Linking.openURL('https://adriaapp.com').catch(() => {});
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <LinearGradient
        colors={[Colors.background.cream, Colors.background.peach]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.content}>
        <View style={styles.iconBlock}>
          <AlertTriangle color={Colors.orange.dark} size={40} strokeWidth={1.5} />
        </View>

        <Text style={styles.title}>Esta app es para conductores</Text>
        <Text style={styles.message}>
          Tu cuenta tiene el rol <Text style={styles.roleHighlight}>{roleLabel}</Text>,
          por lo que no puede usar esta aplicación móvil. Los perfiles distintos de
          conductor deben acceder al panel web para gestionar la plataforma.
        </Text>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>Correo conectado</Text>
          <Text style={styles.infoValue}>{profile?.fullName ? `${profile.fullName} · ` : ''}{roleLabel}</Text>
        </View>

        <View style={styles.actions}>
          <AppButton
            label="Abrir panel web"
            onPress={openWeb}
            fullWidth
            icon={<Globe color="#fff" size={16} />}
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
  root: { flex: 1, backgroundColor: Colors.background.cream },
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
  title: { fontSize: FontSize['3xl'], fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center' },
  message: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 24 },
  roleHighlight: { color: Colors.orange.dark, fontWeight: FontWeight.bold },
  infoCard: {
    backgroundColor: Colors.ui.cardBg,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    width: '100%',
    borderWidth: 1,
    borderColor: Colors.border.light,
    ...Shadow.sm,
  },
  infoLabel: { fontSize: FontSize.xs, color: Colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  infoValue: { fontSize: FontSize.base, color: Colors.text.primary, fontWeight: FontWeight.semibold },
  actions: { width: '100%', marginTop: Spacing.sm },
});
