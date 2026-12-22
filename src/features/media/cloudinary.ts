import { File } from 'expo-file-system';
import { httpsCallable } from 'firebase/functions';
import { env } from '@/config/env';
import { functions } from '@/lib/firebase';
import type { CloudImage } from '@/types/domain';

interface SignatureResponse {
  signature: string;
  timestamp: number;
  folder: string;
  apiKey: string;
  cloudName: string;
  resourceType: 'image' | 'video';
}

export interface UploadResult extends CloudImage {
  duration?: number;
}

/**
 * Envia um arquivo local ao Cloudinary.
 * - Produção: upload ASSINADO. A assinatura vem da Cloud Function `cloudinarySignature`;
 *   o API secret nunca está no app.
 * - Desenvolvimento: se EXPO_PUBLIC_CLOUDINARY_UNSIGNED_PRESET existir, usa upload com preset.
 */
export async function uploadToCloudinary(
  uri: string,
  opts: { bookId?: string; resourceType?: 'image' | 'video'; mimeType?: string } = {},
): Promise<UploadResult> {
  const resourceType = opts.resourceType ?? 'auto';
  const form = new FormData();
  if (/^https?:\/\//.test(uri)) {
    // O Cloudinary baixa a URL remota diretamente.
    form.append('file', uri);
  } else {
    try {
      form.append('file', new File(uri) as unknown as Blob);
    } catch {
      const ext = resourceType === 'video' ? 'mp4' : 'jpg';
      const name = uri.split('/').pop() || `upload_${Date.now()}.${ext}`;
      form.append('file', {
        uri,
        name,
        type: opts.mimeType || (resourceType === 'video' ? 'video/mp4' : 'image/jpeg'),
      } as any);
    }
  }

  let cloudName = env.cloudinary.cloudName;
  if (!cloudName) {
    throw new Error('Configuração do Cloudinary ausente: EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME não definido.');
  }

  if (env.cloudinary.unsignedPreset) {
    // Modo desenvolvimento (sem Cloud Functions).
    form.append('upload_preset', env.cloudinary.unsignedPreset);
  } else {
    const call = httpsCallable<{ bookId?: string; resourceType: string }, SignatureResponse>(
      functions,
      'cloudinarySignature',
    );
    const { data } = await call({ bookId: opts.bookId, resourceType: resourceType === 'auto' ? 'image' : resourceType });
    cloudName = data.cloudName;
    form.append('api_key', data.apiKey);
    form.append('timestamp', String(data.timestamp));
    form.append('folder', data.folder);
    form.append('signature', data.signature);
  }

  const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;
  const res = await fetch(uploadUrl, {
    method: 'POST',
    body: form,
  });
  const json = await res.json();
  if (!res.ok) {
    const errorMsg = json?.error?.message ?? 'Falha no upload da mídia.';
    console.warn(`[Cloudinary Upload Error] CloudName: "${cloudName}", Preset: "${env.cloudinary.unsignedPreset}", Error:`, errorMsg);
    throw new Error(`${errorMsg} (Cloud: "${cloudName}", Preset: "${env.cloudinary.unsignedPreset}")`);
  }
  return {
    url: json.secure_url as string,
    publicId: json.public_id as string,
    width: json.width,
    height: json.height,
    duration: json.duration,
  };
}

/** Gera URL otimizada/transformada (largura, qualidade e formato automáticos). */
export function optimizedUrl(url: string, width?: number): string {
  if (!url.includes('/upload/')) return url;
  const t = ['f_auto', 'q_auto', width ? `w_${Math.round(width)}` : null, 'c_limit'].filter(Boolean).join(',');
  return url.replace('/upload/', `/upload/${t}/`);
}

/** Miniatura de vídeo (primeiro quadro) a partir da URL do Cloudinary. */
export function videoPoster(url: string): string {
  return url.replace('/video/upload/', '/video/upload/so_0,f_jpg,w_400/').replace(/\.\w+$/, '.jpg');
}
