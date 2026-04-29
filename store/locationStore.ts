import { create } from 'zustand';
import {
  startBackgroundTracking,
  stopBackgroundTracking,
  getCurrentPosition,
  isTrackingActive,
} from '../services/locationService';

interface LocationStore {
  isTracking: boolean;
  trackingRouteId: string | null;
  currentLat: number | null;
  currentLng: number | null;
  currentSpeed: number | null;
  permissionDenied: boolean;
  error: string | null;
  startTracking: (routeId: string, driverId: string) => Promise<boolean>;
  stopTracking: () => Promise<void>;
  syncTrackingState: () => Promise<void>;
  fetchCurrentPosition: () => Promise<void>;
  updatePosition: (lat: number, lng: number, speed?: number | null) => void;
}

const MIN_VALID_SPEED_MPS = 0.5;

function normalizeSpeed(raw: number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (!Number.isFinite(raw) || raw < 0) return null;
  return raw < MIN_VALID_SPEED_MPS ? 0 : raw;
}

export const useLocationStore = create<LocationStore>((set, get) => ({
  isTracking: false,
  trackingRouteId: null,
  currentLat: null,
  currentLng: null,
  currentSpeed: null,
  permissionDenied: false,
  error: null,

  startTracking: async (routeId, driverId) => {
    set({ error: null });
    const success = await startBackgroundTracking(routeId, driverId, (lat, lng, speed) => {
      get().updatePosition(lat, lng, speed);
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
    set({ isTracking: false, trackingRouteId: null, currentSpeed: null, error: null });
  },

  syncTrackingState: async () => {
    const active = await isTrackingActive();
    if (!active) {
      set({ isTracking: false, trackingRouteId: null, currentSpeed: null });
    }
  },

  fetchCurrentPosition: async () => {
    const position = await getCurrentPosition();
    if (position) {
      set({
        currentLat: position.lat,
        currentLng: position.lng,
        currentSpeed: normalizeSpeed(position.speed),
        permissionDenied: false,
      });
    } else {
      set({ permissionDenied: true });
    }
  },

  updatePosition: (lat, lng, speed) => {
    set({ currentLat: lat, currentLng: lng, currentSpeed: normalizeSpeed(speed ?? null) });
  },
}));
