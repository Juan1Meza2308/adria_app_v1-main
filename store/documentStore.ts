import { create } from 'zustand';
import { TransportDocument, DocumentStatus, DangerousGood } from '../types/document';
import { db } from '../lib/firebase';
import { collection, query, where, orderBy, limit, getDocs, doc, setDoc, updateDoc } from '@react-native-firebase/firestore';
import { useAuthStore } from './authStore';

interface DocumentStore {
  documents: TransportDocument[];
  selectedDocument: TransportDocument | null;
  isLoading: boolean;
  filter: DocumentStatus | 'all';
  fetchDocuments: (driverId: string) => Promise<void>;
  selectDocument: (doc: TransportDocument | null) => void;
  setFilter: (filter: DocumentStatus | 'all') => void;
  getFilteredDocuments: () => TransportDocument[];
  createDocument: (data: Partial<TransportDocument>, goods: Omit<DangerousGood, 'id'>[]) => Promise<void>;
  signDocument: (docId: string, signatureHash: string) => Promise<void>;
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
      class: data.classDivision ?? data.class ?? '',
      packingGroup: data.packingGroup ?? undefined,
      quantity: data.quantity ?? 0,
      unit: data.unit ?? 'kg',
      weight: data.netWeight ?? data.weight ?? undefined,
      flashPoint: data.flashPoint ?? undefined,
    } as DangerousGood;
  });
}

function firestoreToDocument(
  docId: string,
  data: Record<string, any>,
  goods: DangerousGood[]
): TransportDocument {
  return {
    id: docId,
    documentNumber: data.documentNumber ?? '',
    status: data.status ?? 'draft',
    expeditor: {
      name: data.shipperName ?? data.expeditorName ?? '',
      address: data.shipperAddress ?? data.expeditorAddress ?? '',
      city: data.shipperCity ?? '',
      country: data.shipperCountry ?? 'ES',
      contactName: data.shipperContact ?? undefined,
      contactPhone: data.shipperPhone ?? undefined,
      taxId: data.shipperTaxId ?? undefined,
    },
    recipient: {
      name: data.consigneeName ?? data.recipientName ?? '',
      address: data.consigneeAddress ?? data.recipientAddress ?? '',
      city: data.consigneeCity ?? '',
      country: data.consigneeCountry ?? 'ES',
      contactName: data.consigneeContact ?? undefined,
      contactPhone: data.consigneePhone ?? undefined,
      taxId: data.consigneeTaxId ?? undefined,
    },
    driverId: data.driverId ?? '',
    driverName: data.driverName ?? undefined,
    companyId: data.companyId ?? undefined,
    vehicleId: data.vehicleId ?? undefined,
    vehiclePlate: data.vehiclePlate ?? undefined,
    transportDate: data.transportDate?.toDate?.()?.toISOString?.() ?? data.transportDate ?? '',
    dangerousGoods: goods,
    signatureHash: data.signatureHash ?? undefined,
    qrCodeData: data.qrCodeData ?? undefined,
    signedAt: data.signedAt?.toDate?.()?.toISOString?.() ?? undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
    notes: data.notes ?? undefined,
  };
}

export const useDocumentStore = create<DocumentStore>((set, get) => ({
  documents: [],
  selectedDocument: null,
  isLoading: false,
  filter: 'all',

  fetchDocuments: async (driverId: string) => {
    set({ isLoading: true });
    try {
      const q = query(
        collection(db, 'transportDocuments'),
        where('driverId', '==', driverId),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);

      const docs = await Promise.all(
        snap.docs.map(async (d: any) => {
          const goods = await fetchDangerousGoods(d.id);
          return firestoreToDocument(d.id, d.data(), goods);
        })
      );

      set({ documents: docs, isLoading: false });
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

  createDocument: async (docData, goodsData) => {
    set({ isLoading: true });
    try {
      const { user, profile, driver } = useAuthStore.getState();
      if (!user) throw new Error('Usuario no autenticado');

      const docRef = doc(collection(db, 'transportDocuments'));
      
      const firestoreData = {
        documentNumber: `ADR-${Math.floor(10000 + Math.random() * 90000)}`,
        status: 'draft',
        expeditorName: docData.expeditor?.name,
        expeditorAddress: docData.expeditor?.address,
        recipientName: docData.recipient?.name,
        recipientAddress: docData.recipient?.address,
        vehiclePlate: docData.vehiclePlate,
        transportDate: docData.transportDate,
        driverId: user.id,
        driverName: profile?.fullName || '',
        companyId: driver?.companyId || null,
        createdBy: user.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await setDoc(docRef, firestoreData);

      // Add subcollection items
      for (const good of goodsData) {
        const goodRef = doc(collection(db, 'transportDocuments', docRef.id, 'dangerousGoods'));
        await setDoc(goodRef, {
          ...good,
          createdAt: new Date(),
        });
      }

      await get().fetchDocuments(user.id);
      set({ isLoading: false });
    } catch (error) {
      console.error('[documentStore] createDocument error:', error);
      set({ isLoading: false });
      throw error;
    }
  },

  signDocument: async (docId: string, signatureHash: string) => {
    const docRef = doc(db, 'transportDocuments', docId);
    const signedAt = new Date();
    await updateDoc(docRef, {
      signatureHash,
      qrCodeData: `ADR-SIGN:${signatureHash}`,
      signedAt,
      status: 'signed',
      updatedAt: signedAt,
    });
    set((state) => ({
      documents: state.documents.map((d) =>
        d.id === docId
          ? { ...d, signatureHash, qrCodeData: `ADR-SIGN:${signatureHash}`, signedAt: signedAt.toISOString(), status: 'signed' as DocumentStatus }
          : d
      ),
    }));
  },
}));
