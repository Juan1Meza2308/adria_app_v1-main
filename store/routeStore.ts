import { create } from 'zustand';
import {
  Route,
  RouteStatus,
  CercaliaRouteData,
  SignageStatus,
} from '../types/route';
import { TransportDocument } from '../types/document';
import { db } from '../lib/firebase';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import {
  calculateRoute,
  buildADRVehicleOptions,
} from '../services/cercaliaService';
import {
  dispatchDocumentToRoute,
  DispatchResult,
} from '../services/dispatchService';
import { useAuthStore } from './authStore';
import { useDocumentStore } from './documentStore';

interface RouteStore {
  routes: Route[];
  selectedRoute: Route | null;
  isLoading: boolean;
  filter: RouteStatus | 'all';
  calculatingRouteId: string | null;
  fetchRoutes: () => Promise<void>;
  getRouteById: (routeId: string) => Promise<Route | null>;
  selectRoute: (route: Route | null) => void;
  setFilter: (filter: RouteStatus | 'all') => void;
  getFilteredRoutes: () => Route[];
  getActiveRoute: () => Route | undefined;
  calculateCercaliaRoute: (routeId: string) => Promise<void>;
  updateRoutePosition: (routeId: string, lat: number, lng: number) => void;
  updateRouteStatus: (routeId: string, status: RouteStatus) => Promise<void>;
  updateSignageResult: (
    routeId: string,
    status: SignageStatus,
    score: number,
  ) => void;
  shareRoute: (routeId: string) => Promise<string>;
  dispatchDocument: (
    documentId: string,
    docOverride?: TransportDocument,
  ) => Promise<DispatchResult>;
  startRoute: (routeId: string) => Promise<void>;
  completeRoute: (routeId: string) => Promise<void>;
  cancelRoute: (routeId: string, reason?: string) => Promise<void>;
}

