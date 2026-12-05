import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { resolveProjectFile, sanitizeIdSegment, buildMediaUrl } from './mediaStore.ts';

const execFileAsync = promisify(execFile);

const FFMPEG_BIN = fs.existsSync('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : 'ffmpeg';
const FFPROBE_BIN = fs.existsSync('/usr/bin/ffprobe') ? '/usr/bin/ffprobe' : 'ffprobe';

export type CameraMotionType = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'static';

export type TransitionType = 'cut' | 'fade' | 'dissolve' | 'wipeleft' | 'slideleft';

export interface TimelineClipInput {
  type: 'video' | 'image';
  filePath: string;
  durationSec: number;
  title?: string;
  cameraMotion?: CameraMotionType;
}

export interface AnimateImageRequest {
  projectId: string;
  sceneOrder: number;
  imagePath: string;
  durationSec: number;
  aspectRatio: '16:9' | '9:16';
  resolution?: '720p' | '1080p';
  cameraMotion?: CameraMotionType;
}

export interface RenderMp4Request {
  projectId: string;
  aspectRatio: '16:9' | '9:16';
  resolution: '720p' | '1080p';
  clips: TimelineClipInput[];
  narrationPath?: string | null;
  musicPath?: string | null;
  musicVolume?: number;
  srtContent?: string | null;
  burnSubtitles?: boolean;
  zoomMotion?: boolean;
  transitionType?: TransitionType;
  transitionDurationSec?: number;
}

export interface RenderMp4Result {
  fileName: string;
  url: string;
  sizeBytes: number;
  durationSec: number;
  resolutionLabel: string;
}

export function isFfmpegAvailable(): boolean {
  return fs.existsSync('/usr/bin/ffmpeg') || fs.existsSync('/usr/local/bin/ffmpeg');
}

export async function probeMediaDuration(filePath: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync(
      FFPROBE_BIN,
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: 10000 }
    );
    const val = Number.parseFloat(stdout.trim());
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

export function isValidWavBuffer(buf: Buffer): boolean {
  if (!buf || buf.byteLength <= 44) return false;
  return (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  );
}

function extractWavPcmPayload(buf: Buffer): {
  pcm: Buffer;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
} {
  const sampleRate = buf.byteLength >= 28 ? buf.readUInt32LE(24) : 24000;
  const channels = buf.byteLength >= 24 ? buf.readUInt16LE(22) : 1;
  const bitsPerSample = buf.byteLength >= 36 ? buf.readUInt16LE(34) : 16;
  const dataMarker = buf.indexOf(Buffer.from('data'), 12);
  if (dataMarker !== -1 && dataMarker + 8 <= buf.byteLength) {
    const dataSize = buf.readUInt32LE(dataMarker + 4);
    const start = dataMarker + 8;
    const end = Math.min(buf.byteLength, start + dataSize);
    return { pcm: buf.subarray(start, end), sampleRate, channels, bitsPerSample };
  }
  return { pcm: buf.subarray(44), sampleRate, channels, bitsPerSample };
}

function buildWavFromPcm(
  pcm: Buffer,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.byteLength, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.byteLength, 40);
  return Buffer.concat([header, pcm]);
}

