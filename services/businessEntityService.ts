/**
 * BusinessEntities móvil — autocompleta expedidor/destinatario frecuentes
 * y registra nuevas al crear documento.
 *
 * Portado (simplificado) de `Adria Web/.../services/businessEntityService.ts`.
 * Misma colección `businessEntities`, mismo schema canónico:
 *   { taxId, name, address, city, postalCode, country, phone, contactPerson,
 *     type, defaultLatitude, defaultLongitude, totalShipmentsAsShipper,
 *     totalShipmentsAsConsignee, lastShipmentDate, createdBy, createdAt, updatedAt }
 */
import { db } from '../lib/firebase';
import {
  collection, query, where, orderBy, limit as fsLimit,
  getDocs, doc, serverTimestamp, runTransaction,
} from '@react-native-firebase/firestore';

const COLLECTION = 'businessEntities';

export type BusinessEntityType = 'shipper' | 'consignee' | 'both';

export interface BusinessEntityRecord {
  id: string;
  taxId?: string;
  name: string;
  address: string;
  city?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
  contactPerson?: string;
  type: BusinessEntityType;
  defaultLatitude?: number;
  defaultLongitude?: number;
  totalShipmentsAsShipper: number;
  totalShipmentsAsConsignee: number;
  lastShipmentDate?: string;
  createdBy: string;
  updatedAt: string;
}

function snapToEntity(id: string, d: any): BusinessEntityRecord {
  return {
    id,
    taxId: d.taxId ?? undefined,
    name: d.name ?? '',
    address: d.address ?? '',
    city: d.city ?? '',
    postalCode: d.postalCode ?? '',
    country: d.country ?? 'España',
    phone: d.phone ?? undefined,
    contactPerson: d.contactPerson ?? undefined,
    type: (d.type ?? 'both') as BusinessEntityType,
    defaultLatitude: d.defaultLatitude ?? undefined,
    defaultLongitude: d.defaultLongitude ?? undefined,
    totalShipmentsAsShipper: d.totalShipmentsAsShipper ?? 0,
    totalShipmentsAsConsignee: d.totalShipmentsAsConsignee ?? 0,
    lastShipmentDate: d.lastShipmentDate ?? undefined,
    createdBy: d.createdBy ?? '',
    updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
  };
}

