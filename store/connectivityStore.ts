/**
 * connectivityStore — estado de red + cola offline.
 *
 * - Suscribe a NetInfo.
 * - Cuando la red vuelve, procesa la cola offline automáticamente.
 * - Expone `pendingOps` para que la UI muestre un banner "Pendiente de sincronizar".
 */
import { create } from 'zustand';
import NetInfo, { NetInfoState, NetInfoSubscription } from '@react-native-community/netinfo';
import { pendingCount, processQueue } from '../services/offlineQueue';

interface ConnectivityState {
  isOnline: boolean;
  pendingOps: number;
  isSyncing: boolean;
  initialize: () => () => void;
  refreshPending: () => Promise<void>;
  forceSync: () => Promise<{ succeeded: number; failed: number; dropped: number } | null>;
}

export const useConnectivityStore = create<ConnectivityState>((set, get) => ({
  isOnline: true,
  pendingOps: 0,
  isSyncing: false,

  initialize: () => {
    let unsub: NetInfoSubscription | null = null;
    get().refreshPending();
    unsub = NetInfo.addEventListener((state: NetInfoState) => {
      const online = !!(state.isConnected && state.isInternetReachable !== false);
      const wasOffline = !get().isOnline;
      set({ isOnline: online });
      if (online && wasOffline) {
        // Al recuperar conexión, intentamos drenar la cola.
        get().forceSync();
      }
    });
    return () => {
      if (unsub) unsub();
    };
  },

  refreshPending: async () => {
    const n = await pendingCount();
    set({ pendingOps: n });
  },

  forceSync: async () => {
    if (get().isSyncing) return null;
    set({ isSyncing: true });
    try {
      const res = await processQueue();
      await get().refreshPending();
      return res;
    } finally {
      set({ isSyncing: false });
    }
  },
}));
