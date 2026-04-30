export type RouteStatus = 'planned' | 'active' | 'completed' | 'cancelled';
export type SignageStatus = 'not_validated' | 'pending' | 'compliant' | 'warning' | 'non_compliant';

export interface GeoPoint {
  lat: number | null;
  lng: number | null;
}

export interface RouteStop {
  id: string;
  name: string;
  address: string;
  coordinates: GeoPoint;
  estimatedArrival?: string;
  actualArrival?: string;
}

export interface RouteStep {
  text: string;
  distanceM: number;
  durationS: number;
}

export interface RouteBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface CercaliaRouteData {
  geometry: GeoPoint[];
  instructions: RouteStep[];
  bounds: RouteBounds | null;
}

export interface Route {
  id: string;
  routeNumber?: string;
  documentId?: string;
  documentNumber?: string;
  driverId: string;
  driverName?: string;
  vehicleId?: string;
  vehiclePlate?: string;
  companyId?: string;
  status: RouteStatus;
  origin: RouteStop;
  destination: RouteStop;
  stops?: RouteStop[];
  distanceKm: number;
  estimatedDurationMin: number;
  plannedStart?: string;
  actualStartTime?: string;
  actualEndTime?: string;
  signageStatus: SignageStatus;
  signageScore?: number;
  signageValidationId?: string;
  currentLat?: number;
  currentLng?: number;
  currentSpeed?: number;
  currentStepIndex?: number;
  progressPercent?: number;
  sharingLocation: boolean;
  sharedToken?: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
  cercaliaData?: CercaliaRouteData;
}
