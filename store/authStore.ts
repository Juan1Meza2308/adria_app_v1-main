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

async function fetchUserData(uid: string, maxRetries = 3): Promise<{ profile: Profile; driver: Driver | null }> {
  let userSnap = await getDoc(doc(db, 'users', uid));
  let attempts = 0;

  // Retry up to maxRetries times, waiting 1 second between attempts. 
  // This solves the race condition during registration where Auth is initialized before Firestore docs.
  while (!userSnap.exists() && attempts < maxRetries) {
    attempts++;
    await new Promise((r) => setTimeout(r, 1000));
    userSnap = await getDoc(doc(db, 'users', uid));
  }

  if (!userSnap.exists()) {
    throw new Error(`User document not found in Firestore for uid: ${uid}`);
  }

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
    let unsubProfile: (() => void) | null = null;
    let unsubDriver: (() => void) | null = null;

    const unsubscribeAuth = firebaseAuth.onAuthStateChanged(async (firebaseUser) => {
      // Clean up previous listeners
      unsubProfile?.();
      unsubDriver?.();
      unsubProfile = null;
      unsubDriver = null;

      if (firebaseUser) {
        const uid = firebaseUser.uid;
        const user: User = {
          id: uid,
          email: firebaseUser.email ?? '',
          role: 'driver',
          createdAt: firebaseUser.metadata.creationTime ?? new Date().toISOString(),
        };

        // 1. Listen to Profile (users collection)
        const { onSnapshot: snap } = await import('@react-native-firebase/firestore');
        unsubProfile = snap(doc(db, 'users', uid), (profileSnap) => {
          if (profileSnap.exists()) {
            const data = profileSnap.data()!;
            const profile: Profile = {
              id: uid,
              userId: uid,
              fullName: data.fullName ?? '',
              phone: data.phone ?? undefined,
              avatarUrl: data.avatarUrl ?? undefined,
              accountStatus: data.accountStatus ?? 'pending',
              companyId: data.companyId ?? undefined,
            };
            set({ profile, user, isAuthenticated: true, isLoading: false });
          }
        }, (error) => console.error('[Auth] Profile listener failed:', error));

        // 2. Listen to Driver (drivers collection - find by userId)
        // Since we don't have the driver doc ID yet, we first query it
        const driverQuery = await getDocs(
          query(collection(db, 'drivers'), where('userId', '==', uid), limit(1))
        );

        if (!driverQuery.empty) {
          const driverId = driverQuery.docs[0].id;
          unsubDriver = snap(doc(db, 'drivers', driverId), (driverSnap) => {
            if (driverSnap.exists()) {
              const d = driverSnap.data()!;
              const driver: Driver = {
                id: driverSnap.id,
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
              set({ driver, user, isAuthenticated: true, isLoading: false });
            }
          }, (error) => console.error('[Auth] Driver listener failed:', error));
        } else {
          // No driver doc yet (might be a new re-registration flow)
          set({ user, isAuthenticated: true, isLoading: false });
        }
      } else {
        set({ user: null, profile: null, driver: null, isAuthenticated: false, isLoading: false });
      }
    });

    return () => {
      unsubscribeAuth();
      unsubProfile?.();
      unsubDriver?.();
    };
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
