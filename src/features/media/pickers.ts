import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { uploadToCloudinary, type UploadResult } from './cloudinary';

const MAX_SIDE = 1600;

export type PickSource = 'library' | 'camera';

async function shrink(uri: string, width: number, height: number): Promise<string> {
  const longest = Math.max(width, height);
  if (longest <= MAX_SIDE) return uri;
  const ctx = ImageManipulator.manipulate(uri);
  ctx.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  return out.uri;
}

/** Escolhe (galeria ou câmera) e envia ao Cloudinary. Retorna null se cancelado. */
export async function pickAndUploadImage(source: PickSource, bookId: string): Promise<UploadResult | null> {
  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Permissão negada. Ative o acesso nas configurações do aparelho.');
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, allowsEditing: false };
  const res =
    source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  const uri = await shrink(a.uri, a.width, a.height);
  return uploadToCloudinary(uri, { bookId, resourceType: 'image', mimeType: 'image/jpeg' });
}

/** Escolhe um vídeo curto (até 60s) e envia. */
export async function pickAndUploadVideo(bookId: string): Promise<UploadResult | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Permissão negada. Ative o acesso nas configurações do aparelho.');
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    videoMaxDuration: 60,
    quality: 0.7,
  });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  return uploadToCloudinary(a.uri, { bookId, resourceType: 'video', mimeType: a.mimeType ?? 'video/mp4' });
}

/** Seleciona um arquivo de áudio existente e envia (Cloudinary trata áudio como "video"). */
export async function pickAndUploadAudioFile(bookId: string): Promise<UploadResult | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  if (res.canceled || !res.assets[0]) return null;
  const a = res.assets[0];
  return uploadToCloudinary(a.uri, { bookId, resourceType: 'video', mimeType: a.mimeType ?? 'audio/mpeg' });
}

/** Envia um arquivo já gravado localmente. */
export function uploadRecordedAudio(uri: string, bookId: string): Promise<UploadResult> {
  return uploadToCloudinary(uri, { bookId, resourceType: 'video', mimeType: 'audio/m4a' });
}

/** Envia uma imagem remota (ex.: Pexels) para o Cloudinary, para ficar sob controle do app. */
export async function importRemoteImage(url: string, bookId: string): Promise<UploadResult> {
  return uploadToCloudinary(url, { bookId, resourceType: 'image' });
}
