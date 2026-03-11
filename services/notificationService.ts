import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { db } from '../lib/firebase';
import firestore from '@react-native-firebase/firestore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function registerPushToken(userId: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  const granted = await requestNotificationPermissions();
  if (!granted) return null;

  try {
    // getDevicePushTokenAsync returns the native FCM token (Android) or APNs token (iOS)
    // This is what Firebase Cloud Messaging uses for push delivery
    const tokenData = await Notifications.getDevicePushTokenAsync();
    const token = tokenData.data;

    // Store FCM token in Firestore users/{uid} so Cloud Functions can send pushes
    await db.collection('users').doc(userId).update({
      fcmToken: token,
      fcmTokenPlatform: Platform.OS,
      fcmTokenUpdatedAt: firestore.FieldValue.serverTimestamp(),
    });

    return token;
  } catch (error) {
    console.error('[notificationService] registerPushToken error:', error);
    return null;
  }
}

export async function sendLocalNotification(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  if (Platform.OS === 'web') return;

  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: data ?? {} },
    trigger: null,
  });
}

export async function setBadgeCount(count: number): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.setBadgeCountAsync(count);
}

export function addNotificationReceivedListener(
  handler: (notification: Notifications.Notification) => void
): Notifications.Subscription {
  return Notifications.addNotificationReceivedListener(handler);
}

export function addNotificationResponseListener(
  handler: (response: Notifications.NotificationResponse) => void
): Notifications.Subscription {
  return Notifications.addNotificationResponseReceivedListener(handler);
}
