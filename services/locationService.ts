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

  await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
    accuracy: Location.Accuracy.High,
    timeInterval: 10000,
    distanceInterval: 30,
    foregroundService: {
      notificationTitle: 'Rastreo de ruta activo',
      notificationBody: 'Tu posición se está registrando.',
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
