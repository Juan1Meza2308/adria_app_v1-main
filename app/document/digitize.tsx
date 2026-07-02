import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  ChevronLeft,
  Camera,
  Zap,
  ZapOff,
  FileText,
  Image as ImageIcon,
  Check,
  X,
  Plus,
} from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { useDigitizationDraft } from '../../store/digitizationDraftStore';

const MAX_PAGES = 10;

// Ancho máximo al que se reescala cada página antes de enviarla. 2000px es
// suficiente para el OCR de la IA y reduce mucho el peso: así varias páginas
// (hasta 4+) caben en una sola llamada callable, cuyo límite es ~10 MB. Sin
// esto, 4 fotos a resolución completa pueden superar el límite y hacer que la
// extracción falle o pierda páginas (BUG-APP-03).
const MAX_IMAGE_WIDTH = 2000;

/**
 * Reescala y comprime una imagen (por URI) a JPEG y devuelve su base64.
 * Si la manipulación falla, cae al base64 original recibido para no romper la
 * captura. Devuelve null si no hay ninguna imagen utilizable.
 */
async function compressToBase64(
  uri: string,
  fallbackB64?: string | null,
): Promise<string | null> {
  try {
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: MAX_IMAGE_WIDTH } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    return result.base64 ?? fallbackB64 ?? null;
  } catch (e) {
    console.warn('[digitize] compresión falló, se usa la imagen original:', e);
    return fallbackB64 ?? null;
  }
}

