import { create } from 'zustand';
import {
  startBackgroundTracking,
  stopBackgroundTracking,
  startForegroundWatch,
  stopForegroundWatch,
  getCurrentPosition,
  isTrackingActive,
} from '../services/locationService';

interface LocationStore {
  isTracking: boolean;
  trackingRouteId: string | null;
  currentLat: number | null;
  currentLng: number | null;
  permissionDenied: boolean;
  error: string | null;
  isLiveWatching: boolean;
  startTracking: (routeId: string, driverId: string) => Promise<boolean>;
  stopTracking: () => Promise<void>;
  syncTrackingState: () => Promise<void>;
  fetchCurrentPosition: () => Promise<void>;
  updatePosition: (lat: number, lng: number) => void;
  startLiveUpdates: () => Promise<boolean>;
  stopLiveUpdates: () => Promise<void>;
}

export const useLocationStore = create<LocationStore>((set, get) => ({
  isTracking: false,
  trackingRouteId: null,
  currentLat: null,
  currentLng: null,
  permissionDenied: false,
  error: null,
  isLiveWatching: false,

  startTracking: async (routeId, driverId) => {
    set({ error: null });
    const success = await startBackgroundTracking(routeId, driverId, (lat, lng) => {
      get().updatePosition(lat, lng);
    });

    if (success) {
      set({ isTracking: true, trackingRouteId: routeId, permissionDenied: false });
    } else {
      set({
        permissionDenied: true,
        error: 'Permiso de ubicación denegado. Actívalo en Ajustes.',
      });
    }

    return success;
  },

  stopTracking: async () => {
    await stopBackgroundTracking();
    set({ isTracking: false, trackingRouteId: null, error: null });
  },

  syncTrackingState: async () => {
    const active = await isTrackingActive();
    if (!active) {
      set({ isTracking: false, trackingRouteId: null });
    }
  },

  fetchCurrentPosition: async () => {
    const position = await getCurrentPosition();
    if (position) {
      set({ currentLat: position.lat, currentLng: position.lng, permissionDenied: false });
    } else {
      set({ permissionDenied: true });
    }
  },

  updatePosition: (lat, lng) => {
    set({ currentLat: lat, currentLng: lng });
  },

  startLiveUpdates: async () => {
    if (get().isLiveWatching) return true;
    const ok = await startForegroundWatch((lat, lng) => {
      get().updatePosition(lat, lng);
    });
    if (ok) {
      set({ isLiveWatching: true, permissionDenied: false });
    } else {
      set({ permissionDenied: true });
    }
    return ok;
  },

  stopLiveUpdates: async () => {
    await stopForegroundWatch();
    set({ isLiveWatching: false });
  },
}));
