import { create } from 'zustand';
import { User, Profile, Driver } from '../types/auth';
import { firebaseAuth, db } from '../lib/firebase';
import { collection, query, where, limit, getDocs, doc, getDoc } from '@react-native-firebase/firestore';

interface AuthStore {
  user: User | null;
  profile: Profile | null;
  driver: Driver | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  initialize: () => () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setLoading: (loading: boolean) => void;
}

async function fetchUserData(uid: string): Promise<{ profile: Profile; driver: Driver | null }> {
  const userSnap = await getDoc(doc(db, 'users', uid));
  if (!userSnap.exists) throw new Error(`User document not found in Firestore for uid: ${uid}`);

  const data = userSnap.data()!;
  const profile: Profile = {
    id: uid,
    userId: uid,
    fullName: data.fullName ?? '',
    phone: data.phone ?? undefined,
    avatarUrl: data.avatarUrl ?? undefined,
    accountStatus: data.accountStatus ?? 'pending',
    companyId: data.companyId ?? undefined,
  };

  const driverQuery = await getDocs(
    query(collection(db, 'drivers'), where('userId', '==', uid), limit(1))
  );

  let driver: Driver | null = null;
  if (!driverQuery.empty) {
    const driverDoc = driverQuery.docs[0];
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
      subscriptionExpiry: d.subscriptionExpiry ?? undefined,
      guidedOnboardingCompleted: d.guidedOnboardingCompleted ?? false,
      guidedOnboardingStep: d.guidedOnboardingStep ?? 0,
      trialStartDate: d.trialStartDate ?? undefined,
      trialEndDate: d.trialEndDate ?? undefined,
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
          const user: User = {
            id: firebaseUser.uid,
            email: firebaseUser.email ?? '',
            role: 'driver',
            createdAt: firebaseUser.metadata.creationTime ?? new Date().toISOString(),
          };
          set({ user, profile, driver, isAuthenticated: true, isLoading: false });
        } catch (error) {
          console.error('[Auth] fetchUserData failed for user:', error);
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

  setLoading: (loading) => set({ isLoading: loading }),
}));
