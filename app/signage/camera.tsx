import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { ChevronLeft, Camera, RotateCcw, Zap, ZapOff, Images, Check } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { SignagePosition, SIGNAGE_POSITIONS } from '../../types/signage';
import { useSignageDraftStore } from '../../store/signageDraftStore';

// Ancho máximo al que se reescala cada foto antes de enviarla a la IA. Sin esto,
// fotos a resolución completa de cámara pueden pesar varios MB en base64, lo que
// hace que el análisis tarde más de lo que el cliente espera y falle (mismo bug
// que BUG-APP-03 en digitalización de documentos).
const MAX_IMAGE_WIDTH = 2000;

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
    console.warn('[signage/camera] compresión falló, se usa la imagen original:', e);
    return fallbackB64 ?? null;
  }
}

const POSITION_LABELS: Record<SignagePosition, string> = {
  front: 'Panel frontal',
  rear: 'Panel trasero',
  left_side: 'Lateral izquierdo',
  right_side: 'Lateral derecho',
};

const POSITION_SHORT: Record<SignagePosition, string> = {
  front: 'Delantera',
  left_side: 'Lateral izq.',
  right_side: 'Lateral der.',
  rear: 'Trasera',
};

const POSITION_HINTS: Record<SignagePosition, string> = {
  front: 'Apunta al panel naranja frontal del vehículo.',
  rear: 'Captura el panel trasero con número de peligro, número ONU y rombo(s).',
  left_side: 'Captura el lateral izquierdo completo con panel y rombos.',
  right_side: 'Captura el lateral derecho completo con panel y rombos.',
};

