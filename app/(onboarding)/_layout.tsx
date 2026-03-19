import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../store/authStore';

export default function OnboardingGuidedLayout() {
  const { isAuthenticated, driver } = useAuthStore();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  // If guided onboarding is already completed, redirect to tabs
  if (driver?.guidedOnboardingCompleted) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="guide" />
      <Stack.Screen name="plans" />
    </Stack>
  );
}
