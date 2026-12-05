import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  Mic,
  Pause,
  Play,
  Upload,
  Volume2,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import {
  formatAudioDuration,
  formatFileSize,
  mediaApi,
} from '../../services/mediaApi';
import { Project } from '../../types/studio';

interface VoiceOption {
  id: string;
  label: string;
  gender: 'Feminina' | 'Masculina';
  description: string;
}

const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: 'Kore',
    label: 'Kore — Feminina (Firme e Profissional)',
    gender: 'Feminina',
    description: 'Ideal para documentários, finanças e canais informativos',
  },
  {
    id: 'Zephyr',
    label: 'Zephyr — Feminina (Clara e Didática)',
    gender: 'Feminina',
    description: 'Ótima para tutoriais, tecnologia e explicações rápidas',
  },
  {
    id: 'Charon',
    label: 'Charon — Masculina (Grave e Documental)',
    gender: 'Masculina',
    description: 'Timbre sério e profundo para narrativa editorial',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir — Masculina (Intensa e Impacto)',
    gender: 'Masculina',
    description: 'Forte presença vocal para storytelling e suspense',
  },
  {
    id: 'Puck',
    label: 'Puck — Masculina (Dinâmica e Expressiva)',
    gender: 'Masculina',
    description: 'Ritmo ágil indicado para Shorts, TikTok e curiosidades',
  },
];

const NARRATION_STYLES = [
  'Natural e claro',
  'Documentário editorial',
  'Dinâmico (YouTube/TikTok)',
  'Storytelling envolvente',
  'Didático e pausado',
];

const SPEED_OPTIONS = [
  { value: 0.85, label: '0,85x (Mais pausado)' },
  { value: 1.0, label: '1,00x (Velocidade natural)' },
  { value: 1.15, label: '1,15x (Ritmo ágil)' },
  { value: 1.25, label: '1,25x (Dinâmico / Shorts)' },
];

interface NarrationStudioPanelProps {
  project: Project;
  overrideScriptText?: string;
  stepTitle?: string;
}

