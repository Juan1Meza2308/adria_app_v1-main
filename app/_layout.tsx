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
import {
  addNotificationReceivedListener,
  addNotificationResponseListener,
} from '../services/notificationService';

function ServicesInitializer() {
  const { user, isAuthenticated, initialize } = useAuthStore();
  const { register, incrementUnread } = useNotificationStore();
  const { syncTrackingState } = useLocationStore();
  const receivedSub = useRef<ReturnType<typeof addNotificationReceivedListener> | null>(null);
  const responseSub = useRef<ReturnType<typeof addNotificationResponseListener> | null>(null);

  // Initialize Firebase Auth listener once on mount
  useEffect(() => {
    const unsubscribe = initialize();
    return unsubscribe;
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

  return (
    <SafeAreaProvider>
      <ServicesInitializer />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="document/[id]" />
        <Stack.Screen name="route/[id]" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}
