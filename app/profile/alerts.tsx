import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Bell, BellRing, Info, AlertTriangle, RefreshCw } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import EmptyState from '../../components/ui/EmptyState';

const MOCK_ALERTS = [
  { id: '1', title: 'Certificado ADR Vencido', message: 'Tu certificado ADR caducó hace 2 meses.', type: 'urgent', date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 60).toISOString(), read: false },
  { id: '2', title: 'Nueva ruta asignada', message: 'Química Solar S.A (Madrid)', type: 'info', date: new Date(Date.now() - 1000 * 60 * 60).toISOString(), read: false },
  { id: '3', title: 'Desvío detectado', message: 'Te has desviado de la ruta obligatoria en el peaje A-3.', type: 'warning', date: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(), read: true },
];

const formatDistanceToNow = (isoString: string) => {
  const diff = Date.now() - new Date(isoString).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Hoy';
  return `Hace ${days} días`;
};

export default function AlertsScreen() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const getIcon = (type: string) => {
    switch (type) {
      case 'urgent': return <BellRing color={Colors.status.error} size={24} />;
      case 'warning': return <AlertTriangle color={Colors.status.warning} size={24} />;
      default: return <Info color={Colors.status.info} size={24} />;
    }
  };

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft color={Colors.text.primary} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Avisos y Alertas</Text>
      </SafeAreaView>

      <FlatList
        data={MOCK_ALERTS}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.scrollContent}
        renderItem={({ item }) => (
          <TouchableOpacity activeOpacity={0.7} style={[styles.alertCard, item.read ? styles.alertRead : styles.alertUnread]}>
            <View style={styles.iconBox}>{getIcon(item.type)}</View>
            <View style={styles.infoBox}>
              <View style={styles.row}>
                <Text style={[styles.title, !item.read && { fontWeight: 'bold', color: Colors.text.primary }]}>{item.title}</Text>
                {!item.read && <View style={styles.unreadDot} />}
              </View>
              <Text style={styles.message}>{item.message}</Text>
              <Text style={styles.date}>{formatDistanceToNow(item.date)}</Text>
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
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.background.cream, borderBottomWidth: 1, borderBottomColor: Colors.border.light
  },
  backBtn: { padding: Spacing.xs, marginRight: Spacing.xs },
  headerTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary },
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing['4xl'], gap: Spacing.md },
  alertCard: { flexDirection: 'row', padding: Spacing.md, backgroundColor: '#fff', borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border.light },
  alertRead: { opacity: 0.7 },
  alertUnread: { backgroundColor: Colors.background.peach, borderColor: Colors.orange.light },
  iconBox: { marginRight: Spacing.md, justifyContent: 'center' },
  infoBox: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  title: { fontSize: FontSize.base, fontWeight: FontWeight.semibold, color: Colors.text.secondary },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.orange.dark },
  message: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 4, lineHeight: 20 },
  date: { fontSize: 11, color: Colors.text.tertiary, marginTop: Spacing.sm },
});