export const businessEntityService = {
  /**
   * Lista las entities creadas por el usuario, ordenadas por `lastShipmentDate` desc.
   * Opcionalmente filtra por `type` (shipper/consignee/both).
   */
  async listRecent(userId: string, type?: BusinessEntityType, max: number = 20): Promise<BusinessEntityRecord[]> {
    try {
      const baseCol = collection(db, COLLECTION);
      // Sin índice compuesto por default: filtramos y ordenamos en cliente.
      const q = query(baseCol, where('createdBy', '==', userId), fsLimit(100));
      const snap = await getDocs(q);
      let rows: BusinessEntityRecord[] = snap.docs.map((d: any) => snapToEntity(d.id, d.data()));
      if (type) rows = rows.filter((r: BusinessEntityRecord) => r.type === type || r.type === 'both');
      rows.sort((a: BusinessEntityRecord, b: BusinessEntityRecord) => (b.lastShipmentDate ?? '').localeCompare(a.lastShipmentDate ?? ''));
      return rows.slice(0, max);
    } catch (e) {
      console.error('[businessEntityService] listRecent error:', e);
      return [];
    }
  },

  /**
   * Busca por taxId (CIF/NIF) — global, no filtrado por usuario (web también lo hace así).
   * Si existe, devuelve la primera.
   */
  async findByTaxId(taxId: string): Promise<BusinessEntityRecord | null> {
    const clean = taxId.replace(/[\s-]/g, '').toUpperCase();
    if (!clean) return null;
    try {
      const q = query(collection(db, COLLECTION), where('taxId', '==', clean), fsLimit(1));
      const snap = await getDocs(q);
      if (snap.empty) return null;
      const d: any = snap.docs[0];
      return snapToEntity(d.id, d.data());
    } catch (e) {
      console.error('[businessEntityService] findByTaxId error:', e);
      return null;
    }
  },

  /**
   * Upsert por taxId — si existe incrementa contadores y actualiza coords/last;
   * si no existe crea nueva con contador=1 en el rol correspondiente.
   * Pensado para llamarse una vez por shipper y otra por consignee al crear documento.
   *
   * El find-then-write anterior (query fuera de transacción + setDoc con ID
   * aleatorio) era una carrera TOCTOU: dos llamadas casi simultáneas para el
   * mismo taxId (shipper+consignee en Promise.all, o dos documentos creados
   * a la vez) podían ver ambas "no existe" y crear DOS businessEntities para
   * el mismo NIF/CIF. Ahora usamos un ID determinista (el propio taxId
   * normalizado) + runTransaction: dos transacciones concurrentes sobre el
   * MISMO doc ref quedan serializadas por Firestore, así que la segunda
   * siempre ve la entidad recién creada por la primera y actualiza en vez de
   * duplicar. Entidades legacy con ID aleatorio (creadas antes de este fix)
   * se siguen localizando y actualizando por su ID existente.
   */
  async upsertFromDocument(params: {
    userId: string;
    role: 'shipper' | 'consignee';
    taxId?: string;
    name: string;
    address: string;
    city?: string;
    postalCode?: string;
    country?: string;
    contactPerson?: string;
    phone?: string;
    lat?: number;
    lng?: number;
    shipmentDate: string;
  }): Promise<void> {
    if (!params.name || !params.address) return;

    try {
      const cleanTaxId = params.taxId ? params.taxId.replace(/[\s-]/g, '').toUpperCase() : null;

      // Legacy: entidad ya existente con ID aleatorio para este taxId (datos
      // creados antes de este fix). Si existe, seguimos usando su ID.
      const legacy = cleanTaxId ? await this.findByTaxId(cleanTaxId) : null;
      const ref = legacy
        ? doc(db, COLLECTION, legacy.id)
        : cleanTaxId
          ? doc(db, COLLECTION, cleanTaxId) // ID determinista: cierra la carrera para taxIds nuevos
          : doc(collection(db, COLLECTION)); // sin taxId no hay forma de deduplicar

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);

        if (snap.exists()) {
          const existing = snapToEntity(snap.id, snap.data());
          const update: Record<string, any> = {
            lastShipmentDate: params.shipmentDate,
            updatedAt: serverTimestamp(),
          };
          if (params.role === 'shipper') update.totalShipmentsAsShipper = (existing.totalShipmentsAsShipper ?? 0) + 1;
          else update.totalShipmentsAsConsignee = (existing.totalShipmentsAsConsignee ?? 0) + 1;

          // Si no tenía coords y ahora sí, actualizar.
          if (params.lat && params.lng && !existing.defaultLatitude) {
            update.defaultLatitude = params.lat;
            update.defaultLongitude = params.lng;
          }

          // Si el rol cambia (era solo shipper y ahora también consignee), marcar 'both'.
          const newType: BusinessEntityType =
            existing.type === 'both' ? 'both'
              : existing.type !== params.role ? 'both'
                : existing.type;
          if (newType !== existing.type) update.type = newType;

          tx.update(ref, update);
          return;
        }

        // Crear nueva.
        tx.set(ref, {
          taxId: cleanTaxId,
          name: params.name,
          address: params.address,
          city: params.city ?? '',
          postalCode: params.postalCode ?? '',
          country: params.country ?? 'España',
          phone: params.phone ?? null,
          contactPerson: params.contactPerson ?? null,
          type: params.role,
          defaultLatitude: params.lat ?? null,
          defaultLongitude: params.lng ?? null,
          totalShipmentsAsShipper: params.role === 'shipper' ? 1 : 0,
          totalShipmentsAsConsignee: params.role === 'consignee' ? 1 : 0,
          lastShipmentDate: params.shipmentDate,
          createdBy: params.userId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    } catch (e) {
      // No bloqueamos la creación del documento por un fallo de upsert.
      console.error('[businessEntityService] upsertFromDocument error:', e);
    }
  },
};

export default businessEntityService;
