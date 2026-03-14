import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useAuthStore } from '../store/authStore';

export default function Index() {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    // Return empty view while Firebase resolves auth state
    return <View style={{ flex: 1 }} />;
  }

  return <Redirect href={isAuthenticated ? '/(tabs)' : '/(auth)/onboarding'} />;
}
