/**
 * verifyService — lookup de documentos por QR code público.
 * No requiere autenticación (las reglas permiten lectura pública de `transportDocuments`
 * filtrada por `qrCodeData`).
 */
import { db } from '../lib/firebase';
import { collection, query, where, getDocs, limit as fsLimit } from '@react-native-firebase/firestore';
import { firestoreToDocument } from '../store/documentStore';
import { TransportDocument } from '../types/document';

export interface VerifyResult {
  found: boolean;
  document?: TransportDocument;
  error?: string;
}

export const verifyService = {
  async lookupByCode(code: string): Promise<VerifyResult> {
    const clean = code.trim();
    if (!clean) return { found: false, error: 'Código vacío' };

    try {
      // 1. Búsqueda directa por qrCodeData
      let snap = await getDocs(
        query(collection(db, 'transportDocuments'), where('qrCodeData', '==', clean), fsLimit(1)),
      );

      // 2. Si no encuentra, intenta con prefijo ADRIA-
      if (snap.empty && !clean.startsWith('ADRIA-')) {
        snap = await getDocs(
          query(
            collection(db, 'transportDocuments'),
            where('qrCodeData', '==', `ADRIA-${clean}`),
            fsLimit(1),
          ),
        );
      }

      // 3. Fallback: buscar por documentNumber
      if (snap.empty) {
        const numberCandidate = clean.replace(/^ADRIA-/, '');
        snap = await getDocs(
          query(
            collection(db, 'transportDocuments'),
            where('documentNumber', '==', numberCandidate),
            fsLimit(1),
          ),
        );
      }

      if (snap.empty) return { found: false, error: 'Documento no encontrado' };

      const docSnap = snap.docs[0];
      const document = firestoreToDocument(docSnap.id, docSnap.data() as any);
      return { found: true, document };
    } catch (e: any) {
      console.error('[verifyService] lookupByCode error:', e);
      return { found: false, error: e?.message ?? 'Error al buscar documento' };
    }
  },
};

export default verifyService;
