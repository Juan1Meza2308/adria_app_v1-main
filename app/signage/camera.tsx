import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { ChevronLeft, Camera, RotateCcw, Zap, ZapOff } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { SignagePosition } from '../../types/signage';

const POSITION_LABELS: Record<SignagePosition, string> = {
  front: 'Panel frontal',
  rear: 'Panel trasero',
  left_side: 'Lateral izquierdo',
  right_side: 'Lateral derecho',
};

const POSITION_HINTS: Record<SignagePosition, string> = {
  front: 'Apunta al panel naranja frontal del vehículo. No deben verse rombos.',
  rear: 'Captura el panel trasero completo con el número de peligro, número ONU y rombo(s).',
  left_side: 'Captura el lateral izquierdo completo con panel naranja y rombos (solo cisternas).',
  right_side: 'Captura el lateral derecho completo con panel naranja y rombos (solo cisternas).',
};

export default function SignageCameraScreen() {
  const router = useRouter();
  const { routeId, position } = useLocalSearchParams<{ routeId: string; position: SignagePosition }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  const currentPosition: SignagePosition = (position as SignagePosition) ?? 'rear';

  const handleCapture = async () => {
    if (!cameraRef.current || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: true,
        exif: false,
      });
      if (!photo?.base64) throw new Error('No se pudo capturar la imagen');
      router.push({
        pathname: '/signage/result',
        params: {
          routeId,
          position: currentPosition,
          imageBase64: photo.base64,
        },
      });
    } catch {
      setCapturing(false);
    }
  };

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
          <Text style={styles.permBtnText}>Conceder acceso</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.permCancelBtn} onPress={() => router.back()}>
          <Text style={styles.permCancelText}>Cancelar</Text>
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
            <Text style={styles.headerTitle}>{POSITION_LABELS[currentPosition]}</Text>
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
        <Text style={styles.frameLabel}>{POSITION_LABELS[currentPosition]}</Text>
      </View>

      <SafeAreaView style={styles.bottomOverlay} edges={['bottom']}>
        <View style={styles.hintBox}>
          <Text style={styles.hintText}>{POSITION_HINTS[currentPosition]}</Text>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.flipBtn}
            onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
            activeOpacity={0.8}
          >
            <RotateCcw color="#fff" size={22} strokeWidth={2} />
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

          <View style={styles.flipBtn} />
        </View>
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
    paddingBottom: Spacing.xl,
    paddingTop: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  flipBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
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
  permCancelBtn: {
    paddingVertical: Spacing.sm,
  },
  permCancelText: {
    color: Colors.text.secondary,
    fontSize: FontSize.base,
  },
});
