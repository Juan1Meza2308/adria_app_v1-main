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

// Throttle: minimum 15 seconds between Firestore writes, minimum 50 meters movement
let lastWriteTime = 0;
let lastWriteLat: number | null = null;
let lastWriteLng: number | null = null;

function shouldWrite(lat: number, lng: number): boolean {
  const now = Date.now();
  if (now - lastWriteTime < 15_000) return false;
  if (lastWriteLat !== null && lastWriteLng !== null) {
    const dLat = lat - lastWriteLat;
    const dLng = lng - lastWriteLng;
    // Approximate meters: 1 degree ≈ 111km
    const distM = Math.sqrt(dLat * dLat + dLng * dLng) * 111_000;
    if (distM < 50) return false;
  }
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
