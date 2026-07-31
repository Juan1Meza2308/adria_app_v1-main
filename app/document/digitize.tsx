import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ChevronLeft, Camera, Zap, ZapOff, FileText, Image as ImageIcon, Trash2, Check } from 'lucide-react-native';
import { Colors } from '../../constants/colors';
import { FontSize, FontWeight, Spacing, Radius } from '../../constants/theme';
import { firebaseStorage } from '../../lib/firebase';

const MAX_PHOTOS = 10;

export default function DigitizeCameraScreen() {
  const router = useRouter();
  const { documentId } = useLocalSearchParams<{ documentId?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  const addPhoto = (base64: string) => {
    if (photos.length >= MAX_PHOTOS) {
      Alert.alert('Límite alcanzado', `Máximo ${MAX_PHOTOS} fotos por documento.`);
      return;
    }
    setPhotos((prev) => [...prev, base64]);
  };

  const removePhoto = (index: number) => {
    Alert.alert('Eliminar foto', '¿Eliminar esta foto?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => setPhotos((prev) => prev.filter((_, i) => i !== index)),
      },
    ]);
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
      addPhoto(photo.base64);
    } catch {
    } finally {
      setCapturing(false);
    }
  };

  const handlePickFromGallery = async () => {
    try {
      const permResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permResult.granted) {
        Alert.alert(
          'Permiso requerido',
          'Necesitamos acceso a tu galería para seleccionar documentos.',
          [{ text: 'OK' }]
        );
        return;
      }
      const remaining = MAX_PHOTOS - photos.length;
      if (remaining <= 0) {
        Alert.alert('Límite alcanzado', `Máximo ${MAX_PHOTOS} fotos por documento.`);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true,
        allowsEditing: true,
      });
      if (!result.canceled && result.assets[0]?.base64) {
        addPhoto(result.assets[0].base64);
      }
    } catch (e) {
      console.error('Gallery pick error:', e);
      Alert.alert('Error', 'No se pudo abrir la galería.');
    }
  };

  const handleDone = async () => {
    if (photos.length === 0) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        const fileName = `temp_scans/scan_${Date.now()}_${i}.jpg`;
        const ref = firebaseStorage.ref(fileName);
        await ref.putString(photos[i], 'base64', { contentType: 'image/jpeg' });
        const url = await ref.getDownloadURL();
        urls.push(url);
      }
      router.push({
        pathname: '/document/digitize-review' as any,
        params: {
          documentId,
          imageUrls: JSON.stringify(urls),
        },
      });
    } catch (e) {
      console.error('Upload error:', e);
      Alert.alert('Error', 'No se pudieron subir las imágenes. Intenta de nuevo.');
    } finally {
      setUploading(false);
    }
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

  return (
    <View style={styles.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
      />

      <SafeAreaView style={styles.overlay} edges={['top']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft color="#fff" size={24} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Digitalizar documento</Text>
            {photos.length > 0 && (
              <Text style={styles.photoCount}>{photos.length}/{MAX_PHOTOS} fotos</Text>
            )}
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

      {photos.length > 0 && (
        <View style={styles.thumbnailStrip}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbnailScroll}>
            {photos.map((base64, index) => (
              <TouchableOpacity
                key={index}
                style={styles.thumbnailWrapper}
                onPress={() => removePhoto(index)}
                activeOpacity={0.7}
              >
                <Image source={{ uri: `data:image/jpeg;base64,${base64}` }} style={styles.thumbnail} />
                <View style={styles.thumbnailRemove}>
                  <Trash2 color="#fff" size={12} />
                </View>
                <View style={styles.thumbnailIndex}>
                  <Text style={styles.thumbnailIndexText}>{index + 1}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <SafeAreaView style={styles.bottomOverlay} edges={['bottom']}>
        <View style={styles.hintBox}>
          <FileText color="rgba(255,255,255,0.9)" size={16} />
          <Text style={styles.hintText}>
            {photos.length === 0
              ? 'Alinea la hoja completa dentro del marco.'
              : `Foto ${photos.length} capturada. Toma otra o presiona "Listo".`}
          </Text>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity style={styles.flipBtn} onPress={handlePickFromGallery} activeOpacity={0.8}>
            <ImageIcon color="#fff" size={22} strokeWidth={2} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.captureBtn, (capturing || uploading) && styles.captureBtnDisabled]}
            onPress={handleCapture}
            activeOpacity={0.85}
            disabled={capturing || uploading || photos.length >= MAX_PHOTOS}
          >
            {capturing ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <View style={styles.captureBtnInner} />
            )}
          </TouchableOpacity>

          {photos.length > 0 ? (
            <TouchableOpacity
              style={[styles.doneBtn, uploading && styles.doneBtnDisabled]}
              onPress={handleDone}
              activeOpacity={0.85}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Check color="#fff" size={24} strokeWidth={2.5} />
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.flipBtn} />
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
  photoCount: { fontSize: FontSize.sm, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  frameContainer: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
  frame: { width: '80%', height: '70%', position: 'relative' },
  frameCorner: { position: 'absolute', width: 40, height: 40, borderColor: Colors.orange.base, borderWidth: 4 },
  topLeft: { top: 0, left: 0, borderBottomWidth: 0, borderRightWidth: 0, borderTopLeftRadius: 10 },
  topRight: { top: 0, right: 0, borderBottomWidth: 0, borderLeftWidth: 0, borderTopRightRadius: 10 },
  bottomLeft: { bottom: 0, left: 0, borderTopWidth: 0, borderRightWidth: 0, borderBottomLeftRadius: 10 },
  bottomRight: { bottom: 0, right: 0, borderTopWidth: 0, borderLeftWidth: 0, borderBottomRightRadius: 10 },
  thumbnailStrip: { position: 'absolute', bottom: 160, left: 0, right: 0, zIndex: 15, paddingHorizontal: Spacing.base },
  thumbnailScroll: { gap: Spacing.sm, paddingVertical: Spacing.xs },
  thumbnailWrapper: { position: 'relative', width: 64, height: 64, borderRadius: Radius.md, overflow: 'hidden', borderWidth: 2, borderColor: Colors.orange.base },
  thumbnail: { width: '100%', height: '100%' },
  thumbnailRemove: { position: 'absolute', top: 2, right: 2, backgroundColor: 'rgba(220,38,38,0.85)', borderRadius: 10, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  thumbnailIndex: { position: 'absolute', bottom: 2, left: 2, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: 10, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  thumbnailIndexText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  bottomOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 10 },
  hintBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, marginHorizontal: Spacing.xl, marginBottom: Spacing.xl, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: Radius.lg, padding: Spacing.sm },
  hintText: { color: 'rgba(255,255,255,0.9)', fontSize: FontSize.sm, textAlign: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing['2xl'], paddingBottom: Spacing.xl, paddingTop: Spacing.md, backgroundColor: 'rgba(0,0,0,0.5)' },
  flipBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  captureBtn: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  captureBtnDisabled: { opacity: 0.6 },
  captureBtnInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#fff' },
  doneBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.status.success },
  doneBtnDisabled: { opacity: 0.6 },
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
