import { Redirect, Tabs } from 'expo-router';
import { View, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LayoutDashboard, FileText, Map, User } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight } from '../../constants/theme';

function TabIcon({ icon, color, focused }: { icon: React.ReactNode; color: string; focused: boolean }) {
  return (
    <View style={[styles.tabIconWrapper, focused && styles.tabIconWrapperActive]}>
      {icon}
    </View>
  );
}

export default function TabsLayout() {
  const { isAuthenticated, profile } = useAuthStore();
  const insets = useSafeAreaInsets();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  // Si no es conductor, la app móvil no es para él.
  if (!(profile?.roles ?? []).includes('driver' as any)) {
    return <Redirect href="/(auth)/not-driver" />;
  }

  // TEMP: Bloqueo de cuenta pendiente/rechazada deshabilitado para pruebas con cliente.
  // Descomentar cuando se active el flujo de aprobación manual.
  // if (profile?.accountStatus === 'pending' || profile?.accountStatus === 'rejected') {
  //   return <Redirect href="/(auth)/pending" />;
  // }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.orange.dark,
        tabBarInactiveTintColor: Colors.text.tertiary,
        tabBarStyle: [
          styles.tabBar,
          {
            // Reservar el alto de la barra de navegación del sistema para que
            // los tabs (y el contenido de las pantallas) no queden tapados.
            // iOS ya contemplaba su home indicator con los 82/24 fijos.
            height: (Platform.OS === 'ios' ? 82 : 62) + insets.bottom,
            paddingBottom: (Platform.OS === 'ios' ? 24 : 8) + insets.bottom,
          },
        ],
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarItemStyle: styles.tabBarItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              icon={<LayoutDashboard color={color} size={22} strokeWidth={focused ? 2.5 : 1.8} />}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="documents"
        options={{
          title: 'Documentos',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              icon={<FileText color={color} size={22} strokeWidth={focused ? 2.5 : 1.8} />}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="routes"
        options={{
          title: 'Rutas',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              icon={<Map color={color} size={22} strokeWidth={focused ? 2.5 : 1.8} />}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              icon={<User color={color} size={22} strokeWidth={focused ? 2.5 : 1.8} />}
              color={color}
              focused={focused}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.ui.tabBar,
    borderTopWidth: 1,
    borderTopColor: Colors.ui.tabBarBorder,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 12,
  },
  tabBarLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.semibold,
    marginTop: 2,
  },
  tabBarItem: {
    paddingVertical: 0,
  },
  tabIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    borderRadius: 10,
  },
  tabIconWrapperActive: {
    backgroundColor: Colors.background.peach,
  },
});
