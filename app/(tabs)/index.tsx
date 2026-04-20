import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { FileText, Map, Camera, Bell, Navigation, TriangleAlert as AlertTriangle, Clock, CircleCheck as CheckCircle, TrendingUp, Shield, ChevronRight, Sparkles } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useDocumentStore } from '../../store/documentStore';
import { useRouteStore } from '../../store/routeStore';
import { useAlertStore } from '../../store/alertStore';
import StatCard from '../../components/ui/StatCard';
import AlertBanner from '../../components/ui/AlertBanner';
import AppCard from '../../components/ui/AppCard';
import DocumentCard from '../../components/documents/DocumentCard';
import RouteCard from '../../components/routes/RouteCard';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { useSubscription } from '../../hooks/useSubscription';
import UpgradeModal from '../../components/ui/UpgradeModal';
import FeatureGate from '../../components/ui/FeatureGate';

const QUICK_ACTIONS = [
  {
    id: 'route',
    icon: <Navigation color={Colors.orange.dark} size={22} strokeWidth={2} />,
    label: 'Iniciar ruta',
    bg: Colors.background.peach,
  },
  {
    id: 'scan',
    icon: <Camera color={Colors.status.info} size={22} strokeWidth={2} />,
    label: 'Escanear IA',
    bg: Colors.status.infoBg,
  },
  {
    id: 'signage',
    icon: <Shield color={Colors.status.success} size={22} strokeWidth={2} />,
    label: 'Validar señal.',
    bg: Colors.status.successBg,
  },
  {
    id: 'alerts',
    icon: <Bell color={Colors.status.warning} size={22} strokeWidth={2} />,
    label: 'Alertas',
    bg: Colors.status.warningBg,
    badge: undefined as number | undefined,
  },
];

export default function DashboardScreen() {
  const router = useRouter();
  const { profile, driver } = useAuthStore();
  const { documents, fetchDocuments, isLoading: docsLoading } = useDocumentStore();
  const { routes, fetchRoutes, getActiveRoute, isLoading: routesLoading } = useRouteStore();
  const { alerts, fetchAlerts, getCriticalAlerts, getUnreadCount, generateExpiryAlerts } = useAlertStore();

  const [refreshing, setRefreshing] = React.useState(false);

  useEffect(() => {
    if (driver?.id) {
      fetchDocuments(driver.id);
      fetchRoutes(driver.id);
      generateExpiryAlerts().then(() => fetchAlerts(driver.id));
    }
  }, [driver?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      driver?.id ? fetchDocuments(driver.id) : Promise.resolve(),
      driver?.id ? fetchRoutes(driver.id) : Promise.resolve(),
      driver?.id ? generateExpiryAlerts().then(() => fetchAlerts(driver!.id)) : Promise.resolve(),
    ]);
    setRefreshing(false);
  };

  const activeRoute = getActiveRoute();
  const criticalAlerts = getCriticalAlerts();
  const unreadCount = getUnreadCount();
  const firstName = profile?.fullName?.split(' ')[0] ?? 'Conductor';

  const { 
    canAccess, 
    trialActive, 
    remainingTrialDays, 
    planId,
    status: subStatus 
  } = useSubscription();

  const [showUpgrade, setShowUpgrade] = React.useState<{ visible: boolean; feature?: any }>({ visible: false });

  const statsData = [
    { label: 'Documentos', value: documents.length, icon: <FileText color={Colors.orange.dark} size={20} />, bg: Colors.background.peach },
    { label: 'Rutas activas', value: routes.filter((r) => r.status === 'active').length, icon: <Map color={Colors.status.info} size={20} />, bg: Colors.status.infoBg },
    { label: 'Completadas', value: routes.filter((r) => r.status === 'completed').length, icon: <CheckCircle color={Colors.status.success} size={20} />, bg: Colors.status.successBg },
    { label: 'Alertas', value: unreadCount, icon: <AlertTriangle color={Colors.status.warning} size={20} />, bg: Colors.status.warningBg },
  ];

  const recentDocuments = documents.slice(0, 2);

  return (
    <View style={styles.root}>
      <UpgradeModal 
        visible={showUpgrade.visible} 
        onClose={() => setShowUpgrade({ visible: false })} 
        feature={showUpgrade.feature}
        requiredPlan={showUpgrade.feature === 'vehicle_check' ? 'conductor_pro' : 'conductor'}
      />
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

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.orange.dark} />}
      >
        {trialActive && (
          <TouchableOpacity 
            style={styles.trialBanner}
            onPress={() => router.push('/profile/subscription' as any)}
          >
            <View style={styles.trialIcon}>
              <Sparkles color="#fff" size={16} />
            </View>
            <View style={styles.trialContent}>
              <Text style={styles.trialTitle}>Periodo de prueba activo</Text>
              <Text style={styles.trialSubtitle}>Te quedan {remainingTrialDays} días de acceso premium. Suscríbete para no perder nada.</Text>
            </View>
            <ChevronRight color={Colors.orange.dark} size={20} />
          </TouchableOpacity>
        )}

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
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.id}
                style={styles.quickAction}
                activeOpacity={0.85}
                onPress={() => {
                  if (action.id === 'signage') {
                    if (!canAccess('vehicle_check')) {
                      setShowUpgrade({ visible: true, feature: 'vehicle_check' });
                      return;
                    }
                    const active = getActiveRoute();
                    if (active) {
                      router.push({ pathname: '/signage/camera', params: { routeId: active.id, position: 'rear' } });
                    } else if (routes.length > 0) {
                      router.push({ pathname: '/signage/camera', params: { routeId: routes[0].id, position: 'rear' } });
                    }
                  } else if (action.id === 'route') {
                    if (!canAccess('routes')) {
                      setShowUpgrade({ visible: true, feature: 'routes' });
                      return;
                    }
                    router.push('/(tabs)/routes');
                  } else if (action.id === 'scan') {
                    if (!canAccess('documents')) {
                      setShowUpgrade({ visible: true, feature: 'documents' });
                      return;
                    }
                    router.push('/document/digitize' as any);
                  } else if (action.id === 'alerts') {
                    router.push('/profile/alerts' as any);
                  }
                }}
              >
                <View style={[styles.quickActionIcon, { backgroundColor: action.bg }]}>
                  {action.icon}
                  {action.id === 'alerts' && unreadCount > 0 && (
                    <View style={styles.actionBadge}>
                      <Text style={styles.actionBadgeText}>{unreadCount}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.quickActionLabel}>{action.label}</Text>
              </TouchableOpacity>
            ))}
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
  trialBanner: {
    margin: Spacing.base,
    marginBottom: 0,
    backgroundColor: Colors.background.white,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.orange.light,
    ...Shadow.md,
  },
  trialIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.orange.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trialContent: {
    flex: 1,
  },
  trialTitle: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  trialSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.text.secondary,
    marginTop: 2,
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
