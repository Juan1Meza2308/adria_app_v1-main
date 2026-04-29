/**
 * offlineQueue — cola persistente (AsyncStorage) para operaciones críticas que queremos
 * reintentar tras recuperar conexión.
 *
 * Nota: `@react-native-firebase/firestore` ya mantiene su propia caché offline de escrituras,
 * que persiste entre reinicios del proceso. Esta cola añade:
 *  - reintentos controlados para acciones NO-Firestore (por ejemplo, httpsCallable).
 *  - log/telemetría accesible desde el store de conectividad.
 *
 * Tipos soportados (v1):
 *  - `sign-document`:  firma pendiente de llegar a Firestore si el usuario pierde red durante la acción.
 *  - `dispatch-document`: despacho a ruta.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDocumentStore } from '../store/documentStore';
import { useRouteStore } from '../store/routeStore';

export type QueuedOpType = 'sign-document' | 'dispatch-document';

export interface QueuedOp {
  id: string;
  type: QueuedOpType;
  payload: Record<string, any>;
  createdAt: number;
  attempts: number;
  lastError?: string;
}

const QUEUE_KEY = '@adria/offlineQueue/v1';
const MAX_ATTEMPTS = 5;

async function readQueue(): Promise<QueuedOp[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as QueuedOp[];
  } catch {
    return [];
  }
}

async function writeQueue(ops: QueuedOp[]): Promise<void> {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(ops));
}

export async function enqueue(op: Omit<QueuedOp, 'id' | 'createdAt' | 'attempts'>): Promise<void> {
  const current = await readQueue();
  const newOp: QueuedOp = {
    ...op,
    id: `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    createdAt: Date.now(),
    attempts: 0,
  };
  await writeQueue([...current, newOp]);
}

export async function pendingCount(): Promise<number> {
  return (await readQueue()).length;
}

export async function listPending(): Promise<QueuedOp[]> {
  return readQueue();
}

async function runOp(op: QueuedOp): Promise<void> {
  switch (op.type) {
    case 'sign-document': {
      const { signDocument } = useDocumentStore.getState();
      const { documentId, hash } = op.payload;
      if (!documentId || !hash) throw new Error('Payload inválido');
      await signDocument(documentId, hash);
      return;
    }
    case 'dispatch-document': {
      const { dispatchDocument } = useRouteStore.getState();
      const { documentId } = op.payload;
      if (!documentId) throw new Error('Payload inválido');
      await dispatchDocument(documentId);
      return;
    }
    default:
      throw new Error(`Tipo desconocido: ${op.type}`);
  }
}

/**
 * Procesa toda la cola. Devuelve nº éxitos / fallos.
 */
export async function processQueue(): Promise<{ succeeded: number; failed: number; dropped: number }> {
  const current = await readQueue();
  if (current.length === 0) return { succeeded: 0, failed: 0, dropped: 0 };

  const remaining: QueuedOp[] = [];
  let succeeded = 0;
  let failed = 0;
  let dropped = 0;

  for (const op of current) {
    try {
      await runOp(op);
      succeeded++;
    } catch (e: any) {
      const nextAttempts = op.attempts + 1;
      if (nextAttempts >= MAX_ATTEMPTS) {
        dropped++;
        console.error(`[offlineQueue] op ${op.id} descartada tras ${nextAttempts} intentos:`, e?.message);
      } else {
        failed++;
        remaining.push({ ...op, attempts: nextAttempts, lastError: e?.message ?? 'Error' });
      }
    }
  }

  await writeQueue(remaining);
  return { succeeded, failed, dropped };
}

export async function clearQueue(): Promise<void> {
  await AsyncStorage.removeItem(QUEUE_KEY);
}
