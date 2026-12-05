import { CameraMotionType, TransitionType } from '../types/studio';

export interface ConnectorStatusItem {
  id: string;
  name: string;
  category:
    | 'Roteiro & Legendas'
    | 'Narração (Voz)'
    | 'Thumbnails & Imagens'
    | 'Geração de Vídeo'
    | 'Música & SFX'
    | 'Renderização MP4';
  tier: 'free' | 'paid' | 'local';
  configured: boolean;
  statusLabel: string;
  missingReason?: string;
  estimatedCostLabel: string;
  estimatedCostUnitBRL: number;
  modelOrEngine: string;
}

export interface UploadedMediaResponse {
  fileName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
}

export interface TtsResponse extends UploadedMediaResponse {
  voiceName: string;
  voiceGender: 'Feminina' | 'Masculina';
  language: string;
  style: string;
  speed: number;
  chunksCount: number;
  durationSec: number;
  validated: boolean;
  audioBase64?: string;
}

export interface SubtitlesResponse extends UploadedMediaResponse {
  srtContent: string;
}

export interface Mp4ExportResponse {
  fileName: string;
  url: string;
  sizeBytes: number;
  durationSec: number;
  resolutionLabel: string;
}

export interface WavValidationResult {
  valid: boolean;
  reason?: string;
  durationSec?: number;
  byteLength: number;
}

const verifiedBlobCache = new Map<string, Blob>();
const verifiedPlayUrlCache = new Map<string, string>();

function readAscii(view: DataView, start: number, len: number): string {
  let out = '';
  for (let i = 0; i < len && start + i < view.byteLength; i++) {
    out += String.fromCharCode(view.getUint8(start + i));
  }
  return out;
}

export function isHtmlBytes(buffer: ArrayBuffer): boolean {
  const bytes = new Uint8Array(buffer, 0, Math.min(512, buffer.byteLength));
  let head = '';
  for (let i = 0; i < bytes.length; i++) {
    head += String.fromCharCode(bytes[i]);
  }
  const lower = head.trimStart().toLowerCase();
  return (
    lower.startsWith('<!doctype') ||
    lower.startsWith('<html') ||
    lower.startsWith('<head') ||
    lower.startsWith('<script') ||
    lower.includes('<title>cookie check') ||
    lower.includes('cookie check')
  );
}

export function validateWavArrayBuffer(buffer: ArrayBuffer): WavValidationResult {
  const byteLength = buffer.byteLength;
  if (byteLength <= 44) {
    return {
      valid: false,
      byteLength,
      reason: 'Arquivo WAV vazio ou incompleto (menor ou igual a 44 bytes).',
    };
  }

  if (isHtmlBytes(buffer)) {
    return {
      valid: false,
      byteLength,
      reason: 'A resposta recebida é uma página HTML (ex.: Cookie check) em vez de áudio WAV.',
    };
  }

  const view = new DataView(buffer);
  const riff = readAscii(view, 0, 4);
  const wave = readAscii(view, 8, 4);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    return {
      valid: false,
      byteLength,
      reason: `Assinatura RIFF/WAVE inválida no arquivo recebido (cabeçalho: "${riff}/${wave}").`,
    };
  }

  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;

  while (offset + 8 <= byteLength) {
    const chunkId = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === 'fmt ' && offset + 24 <= byteLength) {
      byteRate = view.getUint32(offset + 16, true);
    } else if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, byteLength - (offset + 8));
      break;
    }
    const nextOffset = offset + 8 + chunkSize + (chunkSize % 2);
    if (nextOffset <= offset) break;
    offset = nextOffset;
  }

  if (dataSize <= 0) {
    dataSize = byteLength - 44;
  }

  if (dataSize <= 0) {
    return {
      valid: false,
      byteLength,
      reason: 'O arquivo WAV não contém amostras de áudio válidas.',
    };
  }

  const effectiveByteRate = byteRate > 0 ? byteRate : 24000 * 2;
  const durationSec = Number((dataSize / effectiveByteRate).toFixed(2));
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return {
      valid: false,
      byteLength,
      reason: 'Duração de áudio WAV inválida ou zerada.',
    };
  }

  return {
    valid: true,
    durationSec,
    byteLength,
  };
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function registerVerifiedBlob(url: string, blob: Blob): string {
  const prevUrl = verifiedPlayUrlCache.get(url);
  if (prevUrl) {
    URL.revokeObjectURL(prevUrl);
  }
  verifiedBlobCache.set(url, blob);
  const objUrl = URL.createObjectURL(blob);
  verifiedPlayUrlCache.set(url, objUrl);
  return objUrl;
}

export function triggerLocalBlobDownload(blob: Blob, fileName: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 1500);
}

