import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

export const LOCATION_TASK_NAME = 'background-location-task';

let activeRouteId: string | null = null;
let activeDriverId: string | null = null;
let locationCallback: ((lat: number, lng: number) => void) | null = null;

export function setActiveTrackingContext(
  routeId: string,
  driverId: string,
  callback: (lat: number, lng: number) => void
) {
  activeRouteId = routeId;
  activeDriverId = driverId;
  locationCallback = callback;
}

export function clearActiveTrackingContext() {
  activeRouteId = null;
  activeDriverId = null;
  locationCallback = null;
}

TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }: TaskManager.TaskManagerTaskBody<{ locations: Location.LocationObject[] }>) => {
  if (error) {
    console.error('[LocationTask] error:', error.message);
    return;
  }

  const { locations } = data;
  if (!locations?.length) return;

  const latest = locations[locations.length - 1];
  const { latitude, longitude, accuracy, speed, heading } = latest.coords;

  locationCallback?.(latitude, longitude);

  if (activeRouteId && activeDriverId) {
    try {
      await supabase.from('route_locations').insert({
        route_id: activeRouteId,
        driver_id: activeDriverId,
        lat: latitude,
        lng: longitude,
        accuracy: accuracy ?? null,
        speed: speed ?? null,
        heading: heading ?? null,
      });
    } catch {
      // Silently fail - offline or no auth
    }
  }
});