export default function SignageCameraScreen() {
  const router = useRouter();
  const { routeId } = useLocalSearchParams<{ routeId: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [active, setActive] = useState<SignagePosition>('front');
  const cameraRef = useRef<CameraView>(null);

  const { photos, setRoute, setPhoto, count } = useSignageDraftStore();
  const total = count();

  useEffect(() => {
    if (routeId) setRoute(routeId);
  }, [routeId, setRoute]);

  // Avanza a la siguiente posición sin foto (si la hay).
  const advance = (just: SignagePosition) => {
    const next = SIGNAGE_POSITIONS.find((p) => p !== just && !photos[p]);
    if (next) setActive(next);
  };

  const handleCapture = async () => {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        exif: false,
      });
      if (!photo?.uri) throw new Error('No se pudo capturar la imagen');
      const b64 = await compressToBase64(photo.uri);
      if (!b64) throw new Error('No se pudo procesar la imagen capturada.');
      setPhoto(active, b64);
      advance(active);
    } catch {
      Alert.alert('Error', 'No se pudo capturar la imagen.');
    } finally {
      setCapturing(false);
    }
  };

  const handlePickFromGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        const b64 = await compressToBase64(result.assets[0].uri, result.assets[0].base64);
        if (b64) {
          setPhoto(active, b64);
          advance(active);
        }
      }
    } catch {
      Alert.alert('Error', 'No se pudo cargar la imagen de la galería.');
    }
  };

  const handleAnalyze = () => {
    if (total < 4) return;
    router.push({ pathname: '/signage/result', params: { routeId } });
  };

  const PositionSelector = () => (
    <View style={styles.slotRow}>
      {SIGNAGE_POSITIONS.map((p) => {
        const done = !!photos[p];
        const isActive = p === active;
        return (
          <TouchableOpacity
            key={p}
            style={[styles.slot, isActive && styles.slotActive, done && styles.slotDone]}
            onPress={() => setActive(p)}
            activeOpacity={0.8}
          >
            {done ? (
              <Check color="#fff" size={14} strokeWidth={3} />
            ) : (
              <Text style={[styles.slotNum, isActive && styles.slotNumActive]}>
                {SIGNAGE_POSITIONS.indexOf(p) + 1}
              </Text>
            )}
            <Text style={[styles.slotLabel, isActive && styles.slotLabelActive]}>
              {POSITION_SHORT[p]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  if (Platform.OS === 'web') {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Validar señalización ADR</Text>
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
          Necesitamos acceso a tu cámara para validar la señalización ADR del vehículo.
        </Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Continuar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        enableTorch={torch}
      />

      <SafeAreaView style={styles.overlay} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>{POSITION_LABELS[active]}</Text>
            <Text style={styles.headerSub}>Fotos: {total}/4</Text>
          </View>
          <TouchableOpacity onPress={() => setTorch(!torch)} style={styles.iconBtn}>
            {torch ? (
              <Zap color="#FFD700" size={22} strokeWidth={2} />
            ) : (
              <ZapOff color="rgba(255,255,255,0.7)" size={22} strokeWidth={2} />
            )}
          </TouchableOpacity>
        </View>
        <PositionSelector />
      </SafeAreaView>

      <View style={styles.frameContainer} pointerEvents="none">
        <View style={styles.frame}>
          <View style={[styles.frameCorner, styles.topLeft]} />
          <View style={[styles.frameCorner, styles.topRight]} />
          <View style={[styles.frameCorner, styles.bottomLeft]} />
          <View style={[styles.frameCorner, styles.bottomRight]} />
        </View>
        <Text style={styles.frameLabel}>{POSITION_LABELS[active]}</Text>
      </View>

      <SafeAreaView style={styles.bottomOverlay} edges={['bottom']}>
        <View style={styles.hintBox}>
          <Text style={styles.hintText}>{POSITION_HINTS[active]}</Text>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.sideBtn}
            onPress={handlePickFromGallery}
            activeOpacity={0.8}
          >
            <Images color="#fff" size={22} strokeWidth={2} />
            <Text style={styles.sideBtnText}>Galería</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.captureBtn, capturing && styles.captureBtnDisabled]}
            onPress={handleCapture}
            activeOpacity={0.85}
            disabled={capturing}
          >
            {capturing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <View style={styles.captureBtnInner} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sideBtn}
            onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
            activeOpacity={0.8}
          >
            <RotateCcw color="#fff" size={22} strokeWidth={2} />
            <Text style={styles.sideBtnText}>Girar</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.analyzeBtn, total < 4 && styles.analyzeBtnDisabled]}
          onPress={handleAnalyze}
          activeOpacity={0.85}
          disabled={total < 4}
        >
          <Text style={styles.analyzeBtnText}>
            {total < 4 ? `Captura las 4 fotos (${total}/4)` : 'Analizar señalización'}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.base,
    backgroundColor: Colors.background.cream,
    padding: Spacing.xl,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.45)',
    gap: Spacing.sm,
  },
  backBtn: {
    padding: Spacing.xs,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  iconBtn: {
    padding: Spacing.xs,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FontSize.base,
    fontWeight: FontWeight.bold,
    color: '#fff',
  },
  headerSub: {
    fontSize: FontSize.xs,
    color: 'rgba(255,255,255,0.7)',
  },
  slotRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  slot: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  slotActive: {
    borderColor: Colors.orange.base,
    backgroundColor: 'rgba(255,145,71,0.25)',
  },
  slotDone: {
    backgroundColor: 'rgba(52,199,89,0.35)',
  },
  slotNum: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.bold,
    width: 14,
    height: 14,
    textAlign: 'center',
  },
  slotNumActive: {
    color: '#fff',
  },
  slotLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: FontWeight.semibold,
  },
  slotLabelActive: {
    color: '#fff',
  },
  frameContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  frame: {
    width: 300,
    height: 200,
    position: 'relative',
  },
  frameCorner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#fff',
    borderWidth: 3,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderBottomWidth: 0,
    borderRightWidth: 0,
    borderTopLeftRadius: 4,
  },
  topRight: {
    top: 0,
    right: 0,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderTopRightRadius: 4,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderTopWidth: 0,
    borderRightWidth: 0,
    borderBottomLeftRadius: 4,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderTopWidth: 0,
    borderLeftWidth: 0,
    borderBottomRightRadius: 4,
  },
  frameLabel: {
    marginTop: Spacing.md,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.8)',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  hintBox: {
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.base,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  hintText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: FontSize.sm,
    textAlign: 'center',
    lineHeight: 18,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing['2xl'],
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sideBtn: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  sideBtnText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: FontWeight.semibold,
  },
  captureBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  captureBtnDisabled: {
    opacity: 0.6,
  },
  captureBtnInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#fff',
  },
  analyzeBtn: {
    backgroundColor: Colors.orange.dark,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyzeBtnDisabled: {
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  analyzeBtnText: {
    color: '#fff',
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing['2xl'],
    gap: Spacing.base,
    backgroundColor: Colors.background.cream,
  },
  webFallbackTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  webFallbackSub: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  webFallbackBtn: {
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
  },
  webFallbackBtnText: {
    color: '#fff',
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
  permTitle: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    textAlign: 'center',
    marginTop: Spacing.base,
  },
  permSub: {
    fontSize: FontSize.base,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  permBtn: {
    backgroundColor: Colors.orange.dark,
    borderRadius: Radius.xl,
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.md,
    marginTop: Spacing.sm,
  },
  permBtnText: {
    color: '#fff',
    fontWeight: FontWeight.bold,
    fontSize: FontSize.base,
  },
});
