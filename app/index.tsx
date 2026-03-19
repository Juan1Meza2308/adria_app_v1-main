import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useAuthStore } from '../store/authStore';

export default function Index() {
  const { isAuthenticated, isLoading, driver } = useAuthStore();

  if (isLoading) {
    return <View style={{ flex: 1 }} />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/onboarding" />;
  }

  // If driver exists and hasn't completed guided onboarding, redirect there
  if (driver && !driver.guidedOnboardingCompleted) {
    return <Redirect href="/(onboarding)/guide" />;
  }

  return <Redirect href="/(tabs)" />;
}