export default function DigitizeCameraScreen() {
  const router = useRouter();
  const { documentId } = useLocalSearchParams<{ documentId?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  // expo-camera `zoom` va de 0 a 1. En iPhones multi-lente:
  //   - 0       → ultra wide (0.5×) — campo muy abierto, distorsiona documentos
  //   - ~0.02   → wide principal (1×) — lente "normal", lo que esperamos por defecto
  //   - ~0.1    → tele (2×) — útil para acercarse al documento
  // Estos valores son aproximados; pueden variar entre modelos.
  const ZOOM_LEVELS = Platform.OS === 'ios'
    ? [{ label: '0.5×', value: 0 }, { label: '1×', value: 0.02 }, { label: '2×', value: 0.1 }]
    : [{ label: '1×', value: 0 }, { label: '2×', value: 0.3 }];
  const DEFAULT_ZOOM_IDX = Platform.OS === 'ios' ? 1 : 0; // 1× por defecto
  const [zoomIdx, setZoomIdx] = useState(DEFAULT_ZOOM_IDX);
  const cameraRef = useRef<CameraView>(null);

  const { pages, addPage, removePage, setPages, reset } = useDigitizationDraft();

  // Al entrar a la pantalla empezamos con un draft limpio para no arrastrar páginas
  // de una digitalización anterior abandonada.
  useEffect(() => {
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePickFromGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        allowsMultipleSelection: true,
        selectionLimit: MAX_PAGES - pages.length,
      });

      if (!result.canceled && result.assets.length > 0) {
        // Comprimimos cada página antes de guardarla para no exceder el límite
        // de payload del callable cuando el conductor sube varias hojas.
        for (const asset of result.assets) {
          if (!asset.uri) continue;
          const b64 = await compressToBase64(asset.uri, asset.base64);
          if (b64) addPage(b64);
        }
      }
    } catch {
      Alert.alert('Error', 'No se pudo cargar la imagen de la galería');
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current || capturing) return;
    if (pages.length >= MAX_PAGES) {
      Alert.alert('Límite alcanzado', `Máximo ${MAX_PAGES} páginas por documento.`);
      return;
    }
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        exif: false,
      });
      if (!photo?.uri) throw new Error('La cámara devolvió una imagen vacía.');

      // Reescalamos/comprimimos antes de guardar para que varias páginas
      // quepan en una sola llamada de extracción (límite ~10 MB).
      const b64 = await compressToBase64(photo.uri);
      if (!b64) throw new Error('No se pudo procesar la imagen capturada.');

      addPage(b64);
    } catch (err: any) {
      console.error('[digitize] capture error:', err);
      Alert.alert(
        'No se pudo capturar',
        err?.message ?? 'Intenta de nuevo o sube una foto desde la galería.',
        [
          { text: 'Subir de galería', onPress: handlePickFromGallery },
          { text: 'Reintentar' },
        ],
      );
    } finally {
      setCapturing(false);
    }
  };

  const handleContinue = () => {
    if (pages.length === 0) return;
    // Las páginas ya están en el draft store; solo necesitamos marcar el documentId.
    setPages(pages, documentId);
    router.push({
      pathname: '/document/digitize-review' as any,
      params: { documentId },
    });
  };

  if (Platform.OS === 'web') {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Escanear Documento</Text>
        </View>
        <View style={styles.webFallback}>
          <Camera color={Colors.text.tertiary} size={48} strokeWidth={1.5} />
          <Text style={styles.webFallbackTitle}>Cámara no disponible en web</Text>
          <Text style={styles.webFallbackSub}>
            Esta función requiere la aplicación móvil para acceder a la cámara del dispositivo.
          </Text>
          <TouchableOpacity style={styles.webFallbackBtn} onPress={() => router.back()}>
            <Text style={styles.webFallbackBtnText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (!permission) {
    return (
      <View style={[styles.root, styles.centered]}>
        <ActivityIndicator color={Colors.orange.dark} size="large" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.root, styles.centered]} edges={['top', 'bottom']}>
        <Camera color={Colors.text.tertiary} size={48} strokeWidth={1.5} />
        <Text style={styles.permTitle}>Acceso a cámara requerido</Text>
        <Text style={styles.permSub}>
          Necesitamos acceso a tu cámara para digitalizar documentos de transporte.
        </Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Conceder acceso</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.permCancelBtn} onPress={() => router.back()}>
          <Text style={styles.permCancelText}>Cancelar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const hasPages = pages.length > 0;

  return (
    <View style={styles.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        zoom={ZOOM_LEVELS[zoomIdx].value}
      />

      <SafeAreaView style={styles.overlay} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>
              {hasPages
                ? `Página ${pages.length + 1}${pages.length >= MAX_PAGES ? ` (máx ${MAX_PAGES})` : ''}`
                : 'Digitalizar documento'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setTorch(!torch)} style={styles.iconBtn}>
            {torch ? (
              <Zap color="#FFD700" size={22} strokeWidth={2} />
            ) : (
              <ZapOff color="rgba(255,255,255,0.7)" size={22} strokeWidth={2} />
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View style={styles.frameContainer} pointerEvents="none">
        <View style={styles.frame}>
          <View style={[styles.frameCorner, styles.topLeft]} />
          <View style={[styles.frameCorner, styles.topRight]} />
          <View style={[styles.frameCorner, styles.bottomLeft]} />
          <View style={[styles.frameCorner, styles.bottomRight]} />
        </View>
      </View>

      <SafeAreaView style={styles.bottomOverlay} edges={['bottom']}>
        {/* Selector de lente / zoom estilo iOS */}
        <View style={styles.zoomRow}>
          {ZOOM_LEVELS.map((z, i) => {
            const active = i === zoomIdx;
            return (
              <TouchableOpacity
                key={z.label}
                onPress={() => setZoomIdx(i)}
                style={[styles.zoomChip, active && styles.zoomChipActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.zoomChipText, active && styles.zoomChipTextActive]}>
                  {z.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.hintBox}>
          <FileText color="rgba(255,255,255,0.9)" size={16} />
          <Text style={styles.hintText}>
            {hasPages
              ? `${pages.length} página${pages.length > 1 ? 's' : ''} capturada${pages.length > 1 ? 's' : ''}. Añade más o toca "Continuar".`
              : 'Alinea la hoja completa dentro del marco.'}
          </Text>
        </View>

        {/* THUMBNAILS STRIP */}
        {hasPages && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.thumbsStrip}
            contentContainerStyle={styles.thumbsContent}
          >
            {pages.map((b64, i) => (
              <View key={i} style={styles.thumbWrap}>
                <Image source={{ uri: `data:image/jpeg;base64,${b64}` }} style={styles.thumb} />
                <Text style={styles.thumbPageNum}>{i + 1}</Text>
                <TouchableOpacity
                  style={styles.thumbRemove}
                  onPress={() => removePage(i)}
                  hitSlop={6}
                >
                  <X color="#fff" size={12} strokeWidth={3} />
                </TouchableOpacity>
              </View>
            ))}
            {pages.length < MAX_PAGES && (
              <View style={[styles.thumbWrap, styles.thumbAddPlaceholder]}>
                <Plus color="rgba(255,255,255,0.6)" size={20} />
              </View>
            )}
          </ScrollView>
        )}

        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.sideBtn}
            onPress={handlePickFromGallery}
            activeOpacity={0.8}
            disabled={pages.length >= MAX_PAGES}
          >
            <ImageIcon
              color={pages.length >= MAX_PAGES ? 'rgba(255,255,255,0.3)' : '#fff'}
              size={20}
              strokeWidth={2}
            />
            <Text
              style={[
                styles.sideBtnLabel,
                pages.length >= MAX_PAGES && { color: 'rgba(255,255,255,0.3)' },
              ]}
            >
              Galería
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.captureBtn,
              (capturing || pages.length >= MAX_PAGES) && styles.captureBtnDisabled,
            ]}
            onPress={handleCapture}
            activeOpacity={0.85}
            disabled={capturing || pages.length >= MAX_PAGES}
          >
            {capturing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <View style={styles.captureBtnInner} />
            )}
          </TouchableOpacity>

          {hasPages ? (
            <TouchableOpacity
              style={styles.continueBtn}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Check color="#fff" size={20} strokeWidth={3} />
              <Text style={styles.continueBtnLabel}>Continuar</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.sideBtn} />
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: Spacing.base, backgroundColor: Colors.background.cream, padding: Spacing.xl },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: 'rgba(0,0,0,0.45)', gap: Spacing.sm },
  backBtn: { padding: Spacing.xs, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.15)' },
  iconBtn: { padding: Spacing.xs, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.15)' },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: '#fff' },
  frameContainer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  frame: { width: '80%', height: '60%', position: 'relative' },
  frameCorner: { position: 'absolute', width: 40, height: 40, borderColor: Colors.orange.base, borderWidth: 4 },
  topLeft: { top: 0, left: 0, borderBottomWidth: 0, borderRightWidth: 0, borderTopLeftRadius: 10 },
  topRight: { top: 0, right: 0, borderBottomWidth: 0, borderLeftWidth: 0, borderTopRightRadius: 10 },
  bottomLeft: { bottom: 0, left: 0, borderTopWidth: 0, borderRightWidth: 0, borderBottomLeftRadius: 10 },
  bottomRight: { bottom: 0, right: 0, borderTopWidth: 0, borderLeftWidth: 0, borderBottomRightRadius: 10 },
  bottomOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 10 },
  zoomRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: Radius.full,
    padding: 4,
    gap: 4,
    marginBottom: Spacing.sm,
  },
  zoomChip: {
    minWidth: 44,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomChipActive: {
    backgroundColor: Colors.orange.dark,
  },
  zoomChipText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: FontSize.xs,
    fontWeight: FontWeight.bold,
  },
  zoomChipTextActive: {
    color: '#fff',
  },
  hintBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, marginHorizontal: Spacing.xl, marginBottom: Spacing.sm, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: Radius.lg, padding: Spacing.sm },
  hintText: { color: 'rgba(255,255,255,0.9)', fontSize: FontSize.sm, textAlign: 'center' },

  thumbsStrip: { marginHorizontal: Spacing.base, marginBottom: Spacing.sm, maxHeight: 88 },
  thumbsContent: { gap: Spacing.sm, paddingHorizontal: Spacing.sm, alignItems: 'center' },
  thumbWrap: {
    position: 'relative',
    width: 64,
    height: 80,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  thumb: { width: '100%', height: '100%' },
  thumbPageNum: {
    position: 'absolute',
    top: 2,
    left: 4,
    color: '#fff',
    fontSize: 10,
    fontWeight: FontWeight.bold,
    textShadowColor: '#000',
    textShadowRadius: 2,
  },
  thumbRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbAddPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.3)',
  },

  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing['2xl'], paddingBottom: Spacing.xl, paddingTop: Spacing.md, backgroundColor: 'rgba(0,0,0,0.5)' },
  flipBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  sideBtn: { width: 72, alignItems: 'center', justifyContent: 'center', gap: 4 },
  sideBtnLabel: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.medium },
  continueBtn: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.lg,
  },
  continueBtnLabel: { color: '#fff', fontSize: FontSize.xs, fontWeight: FontWeight.bold },
  captureBtn: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  captureBtnDisabled: { opacity: 0.4 },
  captureBtnInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff' },
  webFallback: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing['2xl'], gap: Spacing.base, backgroundColor: Colors.background.cream },
  webFallbackTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center' },
  webFallbackSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  webFallbackBtn: { backgroundColor: Colors.orange.dark, borderRadius: Radius.xl, paddingHorizontal: Spacing['2xl'], paddingVertical: Spacing.md, marginTop: Spacing.sm },
  webFallbackBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.base },
  permTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.base },
  permSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  permBtn: { backgroundColor: Colors.orange.dark, borderRadius: Radius.xl, paddingHorizontal: Spacing['2xl'], paddingVertical: Spacing.md, marginTop: Spacing.sm },
  permBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.base },
  permCancelBtn: { paddingVertical: Spacing.sm },
  permCancelText: { color: Colors.text.secondary, fontSize: FontSize.base },
});