export function buildDownloadUrl(url: string): string {
  if (!url) return '#';
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}download=1`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatAudioDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '00:00';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const mediaApi = {
  async getIntegrationsStatus(): Promise<ConnectorStatusItem[]> {
    const res = await fetch('/api/integrations/status', { credentials: 'include' });
    const data = (await res.json().catch(() => ({}))) as {
      connectors?: ConnectorStatusItem[];
    };
    return Array.isArray(data.connectors) ? data.connectors : [];
  },

  async uploadFile(
    projectId: string,
    file: Blob,
    fileName: string,
    mimeType: string
  ): Promise<UploadedMediaResponse> {
    const res = await fetch(`/api/media/${encodeURIComponent(projectId)}/upload`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': mimeType || 'application/octet-stream',
        'x-file-name': encodeURIComponent(fileName),
        'x-mime-type': mimeType || 'application/octet-stream',
      },
      body: file,
    });
    const data = (await res.json().catch(() => ({}))) as Partial<UploadedMediaResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url || !data.fileName) {
      throw new Error(data.error || 'Erro ao enviar arquivo para o projeto.');
    }
    registerVerifiedBlob(data.url, file);
    return data as UploadedMediaResponse;
  },

  async generateFreeTts(params: {
    projectId: string;
    text: string;
    voiceName: string;
    language?: string;
    style?: string;
    speed?: number;
  }): Promise<TtsResponse> {
    const res = await fetch('/api/audio/tts', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      throw new Error(
        'A requisição foi interceptada por uma página HTML (Cookie check) em vez de retornar áudio. Recarregue a página e tente novamente.'
      );
    }

    const data = (await res.json().catch(() => ({}))) as Partial<TtsResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url || !data.fileName) {
      throw new Error(data.error || 'Erro ao gerar narração com Gemini TTS.');
    }

    if (data.audioBase64) {
      const arrayBuf = base64ToArrayBuffer(data.audioBase64);
      const validation = validateWavArrayBuffer(arrayBuf);
      if (!validation.valid) {
        throw new Error(validation.reason || 'Áudio WAV inválido retornado pelo servidor.');
      }
      const wavBlob = new Blob([arrayBuf], { type: 'audio/wav' });
      registerVerifiedBlob(data.url, wavBlob);
      return {
        ...(data as TtsResponse),
        sizeBytes: arrayBuf.byteLength,
        durationSec: data.durationSec || validation.durationSec || 1,
        validated: true,
        audioBase64: undefined,
      };
    }

    // Caso o arquivo seja muito grande para vir inline, valida diretamente o binário antes de concluir
    await this.fetchVerifiedAudioBlob(data.url, true);
    return data as TtsResponse;
  },

  async fetchVerifiedAudioBlob(url: string, requireWav = true): Promise<Blob> {
    const cached = verifiedBlobCache.get(url);
    if (cached) {
      if (!requireWav) return cached;
      const buf = await cached.arrayBuffer();
      const check = validateWavArrayBuffer(buf);
      if (check.valid) return cached;
      verifiedBlobCache.delete(url);
    }

    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok) {
      throw new Error(
        `Falha ao obter o arquivo de áudio no servidor (HTTP ${res.status}).`
      );
    }
    if (contentType.includes('text/html')) {
      throw new Error(
        'O servidor/proxy retornou uma página HTML ("Cookie check") em vez do arquivo de áudio real. Recarregue a aba e gere a narração novamente.'
      );
    }

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new Error('O arquivo de áudio recebido está vazio (0 bytes).');
    }
    if (isHtmlBytes(arrayBuffer)) {
      throw new Error(
        'O conteúdo recebido é uma página HTML ("Cookie check") e não um arquivo de áudio válido.'
      );
    }

    if (requireWav) {
      const check = validateWavArrayBuffer(arrayBuffer);
      if (!check.valid) {
        throw new Error(check.reason || 'Assinatura RIFF/WAVE inválida.');
      }
      const wavBlob = new Blob([arrayBuffer], { type: 'audio/wav' });
      registerVerifiedBlob(url, wavBlob);
      return wavBlob;
    }

    const blob = new Blob([arrayBuffer], {
      type: contentType || 'audio/mpeg',
    });
    registerVerifiedBlob(url, blob);
    return blob;
  },

  async getVerifiedAudioPlayUrl(url: string, isWav = true): Promise<string> {
    const existingPlayUrl = verifiedPlayUrlCache.get(url);
    if (existingPlayUrl && verifiedBlobCache.has(url)) {
      return existingPlayUrl;
    }
    await this.fetchVerifiedAudioBlob(url, isWav);
    return verifiedPlayUrlCache.get(url) || url;
  },

  async downloadVerifiedAudioWav(url: string, fileName: string, isWav = true): Promise<void> {
    const blob = await this.fetchVerifiedAudioBlob(url, isWav);
    const safeName = fileName.toLowerCase().endsWith('.wav') || !isWav ? fileName : `${fileName}.wav`;
    triggerLocalBlobDownload(blob, safeName);
  },

  async downloadVerifiedMediaBlob(url: string, fileName: string, fallbackMime = 'application/octet-stream'): Promise<void> {
    const cached = verifiedBlobCache.get(url);
    if (cached) {
      triggerLocalBlobDownload(cached, fileName);
      return;
    }

    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok) {
      throw new Error(`Falha ao baixar arquivo (HTTP ${res.status}).`);
    }
    if (contentType.includes('text/html') && !fileName.toLowerCase().endsWith('.html')) {
      throw new Error(
        'O download retornou uma página HTML ("Cookie check") em vez do arquivo real. Recarregue a página e tente novamente.'
      );
    }

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || (isHtmlBytes(arrayBuffer) && !fileName.toLowerCase().endsWith('.html'))) {
      throw new Error('Conteúdo inválido ou página HTML detectada durante o download.');
    }

    if (fileName.toLowerCase().endsWith('.wav')) {
      const check = validateWavArrayBuffer(arrayBuffer);
      if (!check.valid) {
        throw new Error(check.reason || 'Arquivo WAV inválido.');
      }
    }

    const blob = new Blob([arrayBuffer], { type: contentType || fallbackMime });
    registerVerifiedBlob(url, blob);
    triggerLocalBlobDownload(blob, fileName);
  },

  async generateFreeSubtitles(params: {
    projectId: string;
    scriptText: string;
    totalDurationSec: number;
    language: string;
  }): Promise<SubtitlesResponse> {
    const res = await fetch('/api/subtitles/generate', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SubtitlesResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url || !data.srtContent) {
      throw new Error(data.error || 'Erro ao gerar legendas SRT.');
    }
    registerVerifiedBlob(data.url, new Blob([data.srtContent], { type: 'text/plain;charset=utf-8' }));
    return data as SubtitlesResponse;
  },

  async saveSubtitles(projectId: string, srtContent: string): Promise<SubtitlesResponse> {
    const res = await fetch('/api/subtitles/save', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, srtContent }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<SubtitlesResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url || !data.srtContent) {
      throw new Error(data.error || 'Erro ao salvar legendas SRT.');
    }
    registerVerifiedBlob(data.url, new Blob([data.srtContent], { type: 'text/plain;charset=utf-8' }));
    return data as SubtitlesResponse;
  },

  async saveScriptTxt(projectId: string, title: string, content: string): Promise<UploadedMediaResponse> {
    const res = await fetch('/api/script/save-txt', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, title, content }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<UploadedMediaResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Erro ao salvar roteiro TXT.');
    }
    registerVerifiedBlob(data.url, new Blob([content], { type: 'text/plain;charset=utf-8' }));
    return data as UploadedMediaResponse;
  },

  async animateImageToMp4(params: {
    projectId: string;
    sceneOrder: number;
    imageFileNameOrUrl: string;
    durationSec: number;
    aspectRatio: '16:9' | '9:16';
    resolution?: '720p' | '1080p';
    cameraMotion: CameraMotionType;
  }): Promise<Mp4ExportResponse> {
    const res = await fetch('/api/video/animate-image', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<Mp4ExportResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Erro ao animar imagem em MP4 via FFmpeg.');
    }
    return data as Mp4ExportResponse;
  },

  async exportFinalMp4(params: {
    projectId: string;
    aspectRatio: '16:9' | '9:16';
    resolution: '720p' | '1080p';
    clips: Array<{
      type: 'video' | 'image';
      fileNameOrUrl: string;
      durationSec: number;
      title?: string;
      cameraMotion?: CameraMotionType;
    }>;
    narrationFileName?: string;
    musicFileName?: string;
    musicVolume?: number;
    srtContent?: string;
    burnSubtitles?: boolean;
    zoomMotion?: boolean;
    transitionType?: TransitionType;
    transitionDurationSec?: number;
  }): Promise<Mp4ExportResponse> {
    const res = await fetch('/api/editor/export-mp4', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<Mp4ExportResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Erro ao exportar vídeo final MP4.');
    }
    return data as Mp4ExportResponse;
  },

  async requestPaidThumbnailAi(params: {
    projectId: string;
    prompt: string;
    aspectRatio: '16:9' | '9:16';
    confirmPaidCost: boolean;
  }): Promise<UploadedMediaResponse> {
    const res = await fetch('/api/connectors/thumbnail-ai', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<UploadedMediaResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Conector pago indisponível.');
    }
    return data as UploadedMediaResponse;
  },

  async requestPaidVideoClip(params: {
    projectId: string;
    sceneOrder: number;
    provider: 'gemini-omni' | 'runway' | 'kling' | 'luma';
    prompt: string;
    aspectRatio: '16:9' | '9:16';
    durationSec: number;
    confirmPaidCost: boolean;
  }): Promise<UploadedMediaResponse> {
    const res = await fetch('/api/connectors/video-ai', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<UploadedMediaResponse> & {
      error?: string;
    };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Conector de geração de vídeo indisponível.');
    }
    return data as UploadedMediaResponse;
  },

  async requestPaidMusicAi(projectId: string): Promise<void> {
    const res = await fetch('/api/connectors/music-ai', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Conector pago de música indisponível.');
    }
  },
};
