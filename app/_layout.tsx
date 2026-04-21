import '../services/locationTask';
import { useEffect, useRef } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform } from 'react-native';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { useLocationStore } from '../store/locationStore';
import { useConnectivityStore } from '../store/connectivityStore';
import { useUIStore, useActiveTheme } from '../store/uiStore';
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
  const receivedSub = useRef<ReturnType<typeof addNotificationReceivedListener> | null>(null);
  const responseSub = useRef<ReturnType<typeof addNotificationResponseListener> | null>(null);

  // Initialize Firebase Auth listener once on mount
  useEffect(() => {
    const unsubscribe = initialize();
    return unsubscribe;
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
    </SafeAreaProvider>
  );
}
