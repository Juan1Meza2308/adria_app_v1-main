import { create } from 'zustand';
import { Route, RouteStatus, CercaliaRouteData, SignageStatus } from '../types/route';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, limit, getDocs, doc, setDoc, updateDoc } from '@react-native-firebase/firestore';
import { calculateRoute } from '../services/cercaliaService';
import { useAuthStore } from './authStore';

interface RouteStore {
  routes: Route[];
  selectedRoute: Route | null;
  isLoading: boolean;
  filter: RouteStatus | 'all';
  calculatingRouteId: string | null;
  fetchRoutes: (driverId: string) => Promise<void>;
  selectRoute: (route: Route | null) => void;
  setFilter: (filter: RouteStatus | 'all') => void;
  getFilteredRoutes: () => Route[];
  getActiveRoute: () => Route | undefined;
  calculateCercaliaRoute: (routeId: string) => Promise<void>;
  updateRoutePosition: (routeId: string, lat: number, lng: number) => void;
  updateRouteStatus: (routeId: string, status: RouteStatus) => Promise<void>;
  updateSignageResult: (routeId: string, status: SignageStatus, score: number) => void;
  shareRoute: (routeId: string) => Promise<string>;
}

function firestoreToRoute(docId: string, data: Record<string, any>): Route {
  return {
    id: docId,
    documentId: data.documentId ?? undefined,
    driverId: data.driverId ?? '',
    status: data.status ?? 'planned',
    origin: {
      id: 'origin',
      name: data.originName ?? data.startLocation?.name ?? 'Origen',
      address: data.originAddress ?? data.startLocation?.address ?? '',
      coordinates: {
        lat: data.originLat ?? data.startLocation?.lat ?? 0,
        lng: data.originLng ?? data.startLocation?.lng ?? 0,
      },
    },
    destination: {
      id: 'destination',
      name: data.destinationName ?? data.endLocation?.name ?? 'Destino',
      address: data.destinationAddress ?? data.endLocation?.address ?? '',
      coordinates: {
        lat: data.destinationLat ?? data.endLocation?.lat ?? 0,
        lng: data.destinationLng ?? data.endLocation?.lng ?? 0,
      },
    },
    stops: Array.isArray(data.stops)
      ? data.stops.map((s: Record<string, any>) => ({
          id: s.id ?? '',
          name: s.name ?? '',
          address: s.address ?? '',
          coordinates: { lat: s.coordinates?.lat ?? 0, lng: s.coordinates?.lng ?? 0 },
          estimatedArrival: s.estimatedArrival ?? undefined,
          actualArrival: s.actualArrival ?? undefined,
        }))
      : undefined,
    distanceKm: data.distanceKm ?? 0,
    estimatedDurationMin: data.estimatedDurationMin ?? 0,
    actualStartTime: data.actualStartTime?.toDate?.()?.toISOString?.() ?? undefined,
    actualEndTime: data.actualEndTime?.toDate?.()?.toISOString?.() ?? undefined,
    signageStatus: data.signageStatus ?? 'not_validated',
    signageScore: data.signageScore ?? undefined,
    currentLat: data.currentLat ?? undefined,
    currentLng: data.currentLng ?? undefined,
    progressPercent: data.progressPercent ?? undefined,
    sharingLocation: data.sharingLocation ?? false,
    sharedToken: data.sharedToken ?? undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
    notes: data.notes ?? undefined,
    cercaliaData: data.cercaliaData ?? undefined,
  };
}