function firestoreToRoute(docId: string, data: Record<string, any>): Route {
  return {
    id: docId,
    routeNumber: data.routeNumber ?? undefined,
    documentId: data.documentId ?? undefined,
    documentNumber: data.documentNumber ?? undefined,
    driverId: data.driverId ?? '',
    driverName: data.driverName ?? undefined,
    vehicleId: data.vehicleId ?? undefined,
    vehiclePlate: data.vehiclePlate ?? undefined,
    companyId: data.companyId ?? undefined,
    status: data.status ?? 'planned',
    origin: {
      id: 'origin',
      name: data.originName ?? data.startLocation?.name ?? 'Origen',
      address: data.originAddress ?? data.startLocation?.address ?? '',
      coordinates: {
        lat: data.originLat ?? data.startLocation?.lat ?? null,
        lng: data.originLng ?? data.startLocation?.lng ?? null,
      },
    },
    destination: {
      id: 'destination',
      name: data.destinationName ?? data.endLocation?.name ?? 'Destino',
      address: data.destinationAddress ?? data.endLocation?.address ?? '',
      coordinates: {
        lat: data.destinationLat ?? data.endLocation?.lat ?? null,
        lng: data.destinationLng ?? data.endLocation?.lng ?? null,
      },
    },
    stops: Array.isArray(data.stops)
      ? data.stops.map((s: Record<string, any>) => ({
          id: s.id ?? '',
          name: s.name ?? '',
          address: s.address ?? '',
          coordinates: {
            lat: s.coordinates?.lat ?? 0,
            lng: s.coordinates?.lng ?? 0,
          },
          estimatedArrival: s.estimatedArrival ?? undefined,
          actualArrival: s.actualArrival ?? undefined,
        }))
      : undefined,
    distanceKm: data.distanceKm ?? data.plannedDistanceKm ?? 0,
    estimatedDurationMin:
      data.estimatedDurationMin ?? data.estimatedDurationMinutes ?? 0,
    plannedStart:
      data.plannedStart?.toDate?.()?.toISOString?.() ??
      (typeof data.plannedStart === 'string' ? data.plannedStart : undefined),
    actualStartTime:
      data.actualStartTime?.toDate?.()?.toISOString?.() ?? undefined,
    actualEndTime: data.actualEndTime?.toDate?.()?.toISOString?.() ?? undefined,
    signageStatus: data.signageStatus ?? 'not_validated',
    signageScore: data.signageScore ?? undefined,
    signageValidationId: data.signageValidationId ?? undefined,
    currentLat: data.currentLat ?? undefined,
    currentLng: data.currentLng ?? undefined,
    currentSpeed: data.currentSpeed ?? undefined,
    currentStepIndex: data.currentStepIndex ?? undefined,
    progressPercent: data.progressPercent ?? undefined,
    sharingLocation: data.sharingLocation ?? false,
    sharedToken: data.sharedToken ?? undefined,
    createdAt:
      data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
    updatedAt:
      data.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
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

  fetchRoutes: async () => {
    const { user, driver } = useAuthStore.getState();
    if (!user) return;
    set({ isLoading: true });
    try {
      // Dual-query: soporta el modelo canónico (driverId = drivers/{id}.id) y legacy (driverId = auth.uid)
      const queries: Promise<any>[] = [
        getDocs(
          query(
            collection(db, 'routes'),
            where('driverId', '==', user.id),
            limit(50),
          ),
        ),
      ];
      if (driver?.id && driver.id !== user.id) {
        queries.push(
          getDocs(
            query(
              collection(db, 'routes'),
              where('driverId', '==', driver.id),
              limit(50),
            ),
          ),
        );
      }
      const snaps = await Promise.all(queries);

      const dedup = new Map<string, Route>();
      for (const snap of snaps) {
        for (const d of snap.docs) {
          if (!dedup.has(d.id))
            dedup.set(d.id, firestoreToRoute(d.id, d.data()));
        }
      }
      const routes = Array.from(dedup.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
      set({ routes, isLoading: false });
    } catch (error) {
      console.error('[routeStore] fetchRoutes error:', error);
      set({ isLoading: false });
    }
  },

  getRouteById: async (routeId: string) => {
    // Primero busca en memoria
    const cached = get().routes.find((r) => r.id === routeId);
    if (cached) return cached;
    try {
      const snap = await getDoc(doc(db, 'routes', routeId));
      if (!snap.exists) return null;
      const route = firestoreToRoute(
        snap.id,
        snap.data() as Record<string, any>,
      );
      // Añadirla al store para futuras consultas
      set((state) => ({
        routes: state.routes.some((r) => r.id === route.id)
          ? state.routes
          : [route, ...state.routes],
      }));
      return route;
    } catch (e) {
      console.error('[routeStore] getRouteById error:', e);
      return null;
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
      // Paridad con la web: enviar dimensiones de camión + categoría de túnel ADR
      // derivada de las mercancías del documento. Best-effort: si no se puede leer
      // el documento, se envían igualmente las dimensiones del camión.
      let vehicleOptions = buildADRVehicleOptions([]);
      if (route.documentId) {
        try {
          const { getDocumentById } = useDocumentStore.getState();
          const docData = await getDocumentById(route.documentId);
          const classes = (docData?.dangerousGoods ?? [])
            .map((g) => g.classDivision)
            .filter((c): c is string => typeof c === 'string' && c.length > 0);
          vehicleOptions = buildADRVehicleOptions(classes);
        } catch (docErr) {
          console.warn(
            '[routeStore] no se pudo leer el documento para tunnelCategory:',
            docErr,
          );
        }
      }

      const result = await calculateRoute(
        route.origin.coordinates,
        route.destination.coordinates,
        route.stops?.map((s) => s.coordinates),
        vehicleOptions,
      );

      const cercaliaData: CercaliaRouteData = {
        geometry: result.geometry,
        instructions: result.instructions,
        bounds: result.bounds,
      };

      const updatedRoute: Route = {
        ...route,
        distanceKm:
          result.distanceKm > 0 ? result.distanceKm : route.distanceKm,
        estimatedDurationMin:
          result.durationMin > 0
            ? result.durationMin
            : route.estimatedDurationMin,
        cercaliaData,
      };

      set((state) => ({
        routes: state.routes.map((r) => (r.id === routeId ? updatedRoute : r)),
        selectedRoute:
          state.selectedRoute?.id === routeId
            ? updatedRoute
            : state.selectedRoute,
        calculatingRouteId: null,
      }));
    } catch (err: any) {
      set({ calculatingRouteId: null });
      const detail = err?.message ?? 'Error desconocido';
      console.error('[routeStore] calculateCercaliaRoute:', detail, err);
      throw new Error(`No se pudo calcular la ruta con Cercalia: ${detail}`);
    }
  },

  updateRoutePosition: (routeId: string, lat: number, lng: number) => {
    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId ? { ...r, currentLat: lat, currentLng: lng } : r,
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
    if (status === 'completed') {
      updates.actualEndTime = now;
      updates.sharingLocation = false;
      updates.progressPercent = 100;
    }

    try {
      await updateDoc(doc(db, 'routes', routeId), updates);
    } catch (error) {
      console.error('[routeStore] updateRouteStatus error:', error);
      throw error;
    }

    // Si la ruta se completa, propagar estado al documento de transporte asociado.
    // Dispatched -> completed es la transición de negocio esperada.
    if (status === 'completed') {
      const route = get().routes.find((r) => r.id === routeId);
      if (route?.documentId) {
        try {
          await updateDoc(doc(db, 'transportDocuments', route.documentId), {
            status: 'completed',
            completedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (e) {
          console.warn('[routeStore] no pudo propagar estado al documento:', e);
        }
      }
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
              sharingLocation:
                status === 'completed' ? false : r.sharingLocation,
              progressPercent: status === 'completed' ? 100 : r.progressPercent,
              updatedAt: now.toISOString(),
            }
          : r,
      ),
      selectedRoute:
        state.selectedRoute?.id === routeId
          ? { ...state.selectedRoute, status }
          : state.selectedRoute,
    }));
  },

  updateSignageResult: (
    routeId: string,
    status: SignageStatus,
    score: number,
  ) => {
    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId
          ? { ...r, signageStatus: status, signageScore: score }
          : r,
      ),
    }));
  },

  dispatchDocument: async (
    documentId: string,
    docOverride?: TransportDocument,
  ) => {
    const { user } = useAuthStore.getState();
    if (!user) throw new Error('No autenticado');

    // Usar el doc del store si se pasa (evita re-leer Firestore con datos cacheados)
    let docData = docOverride ?? null;
    if (!docData) {
      const { getDocumentById } = useDocumentStore.getState();
      docData = await getDocumentById(documentId);
    }
    if (!docData) throw new Error('Documento no encontrado');

    const result = await dispatchDocumentToRoute(docData);

    // Forzar que la ruta recién creada esté en memoria (evita "Ruta no encontrada" tras navegar).
    await get().getRouteById(result.routeId);
    // Refrescar el listado completo en segundo plano (dual-query por uid + driverId canónico).
    get().fetchRoutes();
    return result;
  },

  // startRoute / completeRoute delegan en `updateRouteStatus` (source of truth)
  // y además sincronizan el estado del documento asociado cuando aplica.
  startRoute: async (routeId: string) => {
    const route = get().routes.find((r) => r.id === routeId);
    if (!route) throw new Error('Ruta no encontrada');
    if (route.status !== 'planned')
      throw new Error('La ruta no está en estado planificada.');
    await get().updateRouteStatus(routeId, 'active');
  },

  completeRoute: async (routeId: string) => {
    const route = get().routes.find((r) => r.id === routeId);
    if (!route) throw new Error('Ruta no encontrada');
    if (route.status !== 'active')
      throw new Error('Solo se pueden completar rutas activas.');
    // `updateRouteStatus('completed')` ya cierra sharingLocation, sube progressPercent
    // a 100 y propaga status=completed al documento asociado.
    await get().updateRouteStatus(routeId, 'completed');
  },

  cancelRoute: async (routeId: string, reason?: string) => {
    const ref = doc(db, 'routes', routeId);
    await updateDoc(ref, {
      status: 'cancelled',
      sharingLocation: false,
      notes: reason ?? null,
      updatedAt: serverTimestamp(),
    });

    set((state) => ({
      routes: state.routes.map((r) =>
        r.id === routeId
          ? { ...r, status: 'cancelled', sharingLocation: false, notes: reason }
          : r,
      ),
    }));
  },

  shareRoute: async (routeId: string) => {
    const { user } = useAuthStore.getState();
    if (!user) throw new Error('No autenticado');

    const token = `${routeId.substring(0, 6)}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const sharedRef = doc(collection(db, 'sharedRoutes'));
    await setDoc(sharedRef, {
      routeId,
      driverId: user.id,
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
        r.id === routeId
          ? { ...r, sharingLocation: true, sharedToken: token }
          : r,
      ),
    }));

    return `https://adriaapp.com/route/share/${token}`;
  },
}));
