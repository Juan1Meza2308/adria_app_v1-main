import { Stack } from 'expo-router';

export default function DocumentLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="[id]" />
      <Stack.Screen name="sign" />
      <Stack.Screen name="create" />
      <Stack.Screen name="edit/[id]" />
      <Stack.Screen name="digitize" />
      <Stack.Screen name="digitize-review" />
    </Stack>
  );
}
