import { create } from 'zustand';
import { User, Profile, Driver } from '../types/auth';
import { firebaseAuth, db } from '../lib/firebase';

// Usamos la API namespaced directamente a través de `db = firestore()`.
// La API modular (getDoc, doc) daba el error "Property 'data' doesn't exist"
// al leer docs recién creados por la race condition del signup.

interface AuthStore {
  user: User | null;
  profile: Profile | null;
  driver: Driver | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  initialize: () => () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  setLoading: (loading: boolean) => void;
  refreshProfile: () => Promise<void>;
}

async function fetchUserDocWithRetry(uid: string, attempts = 4): Promise<Record<string, any>> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const snap = await db.collection('users').doc(uid).get();
      // En RNFirebase namespaced: `snap.exists` es property boolean,
      // `snap.data()` es método que devuelve undefined si no existe.
      const data = snap.data();
      if (data) return data;
      lastError = new Error(`User document not found for uid: ${uid}`);
    } catch (e: any) {
      lastError = e;
      console.warn(`[Auth] fetch user attempt ${i + 1}/${attempts} failed:`, e?.message ?? e);
    }
    const delay = 400 * Math.pow(1.6, i); // 400, 640, 1024, 1638 ms
    await new Promise((r) => setTimeout(r, delay));
  }
  throw lastError ?? new Error('No se pudo cargar el perfil tras varios intentos.');
}

async function fetchUserData(uid: string): Promise<{ profile: Profile; driver: Driver | null }> {
  const data = await fetchUserDocWithRetry(uid);

  // Normaliza roles: canónico es `roles: string[]`, legacy es `role: string`.
  // Soportamos ambos para no bloquear a cuentas viejas.
  const rolesArr: string[] = Array.isArray(data.roles)
    ? data.roles
    : data.role
      ? [data.role]
      : [];
  const roles = rolesArr as any;

  // Los usuarios legacy (creados antes de que existiera `accountStatus`) no
  // tienen ese campo. Si están sin marcar, asumimos `active` para no dejarlos
  // atrapados en pending. El signup nuevo escribe 'pending' explícitamente,
  // así que sólo defaulteamos a active cuando el campo falta por completo.
  const accountStatus: Profile['accountStatus'] = data.accountStatus ?? 'active';

  const profile: Profile = {
    id: uid,
    userId: uid,
    fullName: data.fullName ?? '',
    phone: data.phone ?? undefined,
    avatarUrl: data.avatarUrl ?? undefined,
    accountStatus,
    companyId: data.companyId ?? undefined,
    roles,
  };

  const driverSnap = await db
    .collection('drivers')
    .where('userId', '==', uid)
    .limit(1)
    .get();

  let driver: Driver | null = null;
  if (!driverSnap.empty) {
    const driverDoc = driverSnap.docs[0];
    const d = driverDoc.data();
    driver = {
      id: driverDoc.id,
      userId: uid,
      licenseNumber: d.licenseNumber ?? undefined,
      licenseExpiry: d.licenseExpiry ?? undefined,
      adrCertNumber: d.adrCertificateNumber ?? undefined,
      adrCertExpiry: d.adrExpiryDate ?? undefined,
      capCertNumber: d.capCertNumber ?? undefined,
      capCertExpiry: d.capCertExpiry ?? undefined,
      companyId: d.companyId ?? undefined,
      isAutonomo: !d.companyId,
      autonomoType: d.tipo_autonomo ?? undefined,
      stripeCustomerId: d.stripeCustomerId ?? undefined,
      subscriptionPlan: d.subscriptionPlan ?? undefined,
      subscriptionStatus: d.subscriptionStatus ?? undefined,
      cancelAtPeriodEnd: d.cancelAtPeriodEnd ?? false,
      subscriptionEnd: d.subscriptionExpiry ?? undefined,
    };
  }

  return { profile, driver };
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  profile: null,
  driver: null,
  isLoading: true,
  isAuthenticated: false,

  initialize: () => {
    const unsubscribe = firebaseAuth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const { profile, driver } = await fetchUserData(firebaseUser.uid);
          // El "rol primario" lo derivamos de `profile.roles`. Si el user es
          // admin o company, luego el layout guard mostrará mensaje de que
          // esta app es sólo para conductores.
          const primaryRole: User['role'] = profile.roles.includes('driver' as any)
            ? 'driver'
            : profile.roles.includes('admin' as any)
              ? 'admin'
              : profile.roles.includes('company' as any)
                ? 'company'
                : 'driver';
          const user: User = {
            id: firebaseUser.uid,
            email: firebaseUser.email ?? '',
            role: primaryRole,
            createdAt: firebaseUser.metadata.creationTime ?? new Date().toISOString(),
          };
          set({ user, profile, driver, isAuthenticated: true, isLoading: false });
        } catch (error: any) {
          console.error('[Auth] fetchUserData failed for user:', firebaseUser.uid, error?.message ?? error);
          // Si tras los reintentos el perfil no carga: desconectamos para evitar
          // que la app quede colgada autenticada pero sin perfil. Usuario puede
          // reintentar login con mejor red o pedir ayuda al admin.
          try {
            await firebaseAuth.signOut();
          } catch (_) {
            // ignore
          }
          set({ user: null, profile: null, driver: null, isAuthenticated: false, isLoading: false });
        }
      } else {
        set({ user: null, profile: null, driver: null, isAuthenticated: false, isLoading: false });
      }
    });
    return unsubscribe;
  },

  signIn: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      await firebaseAuth.signInWithEmailAndPassword(email, password);
      // onAuthStateChanged fires and sets the rest of the state
    } catch (error: unknown) {
      set({ isLoading: false });
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        throw new Error('Email o contraseña incorrectos');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Demasiados intentos fallidos. Inténtalo más tarde.');
      }
      if (code === 'auth/user-disabled') {
        throw new Error('Tu cuenta ha sido desactivada. Contacta con el administrador.');
      }
      if (code === 'auth/network-request-failed') {
        throw new Error('Error de conexión. Verifica tu internet e inténtalo de nuevo.');
      }
      throw new Error('Error al iniciar sesión. Inténtalo de nuevo.');
    }
  },

  signOut: async () => {
    await firebaseAuth.signOut();
    // onAuthStateChanged fires and clears state
  },

  deleteAccount: async () => {
    const fbUser = firebaseAuth.currentUser;
    if (!fbUser) throw new Error('No hay sesión activa');

    const uid = fbUser.uid;

    // Borrar documento de conductor
    const driverSnap = await db
      .collection('drivers')
      .where('userId', '==', uid)
      .limit(1)
      .get();
    if (!driverSnap.empty) {
      await driverSnap.docs[0].ref.delete();
    }

    // Borrar documento de usuario
    await db.collection('users').doc(uid).delete();

    // Borrar cuenta de Firebase Auth — requiere sesión reciente
    await fbUser.delete();

    set({ user: null, profile: null, driver: null, isAuthenticated: false, isLoading: false });
  },

  setLoading: (loading) => set({ isLoading: loading }),

  // Re-lee users/{uid} y drivers/{...} sin pasar por onAuthStateChanged.
  // Útil para pantallas que necesitan comprobar cambios hechos por el admin
  // (ej: pending.tsx polling para detectar activación).
  refreshProfile: async () => {
    const fbUser = firebaseAuth.currentUser;
    if (!fbUser) return;
    try {
      const { profile, driver } = await fetchUserData(fbUser.uid);
      set({ profile, driver });
    } catch (e) {
      console.warn('[Auth] refreshProfile failed:', e);
    }
  },
}));
