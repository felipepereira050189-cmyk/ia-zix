import fs from 'fs';
import path from 'path';

export const MEDIA_ROOT = path.resolve(process.cwd(), '.visionlab-media');
const LIBRARY_DIR_NAME = '_library';

export interface SavedMediaFile {
  fileName: string;
  filePath: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

const MIME_EXT_MAP: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/ogg': '.ogg',
  'text/plain': '.txt',
  'application/x-subrip': '.srt',
  'text/srt': '.srt',
  'text/vtt': '.vtt',
};

const EXT_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
};

export function sanitizeIdSegment(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleaned || cleaned.length > 80) {
    throw new Error('Identificador de projeto inválido.');
  }
  return cleaned;
}

export function sanitizeFileName(raw: string, fallbackExt = '.bin'): string {
  const base = path.basename(String(raw || 'arquivo')).replace(/[^a-zA-Z0-9._-]/g, '_');
  const trimmed = base.replace(/^\.+/, '');
  if (!trimmed) {
    return `midia_${Date.now()}${fallbackExt}`;
  }
  const ext = path.extname(trimmed).toLowerCase();
  if (!ext || !EXT_MIME_MAP[ext]) {
    return `${trimmed.slice(0, 80)}${fallbackExt}`;
  }
  return trimmed.slice(0, 120);
}

export function isSupportedMimeType(mimeType: string): boolean {
  const base = mimeType.split(';')[0].trim().toLowerCase();
  return Boolean(MIME_EXT_MAP[base]);
}

export function getExtensionForMime(mimeType: string): string {
  const base = mimeType.split(';')[0].trim().toLowerCase();
  return MIME_EXT_MAP[base] || '.bin';
}

export function getMimeForFileName(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return EXT_MIME_MAP[ext] || 'application/octet-stream';
}

export function ensureProjectMediaDir(projectId: string): string {
  fs.mkdirSync(MEDIA_ROOT, { recursive: true });
  const safeProject = sanitizeIdSegment(projectId);
  const projectDir = path.resolve(MEDIA_ROOT, safeProject);
  if (!projectDir.startsWith(MEDIA_ROOT + path.sep)) {
    throw new Error('Caminho de projeto não permitido.');
  }
  fs.mkdirSync(projectDir, { recursive: true });
  return projectDir;
}

export function resolveProjectFile(projectId: string, fileName: string): string {
  const projectDir = ensureProjectMediaDir(projectId);
  const safeFile = sanitizeFileName(fileName);
  const resolved = path.resolve(projectDir, safeFile);
  if (!resolved.startsWith(projectDir + path.sep)) {
    throw new Error('Caminho de arquivo não permitido.');
  }
  return resolved;
}

export function buildMediaUrl(projectId: string, fileName: string): string {
  const safeProject = sanitizeIdSegment(projectId);
  const safeFile = sanitizeFileName(fileName);
  return `/api/media/${encodeURIComponent(safeProject)}/${encodeURIComponent(safeFile)}`;
}

export function saveProjectMediaBuffer(params: {
  projectId: string;
  fileName: string;
  buffer: Buffer;
  mimeType: string;
}): SavedMediaFile {
  const safeProject = sanitizeIdSegment(params.projectId);
  const ext = getExtensionForMime(params.mimeType);
  const rawName = params.fileName || `midia_${Date.now()}${ext}`;
  const parsed = path.parse(sanitizeFileName(rawName, ext));
  const uniqueName = `${parsed.name.slice(0, 64)}_${Date.now().toString(36)}${ext}`;
  const filePath = resolveProjectFile(safeProject, uniqueName);
  fs.writeFileSync(filePath, params.buffer);
  return {
    fileName: uniqueName,
    filePath,
    url: buildMediaUrl(safeProject, uniqueName),
    mimeType: getMimeForFileName(uniqueName),
    sizeBytes: params.buffer.byteLength,
  };
}

export function getMediaFilePathIfExists(
  urlOrFileName: string | undefined,
  projectId: string
): string | null {
  if (!urlOrFileName) return null;
  if (urlOrFileName.startsWith('/api/audio-library/')) {
    const parts = urlOrFileName.split('?')[0].split('/').filter(Boolean);
    if (parts.length !== 3) return null;
    try {
      const resolved = resolveLibraryAudioFile(decodeURIComponent(parts[2]));
      return fs.existsSync(resolved) ? resolved : null;
    } catch {
      return null;
    }
  }
  let fileName = urlOrFileName;
  if (urlOrFileName.startsWith('/api/media/')) {
    const parts = urlOrFileName.split('?')[0].split('/').filter(Boolean);
    if (parts.length !== 4) return null;
    fileName = decodeURIComponent(parts[3]);
  }
  try {
    const resolved = resolveProjectFile(projectId, fileName);
    return fs.existsSync(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

export function deleteProjectMediaFile(projectId: string, fileName: string): boolean {
  const filePath = resolveProjectFile(projectId, fileName);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return true;
  }
  return false;
}

export function listProjectMediaFiles(projectId: string): Array<{
  fileName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  modifiedAt: string;
}> {
  const dir = ensureProjectMediaDir(projectId);
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => {
      const fp = path.join(dir, e.name);
      const st = fs.statSync(fp);
      return {
        fileName: e.name,
        url: buildMediaUrl(projectId, e.name),
        mimeType: getMimeForFileName(e.name),
        sizeBytes: st.size,
        modifiedAt: st.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

export function ensureLibraryDir(): string {
  fs.mkdirSync(MEDIA_ROOT, { recursive: true });
  const libDir = path.resolve(MEDIA_ROOT, LIBRARY_DIR_NAME);
  if (!libDir.startsWith(MEDIA_ROOT + path.sep)) {
    throw new Error('Caminho da biblioteca não permitido.');
  }
  fs.mkdirSync(libDir, { recursive: true });
  return libDir;
}

export function resolveLibraryAudioFile(fileName: string): string {
  const libDir = ensureLibraryDir();
  const safeFile = sanitizeFileName(fileName);
  const resolved = path.resolve(libDir, safeFile);
  if (!resolved.startsWith(libDir + path.sep)) {
    throw new Error('Caminho de áudio da biblioteca inválido.');
  }
  return resolved;
}

export function saveLibraryAudioBuffer(params: {
  fileName: string;
  buffer: Buffer;
  mimeType: string;
}): SavedMediaFile {
  const ext = getExtensionForMime(params.mimeType);
  const parsed = path.parse(sanitizeFileName(params.fileName, ext));
  const uniqueName = `${parsed.name.slice(0, 64)}_${Date.now().toString(36)}${ext}`;
  const filePath = resolveLibraryAudioFile(uniqueName);
  fs.writeFileSync(filePath, params.buffer);
  return {
    fileName: uniqueName,
    filePath,
    url: `/api/audio-library/${encodeURIComponent(uniqueName)}`,
    mimeType: getMimeForFileName(uniqueName),
    sizeBytes: params.buffer.byteLength,
  };
}

export function listLibraryAudioFiles(): Array<{
  fileName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}> {
  const dir = ensureLibraryDir();
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => {
      const fp = path.join(dir, e.name);
      const st = fs.statSync(fp);
      return {
        fileName: e.name,
        url: `/api/audio-library/${encodeURIComponent(e.name)}`,
        mimeType: getMimeForFileName(e.name),
        sizeBytes: st.size,
        createdAt: st.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteLibraryAudioFile(fileName: string): boolean {
  const filePath = resolveLibraryAudioFile(fileName);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return true;
  }
  return false;
}
