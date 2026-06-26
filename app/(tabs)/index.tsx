import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FileText, Map, Camera, Bell, Navigation, TriangleAlert as AlertTriangle, Clock, CircleCheck as CheckCircle, TrendingUp, Shield, ChevronRight, Tags } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useDocumentStore } from '../../store/documentStore';
import { useRouteStore } from '../../store/routeStore';
import { useAlertStore } from '../../store/alertStore';
import { useSignageDraftStore } from '../../store/signageDraftStore';
import { useLabelsDraftStore } from '../../store/labelsDraftStore';
import StatCard from '../../components/ui/StatCard';
import OfflineBanner from '../../components/ui/OfflineBanner';
import AlertBanner from '../../components/ui/AlertBanner';
import AppCard from '../../components/ui/AppCard';
import FeatureGuard from '../../components/ui/FeatureGuard';
import DocumentCard from '../../components/documents/DocumentCard';
import RouteCard from '../../components/routes/RouteCard';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';

const QUICK_ACTIONS = [
  {
    id: 'scan',
    icon: <Camera color={Colors.status.info} size={22} strokeWidth={2} />,
    label: 'Digitalizar',
    bg: Colors.status.infoBg,
  },
  {
    id: 'route',
    icon: <Navigation color={Colors.orange.dark} size={22} strokeWidth={2} />,
    label: 'Iniciar ruta',
    bg: Colors.background.peach,
  },
  {
    id: 'signage',
    icon: <Shield color={Colors.status.success} size={22} strokeWidth={2} />,
    label: 'Validar señal.',
    bg: Colors.status.successBg,
  },
  {
    id: 'labels',
    icon: <Tags color={Colors.orange.dark} size={22} strokeWidth={2} />,
    label: 'Etiquetas',
    bg: Colors.background.peach,
  },
];