export const NarrationStudioPanel: React.FC<NarrationStudioPanelProps> = ({
  project,
  overrideScriptText,
  stepTitle = 'Narração profissional em voz natural (Gemini TTS)',
}) => {
  const { setProjectNarration } = useStudio();

  const [voiceName, setVoiceName] = useState<string>(
    project.narrationAudio?.voiceName || 'Kore'
  );
  const [language, setLanguage] = useState<string>(
    project.narrationAudio?.language || project.language || 'Português (BR)'
  );
  const [style, setStyle] = useState<string>(
    project.narrationAudio?.style || 'Natural e claro'
  );
  const [speed, setSpeed] = useState<number>(project.narrationAudio?.speed ?? 1.0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Estado real do player HTML5 alimentado por Blob verificado
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [playableUrl, setPlayableUrl] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loadedDuration, setLoadedDuration] = useState<number>(
    project.narrationAudio?.durationSec ?? 0
  );

  const isCurrentNarrationWav = Boolean(
    project.narrationAudio &&
      (project.narrationAudio.mimeType?.includes('wav') ||
        project.narrationAudio.fileName?.toLowerCase().endsWith('.wav'))
  );

  useEffect(() => {
    let cancelled = false;
    setVoiceName(project.narrationAudio?.voiceName || 'Kore');
    setLanguage(project.narrationAudio?.language || project.language || 'Português (BR)');
    setStyle(project.narrationAudio?.style || 'Natural e claro');
    setSpeed(project.narrationAudio?.speed ?? 1.0);
    setLoadedDuration(project.narrationAudio?.durationSec ?? 0);
    setCurrentTime(0);
    setIsPlaying(false);
    setErrorMsg('');

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    if (!project.narrationAudio?.url) {
      setPlayableUrl('');
      return;
    }

    const isWav =
      project.narrationAudio.mimeType?.includes('wav') ||
      project.narrationAudio.fileName?.toLowerCase().endsWith('.wav');

    mediaApi
      .getVerifiedAudioPlayUrl(project.narrationAudio.url, Boolean(isWav))
      .then((blobUrl) => {
        if (!cancelled) {
          setPlayableUrl(blobUrl);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPlayableUrl('');
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Não foi possível validar o arquivo de áudio WAV.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [project.id, project.narrationAudio?.url]);

  const savedScriptText = [project.script.hook, project.script.body, project.script.cta]
    .filter((part) => part && part.trim().length > 0)
    .join('\n\n');

  const sourceText = (
    overrideScriptText !== undefined && overrideScriptText.trim().length > 0
      ? overrideScriptText
      : savedScriptText
  ).trim();

  const charCount = sourceText.length;
  const estimatedChunks = Math.max(1, Math.ceil(charCount / 750));
  const selectedVoiceMeta =
    VOICE_OPTIONS.find((v) => v.id === voiceName) ?? VOICE_OPTIONS[0];

  const handleGenerateNarration = async () => {
    if (sourceText.length < 3) {
      setErrorMsg(
        'O roteiro deste projeto está vazio. Escreva o texto antes de gerar a narração.'
      );
      return;
    }

    setErrorMsg('');
    setIsGenerating(true);
    try {
      const res = await mediaApi.generateFreeTts({
        projectId: project.id,
        text: sourceText,
        voiceName,
        language,
        style,
        speed,
      });

      setProjectNarration(project.id, {
        id: `narr-${Date.now()}`,
        fileName: res.fileName,
        url: res.url,
        mimeType: res.mimeType,
        sizeBytes: res.sizeBytes,
        durationSec: res.durationSec,
        createdAt: new Date().toISOString(),
        source: 'gemini-free',
        voiceName: res.voiceName,
        voiceGender: res.voiceGender,
        language: res.language,
        style: res.style,
        speed: res.speed,
        chunksCount: res.chunksCount,
        validated: res.validated,
      });
      setLoadedDuration(res.durationSec);
      setCurrentTime(0);
      setIsPlaying(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o áudio de narração. Verifique a integração Gemini.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsUploading(true);
    try {
      const uploaded = await mediaApi.uploadFile(project.id, file, file.name, file.type);
      setProjectNarration(project.id, {
        id: `narr-${Date.now()}`,
        fileName: uploaded.fileName,
        url: uploaded.url,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        durationSec: uploaded.durationSec,
        createdAt: new Date().toISOString(),
        source: 'upload',
        voiceName: 'Locução enviada',
      });
      setLoadedDuration(uploaded.durationSec ?? 0);
      setCurrentTime(0);
      setIsPlaying(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao enviar áudio.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const togglePlayPause = async () => {
    const audio = audioRef.current;
    if (!audio || !project.narrationAudio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }
    try {
      setErrorMsg('');
      if (!playableUrl) {
        const verifiedUrl = await mediaApi.getVerifiedAudioPlayUrl(
          project.narrationAudio.url,
          isCurrentNarrationWav
        );
        setPlayableUrl(verifiedUrl);
        audio.src = verifiedUrl;
        audio.load();
      }
      await audio.play();
      setIsPlaying(true);
    } catch (err) {
      setIsPlaying(false);
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'O navegador não conseguiu reproduzir este arquivo de áudio. Verifique se o formato WAV é válido.'
      );
    }
  };

  const handleDownloadWav = async () => {
    if (!project.narrationAudio) return;
    setErrorMsg('');
    setIsDownloading(true);
    try {
      await mediaApi.downloadVerifiedAudioWav(
        project.narrationAudio.url,
        project.narrationAudio.fileName,
        isCurrentNarrationWav
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Falha ao validar ou baixar o arquivo WAV.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = next;
    }
    setCurrentTime(next);
  };

  const effectiveDuration =
    loadedDuration > 0
      ? loadedDuration
      : project.narrationAudio?.durationSec ?? 0;

  return (
    <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#222631] pb-4">
        <div className="flex items-start gap-2.5">
          <Mic className="h-4 w-4 text-[#3B82F6] mt-0.5 shrink-0" />
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              {stepTitle}
            </h3>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              Lê o roteiro completo do projeto ({charCount} caracteres
              {estimatedChunks > 1
                ? ` · divisão contínua em ${estimatedChunks} partes`
                : ''}
              ) e gera arquivo real em .WAV sem cobrança adicional.
            </p>
          </div>
        </div>
        <span className="font-mono text-xs font-medium text-emerald-400 shrink-0">
          Gemini TTS (Gratuito)
        </span>
      </div>

      {/* Controles de Voz, Idioma, Estilo e Velocidade */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
            Voz (Feminina / Masculina)
          </label>
          <select
            value={voiceName}
            onChange={(e) => setVoiceName(e.target.value)}
            aria-label="Selecionar voz da narração"
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
          >
            <optgroup label="Vozes Femininas">
              {VOICE_OPTIONS.filter((v) => v.gender === 'Feminina').map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Vozes Masculinas">
              {VOICE_OPTIONS.filter((v) => v.gender === 'Masculina').map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </optgroup>
          </select>
          <span className="mt-1 block text-[11px] text-[#6B7280]">
            {selectedVoiceMeta.description}
          </span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
            Idioma da fala
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Selecionar idioma da narração"
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
          >
            <option value="Português (BR)">Português (Brasil)</option>
            <option value="Inglês (US)">Inglês (US)</option>
            <option value="Espanhol (LATAM)">Espanhol (LATAM)</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
            Estilo de narração
          </label>
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            aria-label="Selecionar estilo de narração"
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
          >
            {NARRATION_STYLES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
            Velocidade da locução
          </label>
          <select
            value={String(speed)}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Selecionar velocidade da narração"
            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
          >
            {SPEED_OPTIONS.map((sp) => (
              <option key={sp.value} value={String(sp.value)}>
                {sp.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Botões de Ação */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleGenerateNarration}
          disabled={isGenerating || sourceText.length < 3}
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                {estimatedChunks > 1
                  ? `Sintetizando e unindo ${estimatedChunks} partes...`
                  : 'Gerando narração real (.WAV)...'}
              </span>
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5" />
              <span>
                {project.narrationAudio
                  ? 'Gerar nova narração (.WAV)'
                  : 'Gerar narração do roteiro (.WAV)'}
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2.5 text-xs font-medium text-[#E5E7EB] hover:text-white"
        >
          {isUploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5 text-[#60A5FA]" />
          )}
          <span>Enviar áudio próprio (.WAV/.MP3)</span>
        </button>

        <input
          ref={uploadInputRef}
          type="file"
          accept="audio/wav,audio/mpeg,audio/mp3,audio/ogg"
          onChange={handleUploadAudio}
          className="hidden"
        />
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Player Real & Download WAV */}
      {project.narrationAudio ? (
        <div className="rounded-lg border border-[#262B37] bg-[#0D0F13] p-4 space-y-3">
          <audio
            ref={audioRef}
            src={playableUrl || undefined}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration;
              if (Number.isFinite(dur) && dur > 0) {
                setLoadedDuration(dur);
              }
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onEnded={() => {
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            onError={() => {
              if (!playableUrl) return;
              setIsPlaying(false);
              setErrorMsg('Erro ao reproduzir o arquivo WAV validado no navegador.');
            }}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-medium text-white">
                {project.narrationAudio.fileName}
              </p>
              <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                Voz: {project.narrationAudio.voiceName}
                {project.narrationAudio.voiceGender
                  ? ` (${project.narrationAudio.voiceGender})`
                  : ''}
                {project.narrationAudio.style ? ` · ${project.narrationAudio.style}` : ''}
                {project.narrationAudio.speed ? ` · ${project.narrationAudio.speed}x` : ''}
                {project.narrationAudio.chunksCount && project.narrationAudio.chunksCount > 1
                  ? ` · ${project.narrationAudio.chunksCount} partes unidas`
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#D1D5DB]">
              <span>
                Duração:{' '}
                <strong className="text-white">
                  {formatAudioDuration(effectiveDuration)}
                </strong>
              </span>
              <span>
                Tamanho:{' '}
                <strong className="text-white">
                  {formatFileSize(project.narrationAudio.sizeBytes)}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={togglePlayPause}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Reproduzir</span>
                </>
              )}
            </button>

            <div className="flex flex-1 items-center gap-2.5 min-w-[180px]">
              <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                {formatAudioDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={effectiveDuration > 0 ? effectiveDuration : 1}
                step={0.1}
                value={Math.min(currentTime, effectiveDuration || 1)}
                onChange={handleSeek}
                aria-label="Progresso da narração"
                className="flex-1 accent-[#2563EB] cursor-pointer"
              />
              <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                {formatAudioDuration(effectiveDuration)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleDownloadWav}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white disabled:opacity-50"
            >
              {isDownloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#60A5FA]" />
              ) : (
                <Download className="h-3.5 w-3.5 text-[#60A5FA]" />
              )}
              <span>{isDownloading ? 'Validando WAV...' : 'Baixar WAV'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-[#2A303E] bg-[#0D0F13] px-4 py-4 text-xs text-[#9CA3AF]">
          Nenhuma narração gerada para este projeto ainda. Selecione a voz, estilo e velocidade acima e clique em <strong>"Gerar narração do roteiro (.WAV)"</strong>.
        </div>
      )}
    </section>
  );
};
