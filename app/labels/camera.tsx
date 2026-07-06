import React, { useRef, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ChevronLeft, Camera, Images, Zap, ZapOff } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { useLabelsDraftStore } from '../../store/labelsDraftStore';

export default function LabelsCameraScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const { setImage } = useLabelsDraftStore();

  const goToResult = (base64: string) => {
    setImage(base64);
    router.push('/labels/result');
  };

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
      goToResult(photo.base64);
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
        base64: true,
      });
      if (!result.canceled && result.assets[0]?.base64) {
        goToResult(result.assets[0].base64);
      }
    } catch {
      Alert.alert('Error', 'No se pudo cargar la imagen de la galería.');
    }
  };

  if (Platform.OS === 'web') {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Etiquetas / Señales</Text>
        </View>
        <View style={styles.webFallback}>
          <Camera color={Colors.text.tertiary} size={48} strokeWidth={1.5} />
          <Text style={styles.webFallbackTitle}>Cámara no disponible en web</Text>
          <Text style={styles.webFallbackSub}>
            Usa la app móvil para fotografiar la carta de porte.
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
          Necesitamos la cámara para leer la carta de porte e indicarte las etiquetas necesarias.
        </Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
          <Text style={styles.permBtnText}>Continuar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.galleryAlt} onPress={handlePickFromGallery}>
          <Images color={Colors.orange.dark} size={18} />
          <Text style={styles.galleryAltText}>Elegir de galería</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} />

      <SafeAreaView style={styles.overlay} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Etiquetas / Señales</Text>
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
        <Text style={styles.frameLabel}>Encuadra la señalización del vehículo</Text>
      </View>

      <SafeAreaView style={styles.bottomOverlay} edges={['bottom']}>
        <View style={styles.controls}>
          <TouchableOpacity style={styles.sideBtn} onPress={handlePickFromGallery} activeOpacity={0.8}>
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

          <View style={styles.sideBtn} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.base,
    backgroundColor: Colors.background.cream,
    padding: Spacing.xl,
  },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.45)',
    gap: Spacing.sm,
  },
  backBtn: { padding: Spacing.xs, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.15)' },
  iconBtn: { padding: Spacing.xs, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.15)' },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: FontSize.base, fontWeight: FontWeight.bold, color: '#fff' },
  frameContainer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  frameLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  bottomOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 10 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing['2xl'],
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sideBtn: { width: 64, alignItems: 'center', justifyContent: 'center', gap: 3 },
  sideBtnText: { color: '#fff', fontSize: 10, fontWeight: FontWeight.semibold },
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
  captureBtnDisabled: { opacity: 0.6 },
  captureBtnInner: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#fff' },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing['2xl'],
    gap: Spacing.base,
    backgroundColor: Colors.background.cream,
  },
  webFallbackTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center' },
  webFallbackSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  webFallbackBtn: { backgroundColor: Colors.orange.dark, borderRadius: Radius.xl, paddingHorizontal: Spacing['2xl'], paddingVertical: Spacing.md, marginTop: Spacing.sm },
  webFallbackBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.base },
  permTitle: { fontSize: FontSize.xl, fontWeight: FontWeight.bold, color: Colors.text.primary, textAlign: 'center', marginTop: Spacing.base },
  permSub: { fontSize: FontSize.base, color: Colors.text.secondary, textAlign: 'center', lineHeight: 22 },
  permBtn: { backgroundColor: Colors.orange.dark, borderRadius: Radius.xl, paddingHorizontal: Spacing['2xl'], paddingVertical: Spacing.md, marginTop: Spacing.sm },
  permBtnText: { color: '#fff', fontWeight: FontWeight.bold, fontSize: FontSize.base },
  galleryAlt: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.sm },
  galleryAltText: { color: Colors.orange.dark, fontWeight: FontWeight.semibold, fontSize: FontSize.base },
});
