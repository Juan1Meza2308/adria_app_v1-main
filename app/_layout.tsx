import '../services/locationTask';
import { useEffect, useRef } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LogBox, Platform } from 'react-native';

// Silenciar avisos conocidos de dev-mode que no afectan al comportamiento:
// - "Unable to activate keep awake": el emulador Android no expone wake lock real.
// - "InvocationTargetException" envolviendo la promesa anterior en LogBox.
if (__DEV__) {
  LogBox.ignoreLogs([
    /Unable to activate keep awake/i,
    /InvocationTargetException/i,
  ]);
}
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { useLocationStore } from '../store/locationStore';
import { useConnectivityStore } from '../store/connectivityStore';
import { useUIStore, useActiveTheme } from '../store/uiStore';
import { useAppVersionStore } from '../store/appVersionStore';
import ForceUpdateModal from '../components/ui/ForceUpdateModal';
import {
  addNotificationReceivedListener,
  addNotificationResponseListener,
} from '../services/notificationService';

function ServicesInitializer() {
  const { user, isAuthenticated, initialize } = useAuthStore();
  const { register, incrementUnread } = useNotificationStore();
  const { syncTrackingState } = useLocationStore();
  const { initialize: initConnectivity } = useConnectivityStore();
  const { initialize: initUI } = useUIStore();
  const { checkForUpdate } = useAppVersionStore();
  const receivedSub = useRef<ReturnType<typeof addNotificationReceivedListener> | null>(null);
  const responseSub = useRef<ReturnType<typeof addNotificationResponseListener> | null>(null);

  // Initialize Firebase Auth listener once on mount
  useEffect(() => {
    const unsubscribe = initialize();
    return unsubscribe;
  }, []);

  // Chequeo de actualización forzada: corre antes de resolver auth para poder
  // bloquear incluso a usuarios sin sesión.
  useEffect(() => {
    checkForUpdate();
  }, []);

  // Initialize connectivity watcher (drains offline queue on reconnect)
  useEffect(() => {
    const unsub = initConnectivity();
    return unsub;
  }, []);

  // Initialize theme listener
  useEffect(() => {
    const unsub = initUI();
    return unsub;
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    if (isAuthenticated && user?.id) {
      register(user.id);
    }

    syncTrackingState();

    receivedSub.current = addNotificationReceivedListener(() => {
      incrementUnread();
    });

    responseSub.current = addNotificationResponseListener(() => {
      // Deep-link handling can be added here
    });

    return () => {
      receivedSub.current?.remove();
      responseSub.current?.remove();
    };
  }, [isAuthenticated, user?.id]);

  return null;
}

export default function RootLayout() {
  useFrameworkReady();
  const theme = useActiveTheme();

  return (
    <SafeAreaProvider>
      <ServicesInitializer />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="document/[id]" />
        <Stack.Screen name="route/[id]" />
        <Stack.Screen name="verify/[code]" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <ForceUpdateModal />
    </SafeAreaProvider>
  );
}
