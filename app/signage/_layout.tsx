import { Stack } from 'expo-router';

export default function SignageLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="camera" />
      <Stack.Screen name="result" />
    </Stack>
  );
}
