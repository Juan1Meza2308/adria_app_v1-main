import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Bell, BellRing, Info, AlertTriangle, CheckCheck } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { useAlertStore } from '../../store/alertStore';
import { useAuthStore } from '../../store/authStore';
import EmptyState from '../../components/ui/EmptyState';
import { Alert as AppAlert } from '../../types/alert';

const formatDistanceToNow = (isoString: string) => {
  const diff = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  if (minutes < 1) return 'Ahora mismo';
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Ayer';
  return `Hace ${days} días`;
};

export default function AlertsScreen() {
  const router = useRouter();
  const { driver } = useAuthStore();
  const { alerts, isLoading, fetchAlerts, markAsRead, markAllAsRead, generateExpiryAlerts } = useAlertStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (driver?.id) {
      generateExpiryAlerts().then(() => fetchAlerts(driver.id));
    }
  }, [driver?.id]);

  const onRefresh = async () => {
    setRefreshing(true);
    if (driver?.id) {
      await generateExpiryAlerts();
      await fetchAlerts(driver.id);
    }
    setRefreshing(false);
  };

  const handlePressAlert = async (alert: AppAlert) => {
    if (!alert.isRead) {
      await markAsRead(alert.id);
    }
    // Optional: navigate to related entity
    if (alert.relatedDocId) {
      router.push(`/document/${alert.relatedDocId}` as any);
    } else if (alert.relatedRouteId) {
      router.push(`/route/${alert.relatedRouteId}` as any);
    }
  };

  const handleMarkAllRead = async () => {
    if (driver?.id) await markAllAsRead(driver.id);
  };

  const unreadCount = alerts.filter((a) => !a.isRead).length;

  const getIcon = (type: string, priority: string) => {
    if (priority === 'critical') return <BellRing color={Colors.status.error} size={24} />;
    if (priority === 'high') return <AlertTriangle color={Colors.status.warning} size={24} />;
    if (type === 'route_deviation') return <AlertTriangle color={Colors.status.warning} size={24} />;
    return <Info color={Colors.status.info} size={24} />;
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Avisos y Alertas</Text>
        <View style={{ flex: 1 }} />
        {unreadCount > 0 && (
          <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
            <CheckCheck color={Colors.orange.dark} size={18} />
            <Text style={styles.markAllText}>Leer todas</Text>
          </TouchableOpacity>
        )}
      </SafeAreaView>

      <FlatList
        data={alerts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.orange.dark} />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.alertCard, item.isRead ? styles.alertRead : styles.alertUnread]}
            onPress={() => handlePressAlert(item)}
          >
            <View style={styles.iconBox}>{getIcon(item.type, item.priority)}</View>
            <View style={styles.infoBox}>
              <View style={styles.row}>
                <Text
                  style={[styles.title, !item.isRead && { fontWeight: 'bold', color: Colors.text.primary }]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                {!item.isRead && <View style={styles.unreadDot} />}
              </View>
              <Text style={styles.message} numberOfLines={2}>
                {item.message}
              </Text>
              <Text style={styles.date}>{formatDistanceToNow(item.createdAt)}</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<Bell color={Colors.orange.dark} size={32} />}
            title="Todo al día"
            message="No tienes alertas ni notificaciones pendientes."
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background.cream },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  markAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  markAllText: { fontSize: FontSize.sm, color: Colors.orange.dark, fontWeight: FontWeight.semibold },
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing['4xl'], gap: Spacing.md, flexGrow: 1 },
  alertCard: {
    flexDirection: 'row',
    padding: Spacing.md,
    backgroundColor: '#fff',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  alertRead: { opacity: 0.65 },
  alertUnread: { backgroundColor: Colors.background.peach, borderColor: Colors.orange.light },
  iconBox: { marginRight: Spacing.md, justifyContent: 'center' },
  infoBox: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  title: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.text.secondary, flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.orange.dark, marginLeft: 8 },
  message: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 4, lineHeight: 20 },
  date: { fontSize: 11, color: Colors.text.tertiary, marginTop: Spacing.sm },
});
