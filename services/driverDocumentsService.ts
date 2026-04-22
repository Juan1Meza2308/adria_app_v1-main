/**
 * driverDocumentsService — gestión de documentos del conductor (carnet, ADR, CAP, etc.)
 *
 * Firestore: colección `driverDocuments`.
 * Storage: `drivers/{driverId}/documents/{timestamp}_{filename}`.
 *
 * Equivalente a Adria Web (`services/driverDocumentsService.ts`).
 */
import { db } from '../lib/firebase';
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import storage from '@react-native-firebase/storage';

export type DriverDocumentType =
  | 'carnet_conducir'
  | 'dni_nie'
  | 'certificado_adr'
  | 'cap'
  | 'tarjeta_tacografo'
  | 'informe_anual'
  | 'seguro_rc'
  | 'otro';

export type DriverDocumentStatus = 'pending' | 'verified' | 'expired' | 'rejected';

export interface DriverDocument {
  id: string;
  driverId: string;
  type: DriverDocumentType;
  name: string;
  fileUrl: string;
  fileName: string;
  fileSize?: number;
  fileType?: string;
  status: DriverDocumentStatus;
  issueDate?: string;
  expiryDate?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export const DOCUMENT_TYPE_LABELS: Record<DriverDocumentType, string> = {
  carnet_conducir: 'Carnet de Conducir',
  dni_nie: 'DNI / NIE',
  certificado_adr: 'Certificado ADR',
  cap: 'CAP',
  tarjeta_tacografo: 'Tarjeta de Tacógrafo',
  informe_anual: 'Informe Anual',
  seguro_rc: 'Seguro R.C.',
  otro: 'Otro',
};

function fromFirestore(id: string, d: Record<string, any>): DriverDocument {
  const toIso = (t: any): string | undefined =>
    t?.toDate?.()?.toISOString?.() ?? (typeof t === 'string' ? t : undefined);

  return {
    id,
    driverId: d.driverId ?? '',
    type: (d.type ?? 'otro') as DriverDocumentType,
    name: d.name ?? '',
    fileUrl: d.fileUrl ?? '',
    fileName: d.fileName ?? '',
    fileSize: d.fileSize ?? undefined,
    fileType: d.fileType ?? undefined,
    status: (d.status ?? 'pending') as DriverDocumentStatus,
    issueDate: toIso(d.issueDate),
    expiryDate: toIso(d.expiryDate),
    verifiedAt: toIso(d.verifiedAt),
    verifiedBy: d.verifiedBy ?? undefined,
    rejectionReason: d.rejectionReason ?? undefined,
    createdAt: toIso(d.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(d.updatedAt) ?? new Date().toISOString(),
  };
}

/**
 * Devuelve días hasta vencer. Negativo = expirado.
 */
export function computeExpiryState(expiryDate?: string): {
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysUntilExpiry: number | null;
} {
  if (!expiryDate) return { isExpired: false, isExpiringSoon: false, daysUntilExpiry: null };
  const exp = new Date(expiryDate);
  if (isNaN(exp.getTime())) return { isExpired: false, isExpiringSoon: false, daysUntilExpiry: null };
  const days = Math.floor((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return {
    isExpired: days < 0,
    isExpiringSoon: days >= 0 && days <= 30,
    daysUntilExpiry: days,
  };
}

export async function listDriverDocuments(driverId: string): Promise<DriverDocument[]> {
  const snap = await getDocs(
    query(collection(db, 'driverDocuments'), where('driverId', '==', driverId), orderBy('createdAt', 'desc')),
  );
  return snap.docs.map((d: any) => fromFirestore(d.id, d.data()));
}

/**
 * Sube el archivo a Storage y crea el doc en Firestore.
 * `localUri` debe ser una URI local (file://) devuelta por DocumentPicker/ImagePicker.
 */
export async function uploadDriverDocument(params: {
  driverId: string;
  /**
   * auth.uid del usuario actual. Se usa para el path en Storage de forma que las
   * reglas puedan validar sin lookups a Firestore (que pueden colgar la subida).
   * El campo `driverId` en Firestore sigue siendo la id canónica del driver.
   */
  authUid: string;
  type: DriverDocumentType;
  name: string;
  localUri: string;
  fileName: string;
  fileSize?: number;
  fileType?: string;
  issueDate?: string;
  expiryDate?: string;
}): Promise<DriverDocument> {
  const ts = Date.now();
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `drivers/${params.authUid}/documents/${ts}_${safeName}`;
  const ref = storage().ref(storagePath);
  await ref.putFile(params.localUri);
  const fileUrl = await ref.getDownloadURL();

  const newRef = doc(collection(db, 'driverDocuments'));
  const payload: Record<string, any> = {
    driverId: params.driverId,
    type: params.type,
    name: params.name,
    fileUrl,
    fileName: params.fileName,
    fileSize: params.fileSize ?? null,
    fileType: params.fileType ?? null,
    status: 'pending',
    issueDate: params.issueDate ?? null,
    expiryDate: params.expiryDate ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  await setDoc(newRef, payload);

  return {
    id: newRef.id,
    driverId: params.driverId,
    type: params.type,
    name: params.name,
    fileUrl,
    fileName: params.fileName,
    fileSize: params.fileSize,
    fileType: params.fileType,
    status: 'pending',
    issueDate: params.issueDate,
    expiryDate: params.expiryDate,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function updateDriverDocument(
  documentId: string,
  updates: Partial<Pick<DriverDocument, 'name' | 'issueDate' | 'expiryDate' | 'type'>>,
): Promise<void> {
  await updateDoc(doc(db, 'driverDocuments', documentId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteDriverDocument(document: DriverDocument): Promise<void> {
  // Intentar borrar el archivo (no bloqueante si falla — podría no existir).
  try {
    const path = document.fileUrl.split('/o/')[1]?.split('?')[0];
    if (path) {
      const decoded = decodeURIComponent(path);
      await storage().ref(decoded).delete();
    }
  } catch (e) {
    console.warn('[driverDocumentsService] storage delete falló (no bloqueante):', e);
  }
  await deleteDoc(doc(db, 'driverDocuments', document.id));
}