export const useRouteStore = create<RouteStore>((set, get) => ({
  routes: [],
  selectedRoute: null,
  isLoading: false,
  filter: 'all',
  calculatingRouteId: null,

  fetchRoutes: async (driverId: string) => {
    set({ isLoading: true });
    try {
      const q = query(
        collection(db, 'routes'),
        where('driverId', '==', driverId),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const snap = await getDocs(q);

      const routes = snap.docs.map((d) => firestoreToRoute(d.id, d.data()));
      set({ routes, isLoading: false });
    } catch (error) {
      console.error('[routeStore] fetchRoutes error:', error);
      set({ isLoading: false });
    }
  },

  selectRoute: (route) => set({ selectedRoute: route }),

  setFilter: (filter) => set({ filter }),

  getFilteredRoutes: () => {
    const { routes, filter } = get();
    if (filter === 'all') return routes;
    return routes.filter((r) => r.status === filter);
  },

  getActiveRoute: () => get().routes.find((r) => r.status === 'active'),

  calculateCercaliaRoute: async (routeId: string) => {
    const route = get().routes.find((r) => r.id === routeId);
    if (!route) return;

    set({ calculatingRouteId: routeId });

    try {
      const result = await calculateRoute(
        route.origin.coordinates,
        route.destination.coordinates,
        route.stops?.map((s) => s.coordinates)
      );

      const cercaliaData: CercaliaRouteData = {
        geometry: result.geometry,
        instructions: result.instructions,
        bounds: result.bounds,
      };

      const updatedRoute: Route = {
        ...route,
        distanceKm: result.distanceKm > 0 ? result.distanceKm : route.distanceKm,
        estimatedDurationMin: result.durationMin > 0 ? result.durationMin : route.estimatedDurationMin,
        cercaliaData,
      };

      set((state) => ({
        routes: state.routes.map((r) => (r.id === routeId ? updatedRoute : r)),
        selectedRoute: state.selectedRoute?.id === routeId ? updatedRoute : state.selectedRoute,
        calculatingRouteId: null,
      }));
    } catch {
      set({ calculatingRouteId: null });
      throw new Error('No se pudo calcular la ruta con Cercalia. Inténtalo de nuevo.');
    }
  },

  updateRoutePosition: (routeId: string, lat: number, lng: number) => {
    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId ? { ...r, currentLat: lat, currentLng: lng } : r
      ),
    }));
  },

  updateRouteStatus: async (routeId: string, status: RouteStatus) => {
    const now = new Date();
    const updates: Record<string, any> = {
      status,
      updatedAt: now,
    };
    if (status === 'active') updates.actualStartTime = now;
    if (status === 'completed') updates.actualEndTime = now;

    try {
      await updateDoc(doc(db, 'routes', routeId), updates);
    } catch (error) {
      console.error('[routeStore] updateRouteStatus error:', error);
      throw error;
    }

    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId
          ? {
              ...r,
              status,
              actualStartTime:
                status === 'active' ? now.toISOString() : r.actualStartTime,
              actualEndTime:
                status === 'completed' ? now.toISOString() : r.actualEndTime,
              updatedAt: now.toISOString(),
            }
          : r
      ),
      selectedRoute:
        state.selectedRoute?.id === routeId
          ? { ...state.selectedRoute, status }
          : state.selectedRoute,
    }));
  },

  updateSignageResult: (routeId: string, status: SignageStatus, score: number) => {
    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId ? { ...r, signageStatus: status, signageScore: score } : r
      ),
    }));
  },

  shareRoute: async (routeId: string) => {
    const { user, driver } = useAuthStore.getState();
    if (!user) throw new Error('No autenticado');

    const token = `${routeId.substring(0, 6)}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const sharedRef = doc(collection(db, 'sharedRoutes'));
    await setDoc(sharedRef, {
      routeId,
      driverId: driver?.id ?? '',
      token,
      createdBy: user.id,
      createdAt: new Date(),
      expiresAt,
      isActive: true,
    });

    const routeRef = doc(db, 'routes', routeId);
    await updateDoc(routeRef, {
      sharingLocation: true,
      sharedToken: token,
      updatedAt: new Date(),
    });

    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId ? { ...r, sharingLocation: true, sharedToken: token } : r
      ),
    }));

    return `https://adriaapp.com/route/share/${token}`;
  },
}));
