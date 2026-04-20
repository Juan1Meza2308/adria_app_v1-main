import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Map, Navigation } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useRouteStore } from '../../store/routeStore';
import RouteCard from '../../components/routes/RouteCard';
import EmptyState from '../../components/ui/EmptyState';
import FeatureGate from '../../components/ui/FeatureGate';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius, Shadow } from '../../constants/theme';
import { RouteStatus } from '../../types/route';

const FILTERS: { label: string; value: 'all' | RouteStatus }[] = [
  { label: 'Todas', value: 'all' },
  { label: 'En curso', value: 'active' },
  { label: 'Planificada', value: 'planned' },
  { label: 'Completada', value: 'completed' },
  { label: 'Cancelada', value: 'cancelled' },
];

export default function RoutesScreen() {
  const router = useRouter();
  const { driver } = useAuthStore();
  const { routes, fetchRoutes, isLoading, filter, setFilter, getFilteredRoutes } = useRouteStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (driver?.id && routes.length === 0) fetchRoutes(driver.id);
  }, [driver?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (driver?.id) await fetchRoutes(driver.id);
    setRefreshing(false);
  };

  const filteredRoutes = getFilteredRoutes();
  const activeCount = routes.filter((r) => r.status === 'active').length;

  return (
    <FeatureGate feature="routes">
      <View style={styles.root}>
        <SafeAreaView edges={['top']} style={styles.header}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Rutas</Text>
              <Text style={styles.subtitle}>
                {routes.length} rutas · {activeCount} en curso
              </Text>
            </View>
            {activeCount > 0 && (
              <View style={styles.activePill}>
                <Navigation color={Colors.orange.dark} size={14} strokeWidth={2.5} />
                <Text style={styles.activePillText}>En ruta</Text>
              </View>
            )}
          </View>
        </SafeAreaView>

        <View style={styles.filtersContainer}>
          <FlatList
            data={FILTERS}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersList}
            keyExtractor={(item) => item.value}
            renderItem={({ item }) => {
              const count = item.value === 'all' ? routes.length : routes.filter((r) => r.status === item.value).length;
              return (
                <TouchableOpacity
                  style={[styles.filterChip, filter === item.value && styles.filterChipActive]}
                  onPress={() => setFilter(item.value)}
                >
                  <Text style={[styles.filterLabel, filter === item.value && styles.filterLabelActive]}>
                    {item.label}
                  </Text>
                  {count > 0 && (
                    <View style={[styles.countBadge, filter === item.value && styles.countBadgeActive]}>
                      <Text style={[styles.countText, filter === item.value && styles.countTextActive]}>{count}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            }}
          />
        </View>

        <FlatList
          data={filteredRoutes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.orange.dark} />}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.sm }} />}
          renderItem={({ item }) => (
            <RouteCard
              route={item}
              onPress={() => router.push(`/route/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<Map color={Colors.orange.dark} size={32} />}
              title="Sin rutas"
              message="No tienes rutas asignadas todavía."
            />
          }
        />
      </View>
    </FeatureGate>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background.cream,
  },
  header: {
    backgroundColor: Colors.background.cream,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
    paddingBottom: Spacing.md,
    ...Shadow.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
  },
  title: {
    fontSize: FontSize['2xl'],
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  subtitle: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.background.peach,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.orange.light,
  },
  activePillText: {
    fontSize: FontSize.sm,
    color: Colors.orange.dark,
    fontWeight: FontWeight.bold,
  },
  filtersContainer: {
    backgroundColor: Colors.background.cream,
    paddingVertical: Spacing.sm,
  },
  filtersList: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.background.white,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  filterChipActive: {
    backgroundColor: Colors.background.peach,
    borderColor: Colors.orange.dark,
  },
  filterLabel: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
    fontWeight: FontWeight.medium,
  },
  filterLabelActive: {
    color: Colors.orange.dark,
    fontWeight: FontWeight.semibold,
  },
  countBadge: {
    backgroundColor: Colors.border.light,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countBadgeActive: {
    backgroundColor: Colors.orange.light,
  },
  countText: {
    fontSize: 10,
    color: Colors.text.secondary,
    fontWeight: FontWeight.semibold,
  },
  countTextActive: {
    color: Colors.orange.dark,
  },
  listContent: {
    padding: Spacing.base,
    paddingBottom: Spacing['4xl'],
    flexGrow: 1,
  },
});
