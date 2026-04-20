import { Redirect, Stack, useSegments } from 'expo-router';
import { useAuthStore } from '../../store/authStore';

export default function OnboardingGuidedLayout() {
  const { isAuthenticated, driver } = useAuthStore();
  const segments = useSegments() as string[];

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  const isPlansScreen = segments.includes('plans');

  // If guided onboarding is already completed, redirect to tabs
  // BUT allow access to the plans screen (so users can subscribe from profile)
  if (driver?.guidedOnboardingCompleted && !isPlansScreen) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="guide" />
      <Stack.Screen name="plans" />
    </Stack>
  );
}
