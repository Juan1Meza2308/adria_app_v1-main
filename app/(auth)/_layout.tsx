import { usePathname, Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../store/authStore';

export default function AuthLayout() {
  const { isAuthenticated, profile } = useAuthStore();
  const pathname = usePathname();

  // El enlace de recuperación (Universal/App Link) debe abrir siempre la pantalla
  // de restablecimiento, aunque exista una sesión activa.
  const isResetPassword =
    pathname === '/reset-password' || pathname === '/(auth)/reset-password';

  if (isAuthenticated && !isResetPassword) {
    const status = profile?.accountStatus;
    const isDriver = (profile?.roles ?? []).includes('driver' as any);

    // Esta app es sólo para conductores. Admins y empresas ven mensaje
    // explicando que deben usar el panel web.
    if (!isDriver) {
      if (pathname !== '/not-driver' && pathname !== '/(auth)/not-driver') {
        return <Redirect href="/(auth)/not-driver" />;
      }
    } else if (status === 'pending') {
      // Para pruebas de cliente: bypass de revisión manual.
      // Los usuarios recién registrados entran directo al dashboard.
      return <Redirect href="/(tabs)" />;
    } else if (status === 'rejected') {
      // Cuenta rechazada: la dejamos en login/onboarding con mensaje.
      // (No hay pantalla específica de rechazo por ahora.)
      // El usuario tendría que cerrar sesión.
    } else {
      // active / undefined (legacy): al dashboard.
      return <Redirect href="/(tabs)" />;
    }
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="pending" />
      <Stack.Screen name="not-driver" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="onboarding" />
    </Stack>
  );
}
