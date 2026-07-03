import { create } from 'zustand';
import { TransportDocument, DocumentStatus, DangerousGood, TransportMode } from '../types/document';
import { db, firebaseStorage } from '../lib/firebase';
import { collection, query, where, orderBy, limit, getDocs, getDoc, doc, setDoc, updateDoc, serverTimestamp, writeBatch } from '@react-native-firebase/firestore';
import { useAuthStore } from './authStore';
import { businessEntityService } from '../services/businessEntityService';

export interface CreateDocumentOptions {
  /** Legacy: una sola imagen. */
  imageBase64?: string;
  /** Canónico: lista de páginas capturadas (hoja 1, hoja 2, …). */
  imageBase64List?: string[];
  aiExtractionConfidence?: number;
}

interface DocumentStore {
  documents: TransportDocument[];
  selectedDocument: TransportDocument | null;
  isLoading: boolean;
  filter: DocumentStatus | 'all';
  fetchDocuments: () => Promise<void>;
  selectDocument: (doc: TransportDocument | null) => void;
  setFilter: (filter: DocumentStatus | 'all') => void;
  getFilteredDocuments: () => TransportDocument[];
  createDocument: (data: Partial<TransportDocument>, goods: Omit<DangerousGood, 'id'>[], options?: CreateDocumentOptions) => Promise<string>;
  updateDocument: (docId: string, data: Partial<TransportDocument>, goods?: Omit<DangerousGood, 'id'>[]) => Promise<void>;
  getDocumentById: (docId: string) => Promise<TransportDocument | null>;
  signDocument: (docId: string, signatureHash: string, extra?: { signatureImageUrl?: string; qrCodeData?: string }) => Promise<void>;
}

async function fetchDangerousGoods(docId: string): Promise<DangerousGood[]> {
  const subColRef = collection(db, 'transportDocuments', docId, 'dangerousGoods');
  const snap = await getDocs(subColRef);

  return snap.docs.map((d: any) => {
    const data = d.data();
    return {
      id: d.id,
      unNumber: data.unNumber ?? '',
      name: data.properShippingName ?? data.name ?? '',
      classDivision: data.classDivision ?? data.class ?? '',
      packingGroup: data.packingGroup ?? undefined,
      quantity: Number(data.quantity ?? 0),
      unit: data.unit ?? 'kg',
      numberOfPackages: data.numberOfPackages ?? undefined,
      packagingType: data.packagingType ?? undefined,
      netWeight: data.netWeight ?? undefined,
      grossWeight: data.grossWeight ?? undefined,
      weight: data.netWeight ?? data.weight ?? undefined,
      flashPoint: data.flashPoint ?? undefined,
      segregationGroup: data.segregationGroup ?? undefined,
      emsCode: data.emsCode ?? undefined,
      validationStatus: data.validationStatus ?? undefined,
      validationNotes: data.validationNotes ?? undefined,
    } as DangerousGood;
  });
}

