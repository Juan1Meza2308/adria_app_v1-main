import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import {
  LOCATION_TASK_NAME,
  setActiveTrackingContext,
  clearActiveTrackingContext,
} from './locationTask';

export async function requestForegroundPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
}

export async function requestBackgroundPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { status } = await Location.requestBackgroundPermissionsAsync();
  return status === 'granted';
}

export async function requestAllLocationPermissions(): Promise<{
  foreground: boolean;
  background: boolean;
}> {
  const foreground = await requestForegroundPermission();
  if (!foreground) return { foreground: false, background: false };
  const background = await requestBackgroundPermission();
  return { foreground, background };
}

export async function startBackgroundTracking(
  routeId: string,
  driverId: string,
  onLocationUpdate: (lat: number, lng: number, speed: number | null) => void
): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const { foreground, background } = await requestAllLocationPermissions();
  if (!foreground) return false;

  setActiveTrackingContext(routeId, driverId, onLocationUpdate);

  const isRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => false);
  if (isRunning) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => {});
  }

  // Heartbeat cada 5 minutos: la app se complementa con Waze/Google Maps para
  // la navegación fina, así que aquí solo necesitamos reportar posición periódica
  // al backend para dashboard/despachador, no refresco fluido de mapa.
  // Accuracy.Balanced en vez de High → menos consumo de batería (usa red/Wi-Fi además de GPS).
  await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 5 * 60 * 1000, // 5 min
    distanceInterval: 0,          // sin mínimo de distancia: queremos ping temporal
    foregroundService: {
      notificationTitle: 'Rastreo de ruta activo',
      notificationBody: 'Tu posición se registra cada 5 minutos.',
      notificationColor: '#E85C2A',
    },
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
  });

  return true;
}

export async function stopBackgroundTracking(): Promise<void> {
  if (Platform.OS === 'web') return;

  clearActiveTrackingContext();

  const isRunning = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => false);
  if (isRunning) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => {});
  }
}

export async function isTrackingActive(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => false);
}

// --- Foreground live watch ---
// Updates frecuentes (5s) mientras la pantalla de navegación esté abierta.
// Solo actualiza memoria (callback); los writes a Firestore los hace el background task.
let foregroundSub: Location.LocationSubscription | null = null;

export async function startForegroundWatch(
  onLocationUpdate: (lat: number, lng: number) => void
): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  // Necesitamos al menos permiso de foreground
  const { status } = await Location.getForegroundPermissionsAsync();
  if (status !== 'granted') {
    const granted = await requestForegroundPermission();
    if (!granted) return false;
  }

  // Si ya había uno, lo cerramos para evitar duplicados
  await stopForegroundWatch();

  foregroundSub = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 5000, // 5 s
      distanceInterval: 5, // 5 m
    },
    (loc) => {
      onLocationUpdate(loc.coords.latitude, loc.coords.longitude);
    }
  );

  return true;
}

export async function stopForegroundWatch(): Promise<void> {
  if (foregroundSub) {
    foregroundSub.remove();
    foregroundSub = null;
  }
}

export async function getCurrentPosition(): Promise<{
  lat: number;
  lng: number;
  speed: number | null;
} | null> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') {
      const granted = await requestForegroundPermission();
      if (!granted) return null;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      lat: location.coords.latitude,
      lng: location.coords.longitude,
      speed: location.coords.speed ?? null,
    };
  } catch {
    return null;
  }
}
