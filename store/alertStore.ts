import { create } from 'zustand';
import { Alert as AppAlert, AlertPriority } from '../types/alert';
import { db } from '../lib/firebase';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  doc,
  updateDoc,
  addDoc,
  writeBatch,
  Timestamp,
} from '@react-native-firebase/firestore';
import { useAuthStore } from './authStore';

interface AlertStore {
  alerts: AppAlert[];
  isLoading: boolean;
  fetchAlerts: (driverId: string) => Promise<void>;
  markAsRead: (alertId: string) => Promise<void>;
  markAllAsRead: (driverId: string) => Promise<void>;
  getUnreadCount: () => number;
  getCriticalAlerts: () => AppAlert[];
  generateExpiryAlerts: () => Promise<void>;
}

function firestoreToAlert(id: string, data: Record<string, any>): AppAlert {
  return {
    id,
    driverId: data.driverId ?? '',
    type: data.type ?? 'system',
    priority: data.priority ?? 'low',
    title: data.title ?? '',
    message: data.message ?? '',
    isRead: data.isRead ?? false,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? data.createdAt ?? new Date().toISOString(),
    relatedDocId: data.relatedDocId ?? undefined,
    relatedRouteId: data.relatedRouteId ?? undefined,
  };
}

export const useAlertStore = create<AlertStore>((set, get) => ({
  alerts: [],
  isLoading: false,

  fetchAlerts: async (driverId: string) => {
    set({ isLoading: true });
    try {
      const q = query(
        collection(db, 'alerts'),
        where('driverId', '==', driverId),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      const alerts = snap.docs.map((d: any) => firestoreToAlert(d.id, d.data()));
      set({ alerts, isLoading: false });
    } catch (error: any) {
      if (error?.code === 'permission-denied') {
        // Silently ignore during development if rules aren't set up yet
        console.warn('[alertStore] alerts permissions missing in Firestore rules.');
      } else {
        console.error('[alertStore] fetchAlerts error:', error);
      }
      set({ alerts: [], isLoading: false });
    }
  },

  markAsRead: async (alertId: string) => {
    try {
      await updateDoc(doc(db, 'alerts', alertId), { isRead: true });
      set({
        alerts: get().alerts.map((a) =>
          a.id === alertId ? { ...a, isRead: true } : a
        ),
      });
    } catch (error) {
      console.error('[alertStore] markAsRead error:', error);
    }
  },

  markAllAsRead: async (driverId: string) => {
    try {
      const unread = get().alerts.filter((a) => !a.isRead);
      const batch = writeBatch(db);
      unread.forEach((a) => {
        batch.update(doc(db, 'alerts', a.id), { isRead: true });
      });
      await batch.commit();
      set({
        alerts: get().alerts.map((a) => ({ ...a, isRead: true })),
      });
    } catch (error) {
      console.error('[alertStore] markAllAsRead error:', error);
    }
  },

  getUnreadCount: () => {
    return get().alerts.filter((a) => !a.isRead).length;
  },

  getCriticalAlerts: () => {
    return get().alerts.filter(
      (a) => !a.isRead && (a.priority === 'critical' || a.priority === 'high')
    );
  },

  generateExpiryAlerts: async () => {
    const { driver } = useAuthStore.getState();
    if (!driver) return;

    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const alertsToCreate: Omit<AppAlert, 'id'>[] = [];

    // Check ADR certificate expiry
    if (driver.adrCertExpiry) {
      const adrExpiry = new Date(driver.adrCertExpiry);
      if (adrExpiry < now) {
        alertsToCreate.push({
          driverId: driver.id,
          type: 'adr_expiry',
          priority: 'critical',
          title: 'Certificado ADR Vencido',
          message: `Tu certificado ADR venció el ${adrExpiry.toLocaleDateString('es-ES')}. Renuévalo inmediatamente para seguir operando.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      } else if (adrExpiry < thirtyDaysFromNow) {
        const daysLeft = Math.ceil((adrExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        alertsToCreate.push({
          driverId: driver.id,
          type: 'adr_expiry',
          priority: 'high',
          title: 'Certificado ADR próximo a vencer',
          message: `Tu certificado ADR vence en ${daysLeft} días (${adrExpiry.toLocaleDateString('es-ES')}). Renuévalo antes.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Check CAP certificate expiry
    if (driver.capCertExpiry) {
      const capExpiry = new Date(driver.capCertExpiry);
      if (capExpiry < now) {
        alertsToCreate.push({
          driverId: driver.id,
          type: 'cap_expiry',
          priority: 'critical',
          title: 'CAP Vencido',
          message: `Tu certificado CAP venció el ${capExpiry.toLocaleDateString('es-ES')}. Es obligatorio renovarlo.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      } else if (capExpiry < thirtyDaysFromNow) {
        const daysLeft = Math.ceil((capExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        alertsToCreate.push({
          driverId: driver.id,
          type: 'cap_expiry',
          priority: 'high',
          title: 'CAP próximo a vencer',
          message: `Tu certificado CAP vence en ${daysLeft} días. Renuévalo antes de la fecha.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Check license expiry
    if (driver.licenseExpiry) {
      const licExpiry = new Date(driver.licenseExpiry);
      if (licExpiry < now) {
        alertsToCreate.push({
          driverId: driver.id,
          type: 'license_expiry',
          priority: 'critical',
          title: 'Permiso de Conducir Vencido',
          message: `Tu permiso venció el ${licExpiry.toLocaleDateString('es-ES')}. No puedes conducir sin un permiso vigente.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      } else if (licExpiry < thirtyDaysFromNow) {
        const daysLeft = Math.ceil((licExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        alertsToCreate.push({
          driverId: driver.id,
          type: 'license_expiry',
          priority: 'high',
          title: 'Permiso de Conducir próximo a vencer',
          message: `Tu permiso vence en ${daysLeft} días. Solicita la renovación cuanto antes.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Check Stripe Subscription expiry
    if (driver.subscriptionExpiry && !driver.companyId) {
      const subExpiry = new Date(driver.subscriptionExpiry);
      if (subExpiry < now) {
        alertsToCreate.push({
          driverId: driver.id,
          type: 'subscription_expiry',
          priority: 'high',
          title: 'Suscripción Vencida',
          message: `Tu suscripción de conductor autónomo venció el ${subExpiry.toLocaleDateString('es-ES')}. Renueva tu plan para no perder el acceso a funciones premium.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      } else if (subExpiry < thirtyDaysFromNow) {
        const daysLeft = Math.ceil((subExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        alertsToCreate.push({
          driverId: driver.id,
          type: 'subscription_expiry',
          priority: 'warning',
          title: 'Suscripción próxima a vencer',
          message: `Tu suscripción vence en ${daysLeft} días. Asegúrate de tener saldo en tu tarjeta o gestionar la renovación.`,
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (alertsToCreate.length === 0) return;

    // Check if similar alerts already exist today to avoid duplicates
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const existingQuery = query(
      collection(db, 'alerts'),
      where('driverId', '==', driver.id),
      where('createdAt', '>=', Timestamp.fromDate(todayStart)),
      limit(50)
    );

    let existingTypes: string[] = [];
    try {
      const existingSnap = await getDocs(existingQuery);
      existingTypes = existingSnap.docs.map((d: any) => d.data().type as string);
    } catch {
      // If index not yet created, skip dedup and write all
    }

    const newAlerts = alertsToCreate.filter((a) => !existingTypes.includes(a.type));
    if (newAlerts.length === 0) return;

    for (const alert of newAlerts) {
      await addDoc(collection(db, 'alerts'), {
        ...alert,
        createdAt: new Date(),
      });
    }

    // Refresh
    await get().fetchAlerts(driver.id);
  },
}));
