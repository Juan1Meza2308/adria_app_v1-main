import { create } from 'zustand';
import { Route, RouteStatus, CercaliaRouteData, SignageStatus } from '../types/route';
import { mockRoutes } from '../data/mockData';
import { calculateRoute } from '../services/cercaliaService';

interface RouteStore {
  routes: Route[];
  selectedRoute: Route | null;
  isLoading: boolean;
  filter: RouteStatus | 'all';
  calculatingRouteId: string | null;
  fetchRoutes: () => Promise<void>;
  selectRoute: (route: Route | null) => void;
  setFilter: (filter: RouteStatus | 'all') => void;
  getFilteredRoutes: () => Route[];
  getActiveRoute: () => Route | undefined;
  calculateCercaliaRoute: (routeId: string) => Promise<void>;
  updateRoutePosition: (routeId: string, lat: number, lng: number) => void;
  updateSignageResult: (routeId: string, status: SignageStatus, score: number) => void;
}

export const useRouteStore = create<RouteStore>((set, get) => ({
  routes: [],
  selectedRoute: null,
  isLoading: false,
  filter: 'all',
  calculatingRouteId: null,

  fetchRoutes: async () => {
    set({ isLoading: true });
    await new Promise((resolve) => setTimeout(resolve, 600));
    set({ routes: mockRoutes, isLoading: false });
  },

  selectRoute: (route) => set({ selectedRoute: route }),

  setFilter: (filter) => set({ filter }),

  getFilteredRoutes: () => {
    const { routes, filter } = get();
    if (filter === 'all') return routes;
    return routes.filter((r) => r.status === filter);
  },

  getActiveRoute: () => {
    return get().routes.find((r) => r.status === 'active');
  },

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

  updateSignageResult: (routeId: string, status: SignageStatus, score: number) => {
    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId ? { ...r, signageStatus: status, signageScore: score } : r
      ),
    }));
  },
}));
