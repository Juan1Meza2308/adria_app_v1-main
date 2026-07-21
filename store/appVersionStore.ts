/**
 * appVersionStore — chequeo de actualización forzada.
 *
 * Lee appConfig/mobile en Firestore (lectura pública, ver firestore.rules) y compara
 * `minVersion` contra la versión instalada. Se ejecuta al arrancar la app, antes de
 * resolver el estado de auth, para poder bloquear incluso a usuarios sin sesión.
 */
import { create } from 'zustand';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { db } from '../lib/firebase';

interface AppConfigDoc {
  minVersion?: string;
  updateUrl?: { ios?: string; android?: string };
}

interface AppVersionState {
  isChecked: boolean;
  updateRequired: boolean;
  updateUrl: string | null;
  checkForUpdate: () => Promise<void>;
}

const FALLBACK_UPDATE_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/app/id0000000000'
    : 'https://play.google.com/store/apps/details?id=com.cooweb.adria';

// Compara versiones semver tipo "1.3.4". Devuelve true si `current` < `min`.
function isBelowMinVersion(current: string, min: string): boolean {
  const c = current.split('.').map((n) => parseInt(n, 10) || 0);
  const m = min.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(c.length, m.length);
  for (let i = 0; i < len; i++) {
    const cn = c[i] ?? 0;
    const mn = m[i] ?? 0;
    if (cn < mn) return true;
    if (cn > mn) return false;
  }
  return false;
}

export const useAppVersionStore = create<AppVersionState>((set) => ({
  isChecked: false,
  updateRequired: false,
  updateUrl: null,

  checkForUpdate: async () => {
    try {
      const snap = await db.collection('appConfig').doc('mobile').get();
      const config = snap.data() as AppConfigDoc | undefined;

      if (!config?.minVersion) {
        set({ isChecked: true, updateRequired: false });
        return;
      }

      const installedVersion = Constants.expoConfig?.version ?? '0.0.0';
      const updateRequired = isBelowMinVersion(installedVersion, config.minVersion);
      const updateUrl =
        (Platform.OS === 'ios' ? config.updateUrl?.ios : config.updateUrl?.android) ??
        FALLBACK_UPDATE_URL;

      set({ isChecked: true, updateRequired, updateUrl });
    } catch {
      // Si falla la lectura (sin red, doc inexistente, etc.) no bloqueamos al usuario.
      set({ isChecked: true, updateRequired: false });
    }
  },
}));
