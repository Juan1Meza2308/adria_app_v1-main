import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { WifiOff, CloudOff, RefreshCw } from 'lucide-react-native';
import { useConnectivityStore } from '../../store/connectivityStore';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';

/**
 * Banner sutil que muestra estado offline + operaciones pendientes de sincronizar.
 * No ocupa espacio si está online y sin cola pendiente.
 */
export default function OfflineBanner() {
  const { isOnline, pendingOps, isSyncing, forceSync } = useConnectivityStore();

  if (isOnline && pendingOps === 0) return null;

  return (
    <View
      style={[
        styles.root,
        !isOnline ? styles.offlineBg : styles.pendingBg,
      ]}
    >
      {!isOnline ? (
        <>
          <WifiOff color={Colors.status.error} size={14} />
          <Text style={styles.text}>Sin conexión — los cambios se sincronizarán al reconectar.</Text>
        </>
      ) : (
        <>
          <CloudOff color={Colors.status.warning} size={14} />
          <Text style={styles.text}>
            {pendingOps} operación{pendingOps !== 1 ? 'es' : ''} pendiente{pendingOps !== 1 ? 's' : ''} de sincronizar
          </Text>
          <TouchableOpacity onPress={forceSync} style={styles.syncBtn} disabled={isSyncing}>
            {isSyncing ? (
              <ActivityIndicator color={Colors.orange.dark} size={12} />
            ) : (
              <RefreshCw color={Colors.orange.dark} size={12} />
            )}
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
  offlineBg: {
    backgroundColor: Colors.status.errorBg,
    borderBottomColor: `${Colors.status.error}44`,
  },
  pendingBg: {
    backgroundColor: Colors.status.warningBg,
    borderBottomColor: `${Colors.status.warning}44`,
  },
  text: { flex: 1, fontSize: FontSize.xs, color: Colors.text.primary, fontWeight: FontWeight.medium },
  syncBtn: { padding: Spacing.xs, borderRadius: Radius.sm },
});
