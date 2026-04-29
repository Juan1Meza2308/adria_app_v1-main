/**
 * QR Scan screen — usa expo-camera con barcode scanning habilitado.
 * Al detectar un QR válido, navega a `/verify/[code]`.
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { ChevronLeft, QrCode, Settings, Flashlight, FlashlightOff } from 'lucide-react-native';
import { Colors } from '../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../constants/theme';

export default function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [torch, setTorch] = useState(false);
  const lastScanRef = useRef<string | null>(null);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  const handleBarcode = ({ data, type }: { data: string; type: string }) => {
    if (scanned) return;
    if (!data || data === lastScanRef.current) return;

    lastScanRef.current = data;
    setScanned(true);

    // Si es una URL /verify/..., extraer el código; si es texto plano ADRIA-xxx, usar directo.
    let code = data.trim();
    const verifyUrlMatch = code.match(/\/verify\/([^/?#]+)/);
    if (verifyUrlMatch) code = decodeURIComponent(verifyUrlMatch[1]);

    router.replace(`/verify/${encodeURIComponent(code)}`);
  };

  if (!permission) {
    return (
      <SafeAreaView style={styles.centerRoot}>
        <ActivityIndicator color={Colors.orange.dark} />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.centerRoot} edges={['top', 'bottom']}>
        <QrCode color={Colors.orange.dark} size={64} strokeWidth={1.5} />
        <Text style={styles.permTitle}>Permiso de cámara requerido</Text>
        <Text style={styles.permSubtitle}>
          Necesitamos acceso a la cámara para escanear códigos QR de documentos ADR.
        </Text>
        {permission.canAskAgain ? (
          <TouchableOpacity style={styles.primaryBtn} onPress={requestPermission}>
            <Text style={styles.primaryBtnText}>Conceder permiso</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => Linking.openSettings()}
          >
            <Settings color="#fff" size={16} />
            <Text style={styles.primaryBtnText}>Abrir ajustes</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => router.back()} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Cancelar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={scanned ? undefined : handleBarcode}
      />

      {/* Overlay con marco de escaneo */}
      <View style={styles.overlay}>
        <View style={styles.overlayTop} />
        <View style={styles.overlayMiddle}>
          <View style={styles.overlaySide} />
          <View style={styles.scanFrame}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <View style={styles.overlaySide} />
        </View>
        <View style={styles.overlayBottom}>
          <Text style={styles.hintText}>Apunta al código QR del documento</Text>
        </View>
      </View>

      <SafeAreaView style={styles.headerSafe} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} hitSlop={10}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Escanear QR</Text>
          <TouchableOpacity onPress={() => setTorch((t) => !t)} style={styles.iconBtn} hitSlop={10}>
            {torch ? (
              <FlashlightOff color="#fff" size={22} />
            ) : (
              <Flashlight color="#fff" size={22} />
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const SCAN_SIZE = 260;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  centerRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
    backgroundColor: Colors.background.cream,
  },
  permTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center' },
  permSubtitle: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', marginBottom: Spacing.md },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.orange.dark,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.xl,
  },
  primaryBtnText: { color: '#fff', fontSize: FontSize.base, fontWeight: FontWeight.bold },
  secondaryBtn: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl },
  secondaryBtnText: { color: Colors.text.secondary, fontSize: FontSize.base },
  overlay: { ...StyleSheet.absoluteFillObject },
  overlayTop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  overlayMiddle: { flexDirection: 'row', height: SCAN_SIZE },
  overlaySide: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  overlayBottom: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', paddingTop: Spacing.xl },
  scanFrame: { width: SCAN_SIZE, height: SCAN_SIZE, position: 'relative' },
  corner: { position: 'absolute', width: 32, height: 32, borderColor: '#fff', borderWidth: 3 },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 6 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 6 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 6 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 6 },
  hintText: { color: '#fff', fontSize: FontSize.base, fontWeight: FontWeight.medium },
  headerSafe: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  headerTitle: { color: '#fff', fontSize: FontSize.lg, fontWeight: FontWeight.bold },
  iconBtn: { padding: Spacing.xs },
});