export default function DashboardScreen() {
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const { documents, fetchDocuments, isLoading: docsLoading } = useDocumentStore();
  const { routes, fetchRoutes, getActiveRoute, isLoading: routesLoading } = useRouteStore();
  const { alerts, fetchAlerts, getCriticalAlerts, getUnreadCount, generateExpiryAlerts } = useAlertStore();

  const [refreshing, setRefreshing] = React.useState(false);

  useEffect(() => {
    if (user?.id) {
      fetchDocuments();
      fetchRoutes();
      generateExpiryAlerts().then(() => fetchAlerts(user.id));
    }
  }, [user?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      user?.id ? fetchDocuments() : Promise.resolve(),
      user?.id ? fetchRoutes() : Promise.resolve(),
      user?.id ? generateExpiryAlerts().then(() => fetchAlerts(user!.id)) : Promise.resolve(),
    ]);
    setRefreshing(false);
  };

  const activeRoute = getActiveRoute();
  const criticalAlerts = getCriticalAlerts();
  const unreadCount = getUnreadCount();
  const firstName = profile?.fullName?.split(' ')[0] ?? 'Conductor';

  const statsData = [
    { label: 'Documentos', value: documents.length, icon: <FileText color={Colors.orange.dark} size={20} />, bg: Colors.background.peach },
    { label: 'Rutas activas', value: routes.filter((r) => r.status === 'active').length, icon: <Map color={Colors.status.info} size={20} />, bg: Colors.status.infoBg },
    { label: 'Completadas', value: routes.filter((r) => r.status === 'completed').length, icon: <CheckCircle color={Colors.status.success} size={20} />, bg: Colors.status.successBg },
    { label: 'Alertas', value: unreadCount, icon: <AlertTriangle color={Colors.status.warning} size={20} />, bg: Colors.status.warningBg },
  ];

  const recentDocuments = documents.slice(0, 2);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.headerSafe}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Hola, {firstName}</Text>
            <Text style={styles.date}>
              {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.bellBtn} onPress={() => router.push('/profile/alerts' as any)}>
              <Bell color={Colors.text.primary} size={22} strokeWidth={2} />
              {unreadCount > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>{unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{firstName.charAt(0)}</Text>
            </View>
          </View>
        </View>
      </SafeAreaView>

      <OfflineBanner />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.orange.dark} />}
      >
        {criticalAlerts.length > 0 && (
          <View style={styles.alertsBlock}>
            {criticalAlerts.map((alert) => (
              <AlertBanner
                key={alert.id}
                variant={alert.priority === 'critical' ? 'error' : 'warning'}
                title={alert.title}
                message={alert.message}
              />
            ))}
          </View>
        )}

        {activeRoute && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ruta en curso</Text>
            <RouteCard route={activeRoute} onPress={() => router.push(`/route/${activeRoute.id}`)} />
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resumen</Text>
          <View style={styles.statsGrid}>
            {statsData.map((stat) => (
              <StatCard
                key={stat.label}
                label={stat.label}
                value={stat.value}
                icon={stat.icon}
                iconBgColor={stat.bg}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Acciones rápidas</Text>
          <View style={styles.quickActions}>
            {/* Si hay ruta activa o planificada, "Validar señal." pasa al primer lugar
                porque es el siguiente paso obligatorio antes de iniciar la marcha. */}
            {(() => {
              const hasRouteForSignage = !!getActiveRoute() || routes.length > 0;
              const ordered = hasRouteForSignage
                ? [
                    QUICK_ACTIONS.find((a) => a.id === 'signage')!,
                    ...QUICK_ACTIONS.filter((a) => a.id !== 'signage'),
                  ]
                : QUICK_ACTIONS;
              return ordered;
            })().map((action) => {
              const button = (
                <TouchableOpacity
                  key={action.id}
                  style={styles.quickAction}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (action.id === 'signage') {
                      const active = getActiveRoute();
                      const targetRoute = active ?? (routes.length > 0 ? routes[0] : null);
                      if (targetRoute) {
                        // Reinicia el borrador de fotos y entra al flujo de 4 fotos.
                        useSignageDraftStore.getState().reset();
                        router.push({ pathname: '/signage/camera', params: { routeId: targetRoute.id } });
                      } else {
                        Alert.alert('Sin rutas', 'Necesitas una ruta activa para validar señalización.');
                      }
                    } else if (action.id === 'route') {
                      router.push('/(tabs)/routes');
                    } else if (action.id === 'scan') {
                      // escaneo_ia siempre está disponible (no requiere plan)
                      router.push('/document/digitize' as any);
                    } else if (action.id === 'labels') {
                      // Etiquetas / señales adhesivas: libre, como 'scan'
                      useLabelsDraftStore.getState().reset();
                      router.push('/labels/camera' as any);
                    }
                  }}
                >
                  <View style={[styles.quickActionIcon, { backgroundColor: action.bg }]}>
                    {action.icon}
                  </View>
                  <Text style={styles.quickActionLabel}>{action.label}</Text>
                </TouchableOpacity>
              );

              // 'scan' (escaneo_ia) siempre libre según regla de negocio
              if (action.id === 'route') {
                return (
                  <FeatureGuard key={action.id} feature="rutas_adr">
                    {button}
                  </FeatureGuard>
                );
              }
              if (action.id === 'signage') {
                return (
                  <FeatureGuard key={action.id} feature="analisis_senalizacion">
                    {button}
                  </FeatureGuard>
                );
              }
              return button;
            })}
          </View>
        </View>

        {recentDocuments.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Documentos recientes</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/documents')} style={styles.seeAllBtn}>
                <Text style={styles.seeAllText}>Ver todos</Text>
                <ChevronRight color={Colors.orange.dark} size={16} />
              </TouchableOpacity>
            </View>
            <View style={styles.cardList}>
              {recentDocuments.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  onPress={() => router.push(`/document/${doc.id}`)}
                />
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  headerSafe: {
    backgroundColor: Colors.background.cream,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    ...Shadow.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  greeting: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  date: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    marginTop: 2,
    textTransform: 'capitalize',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.background.peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.status.error,
  },
  bellBadgeText: {
    display: 'none',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.orange.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Spacing['4xl'],
  },
  alertsBlock: {
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  section: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: FontSize.sm,
    color: Colors.orange.dark,
    fontWeight: FontWeight.medium,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  actionBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.status.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: FontWeight.bold,
  },
  quickActionLabel: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
    textAlign: 'center',
  },
  cardList: {
    gap: Spacing.sm,
  },
});
