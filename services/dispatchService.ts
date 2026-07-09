/**
 * dispatchService — orquesta el paso de Documento firmado → Ruta planificada.
 *
 * Equivalente a `dispatchDocumentToRoute` de Adria Web (routeService.ts:451-529).
 * Reglas alineadas con la web:
 *  1. El documento debe estar `status == "signed"`.
 *  2. Debe tener driver asignado.
 *  3. Debe tener expedidor y destinatario con dirección.
 *  4. Debe tener coordenadas válidas de ambos extremos.
 *  5. Crea la ruta con `status == "planned"`.
 *  6. Actualiza el documento a `status == "dispatched"`.
 */
import { db } from '../lib/firebase';
import {
  doc,
  collection,
  serverTimestamp,
  writeBatch,
} from '@react-native-firebase/firestore';
import { hasValidRouteCoordinates } from '../utils/coordinateUtils';
import { TransportDocument } from '../types/document';

export interface DispatchResult {
  routeId: string;
  routeNumber: string;
}

function generateRouteNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `R-${y}${m}${d}-${rand}`;
}

export async function dispatchDocumentToRoute(doc_: TransportDocument): Promise<DispatchResult> {
  // 1. Estado del documento — acepta status 'signed' o presencia de signatureHash
  const isSigned = doc_.status === 'signed' || !!doc_.signatureHash;
  if (!isSigned) {
    throw new Error('El documento debe estar firmado antes de despacharlo.');
  }

  // 2. Conductor asignado
  if (!doc_.driverId) {
    throw new Error('El documento no tiene un conductor asignado.');
  }

  // 3. Direcciones completas
  if (!doc_.expeditor?.address || !doc_.recipient?.address) {
    throw new Error('Faltan direcciones de expedidor o destinatario.');
  }

  // 4. Coordenadas válidas
  const coordsOk = hasValidRouteCoordinates(
    doc_.originLat ?? doc_.expeditor.lat,
    doc_.originLng ?? doc_.expeditor.lng,
    doc_.destinationLat ?? doc_.recipient.lat,
    doc_.destinationLng ?? doc_.recipient.lng,
  );
  if (!coordsOk) {
    throw new Error(
      'El documento no tiene coordenadas válidas de ruta. Edítalo para añadir origen y destino con ubicación.',
    );
  }

  // 5. Crear ruta
  const newRouteRef = doc(collection(db, 'routes'));
  const routeNumber = generateRouteNumber();

  const routePayload: Record<string, any> = {
    routeNumber,
    documentId: doc_.id,
    documentNumber: doc_.documentNumber,
    driverId: doc_.driverId,
    driverName: doc_.driverName ?? null,
    vehicleId: doc_.vehicleId ?? null,
    vehiclePlate: doc_.vehiclePlate ?? null,
    companyId: doc_.companyId ?? null,
    status: 'planned',
    originName: doc_.expeditor.name,
    originAddress: doc_.expeditor.address,
    originLat: doc_.originLat ?? doc_.expeditor.lat ?? null,
    originLng: doc_.originLng ?? doc_.expeditor.lng ?? null,
    destinationName: doc_.recipient.name,
    destinationAddress: doc_.recipient.address,
    destinationLat: doc_.destinationLat ?? doc_.recipient.lat ?? null,
    destinationLng: doc_.destinationLng ?? doc_.recipient.lng ?? null,
    distanceKm: 0,
    estimatedDurationMin: 0,
    plannedStart: doc_.transportDate,
    signageStatus: 'not_validated',
    sharingLocation: false,
    createdBy: doc_.driverId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Crear la ruta y marcar el documento como despachado en un solo batch
  // atómico: o pasan las dos escrituras, o ninguna. Antes eran dos llamadas
  // sueltas — si la segunda fallaba (red caída), el documento seguía en
  // 'signed' y el botón "Despachar" reaparecía, permitiendo crear una
  // SEGUNDA ruta duplicada para el mismo documento en el reintento.
  const batch = writeBatch(db);
  batch.set(newRouteRef, routePayload);
  batch.update(doc(db, 'transportDocuments', doc_.id), {
    status: 'dispatched',
    dispatchedAt: serverTimestamp(),
    routeId: newRouteRef.id,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  return { routeId: newRouteRef.id, routeNumber };
}