export async function stitchAndProcessWavChunks(
  chunks: Buffer[],
  speed = 1.0
): Promise<{ buffer: Buffer; durationSec: number }> {
  if (chunks.length === 0) {
    throw new Error('Nenhum bloco de áudio gerado para processamento.');
  }

  for (const chunk of chunks) {
    if (!isValidWavBuffer(chunk)) {
      throw new Error('Um dos blocos retornados pelo serviço de voz não contém cabeçalho WAV válido.');
    }
  }

  const safeSpeed = Math.max(0.75, Math.min(1.5, Number(speed) || 1.0));

  if (!isFfmpegAvailable()) {
    const extracted = chunks.map(extractWavPcmPayload);
    const mergedPcm = Buffer.concat(extracted.map((e) => e.pcm));
    const base = extracted[0];
    const finalWav = buildWavFromPcm(mergedPcm, base.sampleRate, base.channels, base.bitsPerSample);
    const bytesPerSec = (base.sampleRate * base.channels * base.bitsPerSample) / 8;
    const dur = Math.max(0.5, Number((mergedPcm.byteLength / bytesPerSec).toFixed(2)));
    return { buffer: finalWav, durationSec: dur };
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visionlab-tts-'));
  try {
    const args: string[] = ['-nostats', '-loglevel', 'error', '-y'];
    for (let i = 0; i < chunks.length; i++) {
      const p = path.join(tempDir, `chunk_${i}.wav`);
      fs.writeFileSync(p, chunks[i]);
      args.push('-i', p);
    }

    const outPath = path.join(tempDir, 'narration_final.wav');
    const filters: string[] = [];

    if (chunks.length === 1) {
      filters.push('[0:a]aresample=24000[stitched]');
    } else {
      // Crossfade suave de 25ms entre blocos evita cliques ou cortes abruptos
      let currentLabel = '[0:a]';
      for (let i = 1; i < chunks.length; i++) {
        const nextLabel = i === chunks.length - 1 ? '[stitched]' : `[m${i}]`;
        filters.push(`${currentLabel}[${i}:a]acrossfade=d=0.025:c1=tri:c2=tri${nextLabel}`);
        currentLabel = nextLabel;
      }
    }

    const needTempo = Math.abs(safeSpeed - 1.0) >= 0.02;
    const finalLabel = needTempo ? '[aout]' : '[stitched]';
    if (needTempo) {
      filters.push(`[stitched]atempo=${safeSpeed.toFixed(2)}[aout]`);
    }

    args.push(
      '-filter_complex',
      filters.join(';'),
      '-map',
      finalLabel,
      '-c:a',
      'pcm_s16le',
      '-ar',
      '24000',
      '-ac',
      '1',
      outPath
    );

    await execFileAsync(FFMPEG_BIN, args, { timeout: 60000, maxBuffer: 4 * 1024 * 1024 });

    const finalBuf = fs.readFileSync(outPath);
    if (!isValidWavBuffer(finalBuf)) {
      throw new Error('Falha ao validar arquivo WAV final após união.');
    }

    const probedDur = await probeMediaDuration(outPath);
    const durationSec =
      probedDur !== null
        ? Number(probedDur.toFixed(2))
        : Number(((finalBuf.byteLength - 44) / (24000 * 2)).toFixed(2));

    if (durationSec <= 0) {
      throw new Error('O arquivo de áudio gerado resultou em duração nula.');
    }

    return { buffer: finalBuf, durationSec };
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function buildImageInputAndFilter(params: {
  inputIndex: number;
  outputLabel: string;
  filePath: string;
  width: number;
  height: number;
  durationSec: number;
  cameraMotion: CameraMotionType;
  args: string[];
}): string {
  const { inputIndex, outputLabel, filePath, width, height, durationSec, cameraMotion, args } =
    params;

  if (cameraMotion === 'static') {
    args.push('-loop', '1', '-t', durationSec.toFixed(2), '-i', filePath);
    return `[${inputIndex}:v]scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=#0A0B0E,fps=30,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[${outputLabel}]`;
  }

  args.push('-i', filePath);
  const frames = Math.max(60, Math.round(durationSec * 30));
  const denom = Math.max(1, frames - 1);
  let zoomExpr = `1+0.14*min(on/${denom},1)`;
  let xExpr = `iw/2-(iw/zoom/2)`;
  let yExpr = `ih/2-(ih/zoom/2)`;

  if (cameraMotion === 'zoom-out') {
    zoomExpr = `1.14-0.14*min(on/${denom},1)`;
  } else if (cameraMotion === 'pan-left') {
    zoomExpr = `1.12`;
    xExpr = `(iw-iw/zoom)*(1-min(on/${denom},1))`;
  } else if (cameraMotion === 'pan-right') {
    zoomExpr = `1.12`;
    xExpr = `(iw-iw/zoom)*min(on/${denom},1)`;
  }

  return `[${inputIndex}:v]scale=${width * 2}:${height * 2}:force_original_aspect_ratio=decrease,pad=${width * 2}:${height * 2}:(ow-iw)/2:(oh-ih)/2:color=#0A0B0E,setsar=1,zoompan=z='${zoomExpr}':x='${xExpr}':y='${yExpr}':d=${frames}:s=${width}x${height}:fps=30,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[${outputLabel}]`;
}

export async function animateImageToMp4(req: AnimateImageRequest): Promise<RenderMp4Result> {
  if (!isFfmpegAvailable()) {
    throw new Error('FFmpeg não encontrado no servidor para animar a imagem em MP4.');
  }
  if (!req.imagePath || !fs.existsSync(req.imagePath)) {
    throw new Error('Imagem da cena não encontrada no servidor para animação.');
  }

  const safeProject = sanitizeIdSegment(req.projectId);
  const resolution = req.resolution === '1080p' ? '1080p' : '720p';
  const width =
    req.aspectRatio === '9:16'
      ? resolution === '1080p'
        ? 1080
        : 720
      : resolution === '1080p'
      ? 1920
      : 1280;
  const height =
    req.aspectRatio === '9:16'
      ? resolution === '1080p'
        ? 1920
        : 1280
      : resolution === '1080p'
      ? 1080
      : 720;

  const durationSec = Math.max(2, Math.min(30, Number(req.durationSec) || 6));
  const cameraMotion: CameraMotionType = req.cameraMotion || 'zoom-in';

  const fileName = `cena_${String(req.sceneOrder || 1).padStart(2, '0')}_${cameraMotion}_${Date.now().toString(36)}.mp4`;
  const outputPath = resolveProjectFile(safeProject, fileName);

  const args: string[] = ['-nostats', '-loglevel', 'error', '-y'];
  const vFilter = buildImageInputAndFilter({
    inputIndex: 0,
    outputLabel: 'vout',
    filePath: req.imagePath,
    width,
    height,
    durationSec,
    cameraMotion,
    args,
  });

  args.push(
    '-filter_complex',
    vFilter,
    '-map',
    '[vout]',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '22',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-t',
    durationSec.toFixed(2),
    outputPath
  );

  await execFileAsync(FFMPEG_BIN, args, {
    timeout: 90000,
    maxBuffer: 8 * 1024 * 1024,
  });

  const stats = fs.statSync(outputPath);
  const probed = (await probeMediaDuration(outputPath)) ?? durationSec;

  return {
    fileName,
    url: buildMediaUrl(safeProject, fileName),
    sizeBytes: stats.size,
    durationSec: Number(probed.toFixed(2)),
    resolutionLabel: `${width}x${height}`,
  };
}

export async function renderFinalMp4(req: RenderMp4Request): Promise<RenderMp4Result> {
  if (!isFfmpegAvailable()) {
    throw new Error('FFmpeg não encontrado no servidor para exportação MP4.');
  }
  if (!req.clips || req.clips.length === 0) {
    throw new Error('Nenhum clipe de vídeo ou imagem de cena disponível para montar o vídeo final.');
  }

  const safeProject = sanitizeIdSegment(req.projectId);
  const width = req.aspectRatio === '9:16' ? (req.resolution === '1080p' ? 1080 : 720) : req.resolution === '1080p' ? 1920 : 1280;
  const height = req.aspectRatio === '9:16' ? (req.resolution === '1080p' ? 1920 : 1280) : req.resolution === '1080p' ? 1080 : 720;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'visionlab-render-'));
  const fileName = `video_final_${req.aspectRatio.replace(':', 'x')}_${Date.now().toString(36)}.mp4`;
  const outputPath = resolveProjectFile(safeProject, fileName);

  try {
    const args: string[] = ['-nostats', '-loglevel', 'error', '-y'];
    const filterParts: string[] = [];
    const concatInputs: string[] = [];
    const clipDurations: number[] = [];

    for (let i = 0; i < req.clips.length; i++) {
      const clip = req.clips[i];
      if (!fs.existsSync(clip.filePath)) {
        throw new Error(`Arquivo de mídia da cena ${i + 1} não encontrado no servidor.`);
      }
      const dur = Math.max(2, Math.min(120, Number(clip.durationSec) || 5));

      if (clip.type === 'image') {
        clipDurations.push(dur);
        const motion: CameraMotionType =
          clip.cameraMotion || (req.zoomMotion ? 'zoom-in' : 'static');
        filterParts.push(
          buildImageInputAndFilter({
            inputIndex: i,
            outputLabel: `v${i}`,
            filePath: clip.filePath,
            width,
            height,
            durationSec: dur,
            cameraMotion: motion,
            args,
          })
        );
      } else {
        const probed = await probeMediaDuration(clip.filePath);
        const clipDur = Math.max(1, probed ?? dur);
        clipDurations.push(clipDur);
        args.push('-i', clip.filePath);
        filterParts.push(
          `[${i}:v]scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=#0A0B0E,fps=30,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[v${i}]`
        );
      }
      concatInputs.push(`[v${i}]`);
    }

    const transitionType: TransitionType = req.transitionType ?? 'cut';
    const requestedTransDur = Math.max(0.25, Math.min(1.5, Number(req.transitionDurationSec) || 0.5));
    const minClipDur = clipDurations.length > 0 ? Math.min(...clipDurations) : 0;
    const canUseXfade =
      req.clips.length >= 2 && transitionType !== 'cut' && minClipDur > requestedTransDur + 0.5;

    let totalVisualDuration = clipDurations.reduce((sum, d) => sum + d, 0);

    if (canUseXfade) {
      let currentLabel = '[v0]';
      let cumulative = clipDurations[0];
      for (let i = 1; i < req.clips.length; i++) {
        const offset = Math.max(0.1, Number((cumulative - requestedTransDur).toFixed(3)));
        const outLabel = i === req.clips.length - 1 ? '[vconcat]' : `[vt${i}]`;
        filterParts.push(
          `${currentLabel}[v${i}]xfade=transition=${transitionType}:duration=${requestedTransDur.toFixed(2)}:offset=${offset}${outLabel}`
        );
        cumulative = cumulative + clipDurations[i] - requestedTransDur;
        currentLabel = outLabel;
      }
      totalVisualDuration = cumulative;
    } else {
      filterParts.push(`${concatInputs.join('')}concat=n=${req.clips.length}:v=1:a=0[vconcat]`);
    }

    let nextInputIndex = req.clips.length;
    let narrationIdx: number | null = null;
    let musicIdx: number | null = null;
    let silenceIdx: number | null = null;
    let finalDuration = totalVisualDuration;

    if (req.narrationPath && fs.existsSync(req.narrationPath)) {
      args.push('-i', req.narrationPath);
      narrationIdx = nextInputIndex++;
      const narrationDur = await probeMediaDuration(req.narrationPath);
      if (narrationDur && narrationDur > finalDuration) {
        finalDuration = narrationDur;
      }
    }

    if (req.musicPath && fs.existsSync(req.musicPath)) {
      args.push('-stream_loop', '-1', '-i', req.musicPath);
      musicIdx = nextInputIndex++;
    }

    if (narrationIdx === null && musicIdx === null) {
      args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
      silenceIdx = nextInputIndex++;
    }

    let currentVideoLabel = '[vconcat]';
    if (finalDuration > totalVisualDuration + 0.1) {
      const padSec = (finalDuration - totalVisualDuration).toFixed(2);
      filterParts.push(`${currentVideoLabel}tpad=stop_mode=clone:stop_duration=${padSec}[vpad]`);
      currentVideoLabel = '[vpad]';
    }

    let finalVideoLabel = currentVideoLabel;
    if (req.burnSubtitles && req.srtContent && req.srtContent.trim().length > 0) {
      const tempSrtPath = path.join(tempDir, 'subs.srt');
      fs.writeFileSync(tempSrtPath, req.srtContent.trim(), 'utf8');
      const fontSize = req.aspectRatio === '9:16' ? 16 : 20;
      const marginV = req.aspectRatio === '9:16' ? 48 : 28;
      filterParts.push(
        `${currentVideoLabel}subtitles=subs.srt:force_style='FontName=DejaVu Sans,FontSize=${fontSize},PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BackColour=&H66000000,BorderStyle=1,Outline=2,Shadow=0,MarginV=${marginV}'[vout]`
      );
      finalVideoLabel = '[vout]';
    }

    const safeMusicVol = Math.max(0.05, Math.min(0.8, Number(req.musicVolume) || 0.18));
    if (narrationIdx !== null && musicIdx !== null) {
      filterParts.push(
        `[${narrationIdx}:a]aresample=48000,volume=1.0[anarr];[${musicIdx}:a]aresample=48000,volume=${safeMusicVol}[amus];[anarr][amus]amix=inputs=2:duration=first:dropout_transition=2,dynaudnorm[aout]`
      );
    } else if (narrationIdx !== null) {
      filterParts.push(`[${narrationIdx}:a]aresample=48000,dynaudnorm[aout]`);
    } else if (musicIdx !== null) {
      filterParts.push(`[${musicIdx}:a]aresample=48000,volume=${safeMusicVol}[aout]`);
    } else if (silenceIdx !== null) {
      filterParts.push(`[${silenceIdx}:a]aresample=48000[aout]`);
    }

    args.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      finalVideoLabel,
      '-map',
      '[aout]',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      '-t',
      finalDuration.toFixed(2),
      outputPath
    );

    await execFileAsync(FFMPEG_BIN, args, {
      cwd: tempDir,
      timeout: 180000,
      maxBuffer: 10 * 1024 * 1024,
    });

    const stats = fs.statSync(outputPath);
    const finalDur = (await probeMediaDuration(outputPath)) ?? finalDuration;

    return {
      fileName,
      url: buildMediaUrl(safeProject, fileName),
      sizeBytes: stats.size,
      durationSec: Math.round(finalDur),
      resolutionLabel: `${width}x${height}`,
    };
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}
