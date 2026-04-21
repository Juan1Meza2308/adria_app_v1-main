/**
 * uiStore — preferencias visuales persistidas (tema claro/oscuro/sistema).
 *
 * Dado que la app está construida con StyleSheet estático apuntando a `Colors`,
 * el soporte dark completo requiere refactor. v1 provee infraestructura:
 *  - persistencia del modo
 *  - hook reactivo `useActiveTheme()` que respeta la preferencia del sistema
 *  - se aplica `StatusBar` y fondo root automáticamente
 *  - toggle desde la pantalla de perfil
 */
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance, ColorSchemeName } from 'react-native';

export type ThemeMode = 'light' | 'dark' | 'system';

interface UIState {
  mode: ThemeMode;
  systemTheme: ColorSchemeName;
  initialize: () => () => void;
  setMode: (mode: ThemeMode) => Promise<void>;
}

const STORAGE_KEY = '@adria/ui/theme-mode/v1';

export const useUIStore = create<UIState>((set, get) => ({
  mode: 'system',
  systemTheme: Appearance.getColorScheme() ?? 'light',

  initialize: () => {
    // Cargar preferencia guardada
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        set({ mode: saved });
      }
    });

    // Escuchar cambios del sistema
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      set({ systemTheme: colorScheme ?? 'light' });
    });
    return () => sub.remove();
  },

  setMode: async (mode: ThemeMode) => {
    set({ mode });
    await AsyncStorage.setItem(STORAGE_KEY, mode);
  },
}));

export function useActiveTheme(): 'light' | 'dark' {
  const { mode, systemTheme } = useUIStore();
  if (mode === 'system') return (systemTheme ?? 'light') as 'light' | 'dark';
  return mode;
}
