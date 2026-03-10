import { create } from 'zustand';
import {
  requestNotificationPermissions,
  registerPushToken,
  sendLocalNotification,
  setBadgeCount,
} from '../services/notificationService';

interface NotificationStore {
  pushToken: string | null;
  permissionGranted: boolean;
  unreadCount: number;
  isRegistering: boolean;
  register: (userId: string) => Promise<void>;
  sendAlert: (title: string, body: string, data?: Record<string, unknown>) => Promise<void>;
  incrementUnread: () => void;
  markAllRead: () => void;
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  pushToken: null,
  permissionGranted: false,
  unreadCount: 0,
  isRegistering: false,

  register: async (userId) => {
    set({ isRegistering: true });
    const granted = await requestNotificationPermissions();
    if (!granted) {
      set({ permissionGranted: false, isRegistering: false });
      return;
    }
    const token = await registerPushToken(userId);
    set({ pushToken: token, permissionGranted: !!token, isRegistering: false });
  },

  sendAlert: async (title, body, data) => {
    await sendLocalNotification(title, body, data);
    const next = get().unreadCount + 1;
    set({ unreadCount: next });
    await setBadgeCount(next);
  },

  incrementUnread: () => {
    const next = get().unreadCount + 1;
    set({ unreadCount: next });
    setBadgeCount(next);
  },

  markAllRead: () => {
    set({ unreadCount: 0 });
    setBadgeCount(0);
  },
}));
