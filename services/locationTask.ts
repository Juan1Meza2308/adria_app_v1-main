import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import { db } from '../lib/firebase';
import firestore from '@react-native-firebase/firestore';

export const LOCATION_TASK_NAME = 'background-location-task';

let activeRouteId: string | null = null;
let activeDriverId: string | null = null;
let locationCallback:
  | ((lat: number, lng: number, speed: number | null) => void)
  | null = null;

// Heartbeat: escribir a Firestore una vez cada 5 minutos mientras la ruta esté activa,
// aunque el conductor esté parado (sin mínimo de distancia). La navegación fina la hace
// Waze/Google Maps; Firestore solo recibe "pings" periódicos para dashboard/despachador.
const WRITE_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos

let lastWriteTime = 0;
let lastWriteLat: number | null = null;
let lastWriteLng: number | null = null;

function shouldWrite(_lat: number, _lng: number): boolean {
  const now = Date.now();
  if (now - lastWriteTime < WRITE_INTERVAL_MS) return false;
  return true;
}

export function setActiveTrackingContext(
  routeId: string,
  driverId: string,
  callback: (lat: number, lng: number, speed: number | null) => void
) {
  activeRouteId = routeId;
  activeDriverId = driverId;
  locationCallback = callback;
}

export function clearActiveTrackingContext() {
  activeRouteId = null;
  activeDriverId = null;
  locationCallback = null;
  lastWriteTime = 0;
  lastWriteLat = null;
  lastWriteLng = null;
}

TaskManager.defineTask(
  LOCATION_TASK_NAME,
  async ({
    data,
    error,
  }: TaskManager.TaskManagerTaskBody<{ locations: Location.LocationObject[] }>) => {
    if (error) {
      console.error('[LocationTask] error:', error.message);
      return;
    }

    const { locations } = data;
    if (!locations?.length) return;

    const latest = locations[locations.length - 1];
    const { latitude, longitude, accuracy, speed, heading } = latest.coords;

    locationCallback?.(latitude, longitude, speed ?? null);

    if (activeRouteId && activeDriverId && shouldWrite(latitude, longitude)) {
      try {
        // Write tracking point to subcollection
        await db
          .collection('routes')
          .doc(activeRouteId)
          .collection('trackingPoints')
          .add({
            latitude,
            longitude,
            accuracy: accuracy ?? null,
            speed: speed ?? null,
            heading: heading ?? null,
            timestamp: firestore.FieldValue.serverTimestamp(),
          });

        // Update route's current position
        await db.collection('routes').doc(activeRouteId).update({
          currentLat: latitude,
          currentLng: longitude,
          updatedAt: firestore.FieldValue.serverTimestamp(),
        });

        lastWriteTime = Date.now();
        lastWriteLat = latitude;
        lastWriteLng = longitude;
      } catch {
        // Silently fail — Firestore offline queue handles this
      }
    }
  }
);