// Dual-read converter: soporta schema canónico (web + móvil nuevo) y schema legacy móvil.
// Prioridad: nombres web (shipperName, consigneeName) → fallback a nombres legacy móvil (expeditorName, recipientName).
export function firestoreToDocument(
  docId: string,
  data: Record<string, any>,
  goods: DangerousGood[] = []
): TransportDocument {
  const toIso = (t: any): string | undefined => {
    if (!t) return undefined;
    if (typeof t === 'string') return t;
    if (t.toDate) return t.toDate().toISOString();
    return undefined;
  };

  return {
    id: docId,
    documentNumber: data.documentNumber ?? '',
    customDocumentNumber: data.customDocumentNumber ?? undefined,
    status: (data.status ?? 'draft') as DocumentStatus,

    transportMode: (data.transportMode ?? 'road') as TransportMode,

    expeditor: {
      name: data.shipperName ?? data.expeditorName ?? '',
      address: data.shipperAddress ?? data.expeditorAddress ?? '',
      city: data.shipperCity ?? '',
      country: data.shipperCountry ?? 'ES',
      postalCode: data.shipperPostalCode ?? undefined,
      contactName: data.shipperContact ?? undefined,
      contactPhone: data.shipperPhone ?? undefined,
      taxId: data.shipperNIF ?? data.shipperTaxId ?? undefined,
      lat: data.originLat ?? undefined,
      lng: data.originLng ?? undefined,
    },
    recipient: {
      name: data.consigneeName ?? data.recipientName ?? '',
      address: data.consigneeAddress ?? data.recipientAddress ?? '',
      city: data.consigneeCity ?? '',
      country: data.consigneeCountry ?? 'ES',
      postalCode: data.consigneePostalCode ?? undefined,
      contactName: data.consigneeContact ?? undefined,
      contactPhone: data.consigneePhone ?? undefined,
      taxId: data.consigneeNIF ?? data.consigneeTaxId ?? undefined,
      lat: data.destinationLat ?? undefined,
      lng: data.destinationLng ?? undefined,
    },

    loader: data.loaderName
      ? {
          name: data.loaderName,
          address: data.loaderAddress ?? '',
          city: data.loaderCity ?? '',
          country: data.loaderCountry ?? 'ES',
          contactName: data.loaderContact ?? undefined,
          taxId: data.loaderNIF ?? undefined,
        }
      : undefined,

    carrier: data.transportistName
      ? {
          name: data.transportistName,
          address: data.transportistAddress ?? '',
          city: data.transportistCity ?? '',
          country: data.transportistCountry ?? 'ES',
          contactName: data.transportistContact ?? undefined,
          taxId: data.transportistCIF ?? undefined,
        }
      : undefined,

    declarantName: data.declarantName ?? undefined,
    declarantStatus: data.declarantStatus ?? undefined,
    declarationPlace: data.declarationPlace ?? undefined,

    driverId: data.driverId ?? '',
    driverName: data.driverName ?? undefined,
    driverPhone: data.driverPhone ?? undefined,
    companyId: data.companyId ?? undefined,

    vehicleId: data.vehicleId ?? undefined,
    vehiclePlate: data.vehiclePlate ?? undefined,
    trailerPlate: data.trailerPlate ?? undefined,

    tunnelCode: data.tunnelCode ?? undefined,

    originLat: data.originLat ?? undefined,
    originLng: data.originLng ?? undefined,
    destinationLat: data.destinationLat ?? undefined,
    destinationLng: data.destinationLng ?? undefined,

    vesselName: data.vesselName ?? undefined,
    portOfDeparture: data.portOfDeparture ?? undefined,
    portOfDischarge: data.portOfDischarge ?? undefined,
    airWaybillNumber: data.airWaybillNumber ?? undefined,
    departureAirport: data.departureAirport ?? undefined,
    destinationAirport: data.destinationAirport ?? undefined,
    cargoOnlyAircraft: data.cargoOnlyAircraft ?? undefined,
    containerId: data.containerId ?? undefined,
    sealNumber: data.sealNumber ?? undefined,
    containerType: data.containerType ?? undefined,

    transportDate: toIso(data.transportDate) ?? data.transportDate ?? '',

    dangerousGoods: goods,

    signatureHash: data.signatureHash ?? undefined,
    signatureImageUrl: data.signatureImageUrl ?? undefined,
    signedByUid: data.signedByUid ?? undefined,
    qrCodeData: data.qrCodeData ?? undefined,
    signedAt: toIso(data.signedAt),

    documentPhotoUrls: Array.isArray(data.documentPhotoUrls)
      ? (data.documentPhotoUrls as string[])
      : data.documentPhotoUrl
        ? [data.documentPhotoUrl]
        : undefined,
    documentPhotoPaths: Array.isArray(data.documentPhotoPaths)
      ? (data.documentPhotoPaths as string[])
      : data.documentPhotoPath
        ? [data.documentPhotoPath]
        : undefined,
    documentPhotoUrl: data.documentPhotoUrl ?? undefined,
    documentPhotoPath: data.documentPhotoPath ?? undefined,
    aiExtractionConfidence:
      typeof data.aiExtractionConfidence === 'number' ? data.aiExtractionConfidence : undefined,

    createdBy: data.createdBy ?? undefined,
    createdAt: toIso(data.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(data.updatedAt) ?? new Date().toISOString(),
    notes: data.notes ?? undefined,
    routeId: data.routeId ?? undefined,
  };
}

export const useDocumentStore = create<DocumentStore>((set, get) => ({
  documents: [],
  selectedDocument: null,
  isLoading: false,
  filter: 'all',

  // Dual-fetch: busca por `driver.id` (schema canónico web) y por `user.uid` (schema móvil legacy).
  // Merge de-dup. Sin esto, al cambiar schema, el conductor pierde acceso visible a su histórico.
  fetchDocuments: async () => {
    const { user, driver } = useAuthStore.getState();
    if (!user) return;

    set({ isLoading: true });
    try {
      const canonicalId = driver?.id;
      const legacyId = user.id; // = auth.uid

      const queries: Promise<any>[] = [];
      if (canonicalId) {
        queries.push(
          getDocs(
            query(
              collection(db, 'transportDocuments'),
              where('driverId', '==', canonicalId),
              orderBy('createdAt', 'desc'),
              limit(50)
            )
          )
        );
      }
      if (legacyId && legacyId !== canonicalId) {
        queries.push(
          getDocs(
            query(
              collection(db, 'transportDocuments'),
              where('driverId', '==', legacyId),
              orderBy('createdAt', 'desc'),
              limit(50)
            )
          )
        );
      }

      const snapshots = await Promise.all(queries);

      const seen = new Set<string>();
      const allDocs: TransportDocument[] = [];
      for (const snap of snapshots) {
        for (const d of snap.docs) {
          if (seen.has(d.id)) continue;
          seen.add(d.id);
          const goods = await fetchDangerousGoods(d.id);
          allDocs.push(firestoreToDocument(d.id, d.data(), goods));
        }
      }

      allDocs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

      set({ documents: allDocs.slice(0, 50), isLoading: false });
    } catch (error) {
      console.error('[documentStore] fetchDocuments error:', error);
      set({ isLoading: false });
    }
  },

  selectDocument: (doc) => set({ selectedDocument: doc }),
  setFilter: (filter) => set({ filter }),

  getFilteredDocuments: () => {
    const { documents, filter } = get();
    if (filter === 'all') return documents;
    return documents.filter((d) => d.status === filter);
  },

  createDocument: async (docData, goodsData, options) => {
    set({ isLoading: true });
    try {
      const { user, profile, driver } = useAuthStore.getState();
      if (!user) throw new Error('Usuario no autenticado');
      if (!driver) {
        throw new Error('No se encontró tu ficha de conductor. Contacta con soporte.');
      }

      const docRef = doc(collection(db, 'transportDocuments'));

      const transportMode: TransportMode = docData.transportMode ?? 'road';
      const documentNumber = `ADR-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

      // Subir páginas del documento ADR a Firebase Storage (multi-página).
      // Layout en Storage: transportDocuments/{driverId}/{docId}/page-{NN}.jpg
      // Se conservan los campos legacy `documentPhotoUrl/Path` apuntando a la primera
      // página para no romper código antiguo que esperaba un único archivo.
      const pagesToUpload: string[] = options?.imageBase64List?.length
        ? options.imageBase64List
        : options?.imageBase64
          ? [options.imageBase64]
          : [];

      const documentPhotoUrls: string[] = [];
      const documentPhotoPaths: string[] = [];

      // IMPORTANTE: usamos `user.id` (= auth.uid) en el path para que las Storage rules
      // puedan validarlo con `request.auth.uid == driverId` sin lookups a Firestore.
      // Esos lookups desde rules pueden colgar la subida indefinidamente.
      for (let i = 0; i < pagesToUpload.length; i++) {
        const pad = String(i + 1).padStart(2, '0');
        const path = `transportDocuments/${user.id}/${docRef.id}/page-${pad}.jpg`;
        try {
          const storageRef = firebaseStorage.ref(path);
          await storageRef.putString(pagesToUpload[i], 'base64', { contentType: 'image/jpeg' });
          const url = await storageRef.getDownloadURL();
          documentPhotoUrls.push(url);
          documentPhotoPaths.push(path);
        } catch (err) {
          console.warn(`[documentStore] No se pudo subir la página ${i + 1} a Storage:`, err);
          // Seguimos con las demás páginas — perder una no debe tumbar el guardado.
        }
      }

      const documentPhotoUrl = documentPhotoUrls[0] ?? null;
      const documentPhotoPath = documentPhotoPaths[0] ?? null;

      const firestoreData: Record<string, any> = {
        documentNumber,
        qrCodeData: `ADRIA-${documentNumber}`,
        status: 'draft',
        transportMode,

        shipperName: docData.expeditor?.name ?? '',
        shipperAddress: docData.expeditor?.address ?? '',
        shipperCity: docData.expeditor?.city ?? '',
        shipperCountry: docData.expeditor?.country ?? 'ES',
        shipperPostalCode: docData.expeditor?.postalCode ?? null,
        shipperContact: docData.expeditor?.contactName ?? null,
        shipperPhone: docData.expeditor?.contactPhone ?? null,
        shipperNIF: docData.expeditor?.taxId ?? null,
        originLat: docData.expeditor?.lat ?? docData.originLat ?? null,
        originLng: docData.expeditor?.lng ?? docData.originLng ?? null,

        consigneeName: docData.recipient?.name ?? '',
        consigneeAddress: docData.recipient?.address ?? '',
        consigneeCity: docData.recipient?.city ?? '',
        consigneeCountry: docData.recipient?.country ?? 'ES',
        consigneePostalCode: docData.recipient?.postalCode ?? null,
        consigneeContact: docData.recipient?.contactName ?? null,
        consigneePhone: docData.recipient?.contactPhone ?? null,
        consigneeNIF: docData.recipient?.taxId ?? null,
        destinationLat: docData.recipient?.lat ?? docData.destinationLat ?? null,
        destinationLng: docData.recipient?.lng ?? docData.destinationLng ?? null,

        loaderName: docData.loader?.name ?? null,
        loaderAddress: docData.loader?.address ?? null,
        loaderContact: docData.loader?.contactName ?? null,
        loaderNIF: docData.loader?.taxId ?? null,

        transportistName: docData.carrier?.name ?? null,
        transportistAddress: docData.carrier?.address ?? null,
        transportistContact: docData.carrier?.contactName ?? null,
        transportistCIF: docData.carrier?.taxId ?? null,

        declarantName: docData.declarantName ?? null,
        declarantStatus: docData.declarantStatus ?? null,
        declarationPlace: docData.declarationPlace ?? null,

        tunnelCode: docData.tunnelCode ?? null,

        vehiclePlate: docData.vehiclePlate ?? null,
        trailerPlate: docData.trailerPlate ?? null,

        vesselName: docData.vesselName ?? null,
        portOfDeparture: docData.portOfDeparture ?? null,
        portOfDischarge: docData.portOfDischarge ?? null,

        airWaybillNumber: docData.airWaybillNumber ?? null,
        departureAirport: docData.departureAirport ?? null,
        destinationAirport: docData.destinationAirport ?? null,
        cargoOnlyAircraft: docData.cargoOnlyAircraft ?? null,

        containerId: docData.containerId ?? null,
        sealNumber: docData.sealNumber ?? null,
        containerType: docData.containerType ?? null,

        transportDate: docData.transportDate ?? null,

        driverId: driver.id,
        driverName: profile?.fullName ?? '',
        driverPhone: profile?.phone ?? null,
        companyId: driver.companyId ?? null,
        createdBy: user.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),

        dangerousGoodsCount: goodsData.length,

        documentPhotoUrls,
        documentPhotoPaths,
        documentPhotoUrl: documentPhotoUrl ?? null,
        documentPhotoPath: documentPhotoPath ?? null,
        aiExtractionConfidence:
          typeof options?.aiExtractionConfidence === 'number' ? options.aiExtractionConfidence : null,
      };

      await setDoc(docRef, firestoreData);

      for (const good of goodsData) {
        const goodRef = doc(collection(db, 'transportDocuments', docRef.id, 'dangerousGoods'));
        await setDoc(goodRef, {
          unNumber: good.unNumber,
          properShippingName: good.name,
          classDivision: good.classDivision,
          packingGroup: good.packingGroup ?? null,
          quantity: good.quantity,
          unit: good.unit,
          numberOfPackages: good.numberOfPackages ?? null,
          packagingType: good.packagingType ?? null,
          netWeight: good.netWeight ?? good.weight ?? null,
          grossWeight: good.grossWeight ?? null,
          flashPoint: good.flashPoint ?? null,
          segregationGroup: good.segregationGroup ?? null,
          emsCode: good.emsCode ?? null,
          validationStatus: 'pending',
          createdAt: serverTimestamp(),
        });
      }

      // Upsert business entities (shipper + consignee) para autocompletar en futuras creaciones.
      // No bloqueamos el flujo si falla.
      const shipmentDate = docData.transportDate ?? new Date().toISOString();
      await Promise.all([
        businessEntityService.upsertFromDocument({
          userId: user.id,
          role: 'shipper',
          taxId: docData.expeditor?.taxId,
          name: docData.expeditor?.name ?? '',
          address: docData.expeditor?.address ?? '',
          city: docData.expeditor?.city,
          postalCode: docData.expeditor?.postalCode,
          country: docData.expeditor?.country,
          contactPerson: docData.expeditor?.contactName,
          phone: docData.expeditor?.contactPhone,
          lat: docData.expeditor?.lat ?? docData.originLat,
          lng: docData.expeditor?.lng ?? docData.originLng,
          shipmentDate,
        }),
        businessEntityService.upsertFromDocument({
          userId: user.id,
          role: 'consignee',
          taxId: docData.recipient?.taxId,
          name: docData.recipient?.name ?? '',
          address: docData.recipient?.address ?? '',
          city: docData.recipient?.city,
          postalCode: docData.recipient?.postalCode,
          country: docData.recipient?.country,
          contactPerson: docData.recipient?.contactName,
          phone: docData.recipient?.contactPhone,
          lat: docData.recipient?.lat ?? docData.destinationLat,
          lng: docData.recipient?.lng ?? docData.destinationLng,
          shipmentDate,
        }),
      ]);

      await get().fetchDocuments();
      set({ isLoading: false });
      return docRef.id;
    } catch (error) {
      console.error('[documentStore] createDocument error:', error);
      set({ isLoading: false });
      throw error;
    }
  },

  /**
   * Carga un documento individual con sus mercancías peligrosas.
   * Necesario para la pantalla de edición (deeplink o refresh).
   */
  getDocumentById: async (docId: string): Promise<TransportDocument | null> => {
    const docRef = doc(db, 'transportDocuments', docId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const goods = await fetchDangerousGoods(docId);
    return firestoreToDocument(docId, snap.data() as Record<string, any>, goods);
  },

  /**
   * Actualiza un documento existente. Solo permitido para estados 'draft' y 'pending'
   * (alineado con la lógica del wizard web que bloquea edición tras firma).
   * Si se pasa `goods`, reemplaza la subcolección completa (borra + crea) de forma atómica.
   */
  updateDocument: async (docId, docData, goods) => {
    const { user } = useAuthStore.getState();
    if (!user) throw new Error('Usuario no autenticado');

    const docRef = doc(db, 'transportDocuments', docId);
    const existing = await getDoc(docRef);
    if (!existing.exists()) throw new Error('Documento no encontrado');

    const existingData = existing.data() as Record<string, any>;
    if (existingData.status && !['draft', 'pending'].includes(existingData.status)) {
      throw new Error('No se puede editar un documento firmado o despachado');
    }

    const update: Record<string, any> = {
      updatedAt: serverTimestamp(),
    };

    // Modo transporte (si se envía).
    if (docData.transportMode !== undefined) update.transportMode = docData.transportMode;

    // Expedidor.
    if (docData.expeditor) {
      update.shipperName = docData.expeditor.name ?? '';
      update.shipperAddress = docData.expeditor.address ?? '';
      update.shipperCity = docData.expeditor.city ?? '';
      update.shipperCountry = docData.expeditor.country ?? 'ES';
      update.shipperPostalCode = docData.expeditor.postalCode ?? null;
      update.shipperContact = docData.expeditor.contactName ?? null;
      update.shipperPhone = docData.expeditor.contactPhone ?? null;
      update.shipperNIF = docData.expeditor.taxId ?? null;
      update.originLat = docData.expeditor.lat ?? null;
      update.originLng = docData.expeditor.lng ?? null;
    }

    // Destinatario.
    if (docData.recipient) {
      update.consigneeName = docData.recipient.name ?? '';
      update.consigneeAddress = docData.recipient.address ?? '';
      update.consigneeCity = docData.recipient.city ?? '';
      update.consigneeCountry = docData.recipient.country ?? 'ES';
      update.consigneePostalCode = docData.recipient.postalCode ?? null;
      update.consigneeContact = docData.recipient.contactName ?? null;
      update.consigneePhone = docData.recipient.contactPhone ?? null;
      update.consigneeNIF = docData.recipient.taxId ?? null;
      update.destinationLat = docData.recipient.lat ?? null;
      update.destinationLng = docData.recipient.lng ?? null;
    }

    // Cargador.
    if (docData.loader !== undefined) {
      update.loaderName = docData.loader?.name ?? null;
      update.loaderAddress = docData.loader?.address ?? null;
      update.loaderContact = docData.loader?.contactName ?? null;
      update.loaderNIF = docData.loader?.taxId ?? null;
    }

    // Transportista.
    if (docData.carrier !== undefined) {
      update.transportistName = docData.carrier?.name ?? null;
      update.transportistAddress = docData.carrier?.address ?? null;
      update.transportistContact = docData.carrier?.contactName ?? null;
      update.transportistCIF = docData.carrier?.taxId ?? null;
    }

    // Declarante.
    if (docData.declarantName !== undefined) update.declarantName = docData.declarantName ?? null;
    if (docData.declarantStatus !== undefined) update.declarantStatus = docData.declarantStatus ?? null;
    if (docData.declarationPlace !== undefined) update.declarationPlace = docData.declarationPlace ?? null;

    // Campos misc.
    if (docData.tunnelCode !== undefined) update.tunnelCode = docData.tunnelCode ?? null;
    if (docData.vehiclePlate !== undefined) update.vehiclePlate = docData.vehiclePlate ?? null;
    if (docData.trailerPlate !== undefined) update.trailerPlate = docData.trailerPlate ?? null;
    if (docData.transportDate !== undefined) update.transportDate = docData.transportDate ?? null;
    if (docData.notes !== undefined) update.notes = docData.notes ?? null;

    // Marítimo.
    if (docData.vesselName !== undefined) update.vesselName = docData.vesselName ?? null;
    if (docData.portOfDeparture !== undefined) update.portOfDeparture = docData.portOfDeparture ?? null;
    if (docData.portOfDischarge !== undefined) update.portOfDischarge = docData.portOfDischarge ?? null;
    // Aéreo.
    if (docData.airWaybillNumber !== undefined) update.airWaybillNumber = docData.airWaybillNumber ?? null;
    if (docData.departureAirport !== undefined) update.departureAirport = docData.departureAirport ?? null;
    if (docData.destinationAirport !== undefined) update.destinationAirport = docData.destinationAirport ?? null;
    if (docData.cargoOnlyAircraft !== undefined) update.cargoOnlyAircraft = docData.cargoOnlyAircraft ?? null;
    // Contenedor.
    if (docData.containerId !== undefined) update.containerId = docData.containerId ?? null;
    if (docData.sealNumber !== undefined) update.sealNumber = docData.sealNumber ?? null;
    if (docData.containerType !== undefined) update.containerType = docData.containerType ?? null;

    await updateDoc(docRef, update);

    // Si hay goods nuevos, reemplazamos la subcolección completa.
    if (goods) {
      const subColRef = collection(db, 'transportDocuments', docId, 'dangerousGoods');
      const existingGoods = await getDocs(subColRef);
      const batch = writeBatch(db);
      existingGoods.docs.forEach((g: any) => batch.delete(g.ref));
      for (const good of goods) {
        const newGoodRef = doc(subColRef);
        batch.set(newGoodRef, {
          unNumber: good.unNumber,
          properShippingName: good.name,
          classDivision: good.classDivision,
          packingGroup: good.packingGroup ?? null,
          quantity: good.quantity,
          unit: good.unit,
          numberOfPackages: good.numberOfPackages ?? null,
          packagingType: good.packagingType ?? null,
          netWeight: good.netWeight ?? good.weight ?? null,
          grossWeight: good.grossWeight ?? null,
          flashPoint: good.flashPoint ?? null,
          segregationGroup: good.segregationGroup ?? null,
          emsCode: good.emsCode ?? null,
          validationStatus: 'pending',
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await updateDoc(docRef, { dangerousGoodsCount: goods.length });
    }

    await get().fetchDocuments();
  },

  // Alineado con web (DocumentDetail.tsx:485-540): al firmar solo se setean
  // signatureHash, signedAt, status. El qrCodeData ya se generó al crear el doc.
  signDocument: async (docId: string, signatureHash: string, extra = {}) => {
    const { user } = useAuthStore.getState();
    const docRef = doc(db, 'transportDocuments', docId);
    const signedAtDate = new Date();

    const updatePayload: Record<string, any> = {
      signatureHash,
      signedAt: signedAtDate,
      signedByUid: user?.id ?? null,
      status: 'signed',
      updatedAt: signedAtDate,
    };

    if (extra.signatureImageUrl) {
      updatePayload.signatureImageUrl = extra.signatureImageUrl;
    }
    if (extra.qrCodeData) {
      updatePayload.qrCodeData = extra.qrCodeData;
    }

    await updateDoc(docRef, updatePayload);

    set((state) => ({
      documents: state.documents.map((d) =>
        d.id === docId
          ? {
              ...d,
              signatureHash,
              qrCodeData: extra.qrCodeData ?? d.qrCodeData,
              signatureImageUrl: extra.signatureImageUrl ?? d.signatureImageUrl,
              signedByUid: user?.id,
              signedAt: signedAtDate.toISOString(),
              status: 'signed' as DocumentStatus,
            }
          : d
      ),
    }));
  },
}));
