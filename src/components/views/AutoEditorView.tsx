import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Captions,
  Check,
  Download,
  Film,
  Loader2,
  Music,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { formatFileSize, mediaApi } from '../../services/mediaApi';
import { AutoEditorPreset, TransitionType } from '../../types/studio';
import { NarrationStudioPanel } from '../studio/NarrationStudioPanel';

export const AutoEditorView: React.FC = () => {
  const {
    state,
    selectedProjectId,
    setSelectedProjectId,
    updateProjectEditorPreset,
    setProjectMusic,
    setProjectSubtitles,
    setProjectFinalVideo,
    setActiveSection,
  } = useStudio();

  const currentProject =
    state.projects.find((p) => p.id === selectedProjectId) ?? state.projects[0] ?? null;

  const projectScenes = state.scenes
    .filter((s) => s.projectId === currentProject?.id)
    .sort((a, b) => a.order - b.order);

  const defaultExportAspect: '16:9' | '9:16' = currentProject?.format.includes('9:16')
    ? '9:16'
    : '16:9';

  const [preset, setPreset] = useState<AutoEditorPreset>({
    subtitlesEnabled: true,
    subtitleStyle: 'Minimalista Limpo',
    cutSilence: true,
    pacing: 'Equilibrado',
    zoomMotion: true,
    transitionType: 'fade',
    transitionDurationSec: 0.5,
    audioNormalization: true,
    exportResolution: '1080p Full HD',
  });

  const [exportAspect, setExportAspect] = useState<'16:9' | '9:16'>(defaultExportAspect);
  const [exportRes, setExportRes] = useState<'720p' | '1080p'>('720p');
  const [transitionType, setTransitionType] = useState<TransitionType>('fade');
  const [transitionDurationSec, setTransitionDurationSec] = useState<number>(0.5);
  const [musicVolume, setMusicVolume] = useState(0.2);
  const [srtDraft, setSrtDraft] = useState('');
  const [burnSubtitles, setBurnSubtitles] = useState(true);

  const [isUploadingMusic, setIsUploadingMusic] = useState(false);
  const [isGeneratingSrt, setIsGeneratingSrt] = useState(false);
  const [isSavingSrt, setIsSavingSrt] = useState(false);
  const [isExportingMp4, setIsExportingMp4] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [editorError, setEditorError] = useState('');
  const [lyriaConfirmOpen, setLyriaConfirmOpen] = useState(false);
  const [lyriaInfo, setLyriaInfo] = useState('');

  const musicUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!currentProject) return;
    setPreset(currentProject.editorPreset);
    setExportAspect(defaultExportAspect);
    setTransitionType(currentProject.editorPreset.transitionType ?? 'fade');
    setTransitionDurationSec(currentProject.editorPreset.transitionDurationSec ?? 0.5);
    setMusicVolume(currentProject.musicAudio?.volume ?? 0.2);
    setSrtDraft(currentProject.subtitlesFile?.srtContent || '');
    setEditorError('');
    setLyriaConfirmOpen(false);
    setLyriaInfo('');
    setSavedFeedback(false);
  }, [currentProject?.id, defaultExportAspect]);

  const fullScriptText = currentProject
    ? [currentProject.script.hook, currentProject.script.body, currentProject.script.cta]
        .filter((p) => p && p.trim().length > 0)
        .join('\n\n')
    : '';

  const usableClips = projectScenes
    .map((scene) => {
      if (scene.videoClip?.url) {
        return {
          scene,
          type: 'video' as const,
          fileNameOrUrl: scene.videoClip.url,
          durationSec: scene.durationSec,
          title: scene.title,
        };
      }
      if (scene.customImage?.url) {
        return {
          scene,
          type: 'image' as const,
          fileNameOrUrl: scene.customImage.url,
          durationSec: scene.durationSec,
          title: scene.title,
          cameraMotion: scene.cameraMotion || (preset.zoomMotion ? 'zoom-in' : 'static'),
        };
      }
      return null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const totalSceneDuration = projectScenes.reduce((sum, s) => sum + s.durationSec, 0) || 45;

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProject) return;
    updateProjectEditorPreset(currentProject.id, {
      ...preset,
      transitionType,
      transitionDurationSec,
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2400);
  };

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentProject) return;
    setEditorError('');
    setIsUploadingMusic(true);
    try {
      const uploaded = await mediaApi.uploadFile(currentProject.id, file, file.name, file.type);
      setProjectMusic(currentProject.id, {
        id: `mus-${Date.now()}`,
        fileName: uploaded.fileName,
        url: uploaded.url,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        createdAt: new Date().toISOString(),
        source: 'upload',
        volume: musicVolume,
      });
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Erro ao enviar música de fundo.');
    } finally {
      setIsUploadingMusic(false);
      e.target.value = '';
    }
  };

  const handleCheckLyriaConnector = async () => {
    if (!currentProject) return;
    setLyriaInfo('');
    try {
      await mediaApi.requestPaidMusicAi(currentProject.id);
    } catch (err) {
      setLyriaInfo(err instanceof Error ? err.message : 'Conector pago indisponível.');
    }
  };

  const handleGenerateFreeSubtitles = async () => {
    if (!currentProject) return;
    if (fullScriptText.trim().length < 10) {
      setEditorError('O roteiro deste projeto é muito curto para gerar legendas SRT.');
      return;
    }
    setEditorError('');
    setIsGeneratingSrt(true);
    try {
      const res = await mediaApi.generateFreeSubtitles({
        projectId: currentProject.id,
        scriptText: fullScriptText,
        totalDurationSec: totalSceneDuration,
        language: currentProject.language,
      });
      setSrtDraft(res.srtContent);
      setProjectSubtitles(currentProject.id, {
        id: `srt-${Date.now()}`,
        fileName: res.fileName,
        url: res.url,
        mimeType: res.mimeType,
        sizeBytes: res.sizeBytes,
        createdAt: new Date().toISOString(),
        source: 'gemini-free',
        srtContent: res.srtContent,
      });
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Erro ao gerar legendas.');
    } finally {
      setIsGeneratingSrt(false);
    }
  };

  const handleSaveManualSrt = async () => {
    if (!currentProject || !srtDraft.trim()) return;
    setEditorError('');
    setIsSavingSrt(true);
    try {
      const res = await mediaApi.saveSubtitles(currentProject.id, srtDraft);
      setProjectSubtitles(currentProject.id, {
        id: `srt-${Date.now()}`,
        fileName: res.fileName,
        url: res.url,
        mimeType: res.mimeType,
        sizeBytes: res.sizeBytes,
        createdAt: new Date().toISOString(),
        source: 'local-render',
        srtContent: res.srtContent,
      });
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Erro ao salvar SRT.');
    } finally {
      setIsSavingSrt(false);
    }
  };

  const handleExportFinalMp4 = async () => {
    if (!currentProject) return;
    if (usableClips.length === 0) {
      setEditorError(
        'Para exportar um MP4 real, envie ao menos 1 clipe MP4/WebM (no Estúdio de vídeos) ou 1 imagem real nas cenas (no Estúdio de imagens).'
      );
      return;
    }

    setEditorError('');
    setIsExportingMp4(true);
    try {
      const nextPreset: AutoEditorPreset = {
        ...preset,
        transitionType,
        transitionDurationSec,
      };
      updateProjectEditorPreset(currentProject.id, nextPreset);
      const rendered = await mediaApi.exportFinalMp4({
        projectId: currentProject.id,
        aspectRatio: exportAspect,
        resolution: exportRes,
        clips: usableClips.map((c) => ({
          type: c.type,
          fileNameOrUrl: c.fileNameOrUrl,
          durationSec: c.durationSec,
          title: c.title,
          cameraMotion: c.cameraMotion,
        })),
        narrationFileName: currentProject.narrationAudio?.url,
        musicFileName: currentProject.musicAudio?.url,
        musicVolume,
        srtContent: preset.subtitlesEnabled && burnSubtitles ? srtDraft : undefined,
        burnSubtitles: Boolean(preset.subtitlesEnabled && burnSubtitles && srtDraft.trim()),
        zoomMotion: preset.zoomMotion,
        transitionType,
        transitionDurationSec,
      });

      setProjectFinalVideo(currentProject.id, {
        id: `mp4-${Date.now()}`,
        fileName: rendered.fileName,
        url: rendered.url,
        mimeType: 'video/mp4',
        sizeBytes: rendered.sizeBytes,
        createdAt: new Date().toISOString(),
        source: 'local-render',
        aspectRatio: exportAspect,
        durationSec: rendered.durationSec,
        resolutionLabel: rendered.resolutionLabel,
      });
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Falha ao renderizar MP4 final.');
    } finally {
      setIsExportingMp4(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-semibold text-white">
              Editor automático (Montagem & Exportação MP4)
            </h2>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              FFMPEG GRATUITO · R$ 0,00
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Sequencia clipes ou imagens com zoom e transições via FFmpeg, sincroniza narração WAV, mixa música, grava legendas e exporta MP4 final
          </p>
        </div>

        {currentProject && (
          <select
            value={currentProject.id}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            aria-label="Selecionar projeto"
            className="rounded-lg border border-[#262B37] bg-[#14161B] px-3 py-2 text-xs font-medium text-white focus:border-[#3B82F6] focus:outline-none max-w-xs"
          >
            {state.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {!currentProject ? (
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-8 text-center text-sm text-[#9CA3AF]">
          Selecione ou crie um projeto para montar e exportar o vídeo final.
        </div>
      ) : (
        <>
          {editorError && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{editorError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Coluna Esquerda: Timeline, Áudio, Música e Legendas */}
            <div className="xl:col-span-7 space-y-6">
              {/* 1. Sequência de Clipes */}
              <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222631] pb-3.5">
                  <div className="flex items-center gap-2">
                    <Film className="h-4 w-4 text-[#3B82F6]" />
                    <h3 className="font-display text-sm font-semibold text-white">
                      1. Sequência de cenas ({usableClips.length}/{projectScenes.length} com mídia real)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('video-studio')}
                    className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                  >
                    Enviar/gerenciar clipes no Estúdio de vídeos
                  </button>
                </div>

                {projectScenes.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF]">
                    Nenhuma cena criada neste projeto. Divida o roteiro em cenas no Estúdio de vídeos ou de imagens.
                  </p>
                ) : (
                  <div className="divide-y divide-[#222631] rounded-lg border border-[#222631] bg-[#0D0F13]">
                    {projectScenes.map((scene) => {
                      const hasVideo = Boolean(scene.videoClip?.url);
                      const hasImg = Boolean(scene.customImage?.url);
                      return (
                        <div
                          key={scene.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[#60A5FA] mr-2">
                              #{String(scene.order).padStart(2, '0')}
                            </span>
                            <span className="font-medium text-[#F3F4F6]">{scene.title}</span>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-[11px]">
                            <span className="text-[#9CA3AF]">{scene.durationSec}s</span>
                            {hasVideo ? (
                              <span className="text-emerald-400">Clipe MP4/WebM</span>
                            ) : hasImg ? (
                              <span className="text-[#60A5FA]">Imagem real</span>
                            ) : (
                              <span className="text-amber-300">Sem mídia</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 2. Narração Sincronizada (TTS Gratuito ou Upload) */}
              <NarrationStudioPanel
                project={currentProject}
                stepTitle="2. Narração sincronizada do roteiro (.WAV)"
              />

              {/* 3. Música e Efeitos Sonoros */}
              <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222631] pb-3.5">
                  <div className="flex items-center gap-2">
                    <Music className="h-4 w-4 text-[#3B82F6]" />
                    <h3 className="font-display text-sm font-semibold text-white">
                      3. Música de fundo e SFX
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => musicUploadRef.current?.click()}
                      disabled={isUploadingMusic}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:text-white"
                    >
                      {isUploadingMusic ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5 text-[#60A5FA]" />
                      )}
                      <span>Enviar MP3 / WAV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setLyriaConfirmOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-1.5 text-xs font-medium text-[#9CA3AF] hover:text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                      <span>Lyria IA (Manual · ~R$ 0,35)</span>
                    </button>
                    <input
                      ref={musicUploadRef}
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg"
                      onChange={handleUploadMusic}
                      className="hidden"
                    />
                  </div>
                </div>

                {lyriaConfirmOpen && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs">
                    <span className="text-amber-200">
                      Custo total estimado da trilha por IA (Google Lyria): <strong>R$ 0,35</strong>. Deseja verificar/solicitar?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLyriaConfirmOpen(false);
                          handleCheckLyriaConnector();
                        }}
                        className="rounded-md bg-amber-600 px-3 py-1 font-medium text-white hover:bg-amber-500"
                      >
                        Confirmar (R$ 0,35)
                      </button>
                      <button
                        type="button"
                        onClick={() => setLyriaConfirmOpen(false)}
                        className="text-[#D1D5DB] hover:text-white"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {lyriaInfo && (
                  <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-200">
                    {lyriaInfo}
                  </div>
                )}

                {currentProject.musicAudio ? (
                  <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#E5E7EB]">
                        {currentProject.musicAudio.fileName} ·{' '}
                        {formatFileSize(currentProject.musicAudio.sizeBytes)}
                      </span>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-2 text-[#9CA3AF]">
                          <span>Volume mixagem: {Math.round(musicVolume * 100)}%</span>
                          <input
                            type="range"
                            min={0.05}
                            max={0.6}
                            step={0.05}
                            value={musicVolume}
                            onChange={(e) => setMusicVolume(Number(e.target.value))}
                            className="w-24 accent-[#2563EB]"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            setEditorError('');
                            try {
                              await mediaApi.downloadVerifiedMediaBlob(
                                currentProject.musicAudio!.url,
                                currentProject.musicAudio!.fileName,
                                currentProject.musicAudio!.mimeType
                              );
                            } catch (err) {
                              setEditorError(
                                err instanceof Error ? err.message : 'Erro ao baixar música.'
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Baixar</span>
                        </button>
                      </div>
                    </div>
                    <audio src={currentProject.musicAudio.url} controls className="w-full h-9" />
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7280]">
                    Opcional: envie uma faixa MP3 ou WAV livre de direitos para mixagem automática abaixo da narração.
                  </p>
                )}
              </section>

              {/* 4. Legendas (.SRT) */}
              <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222631] pb-3.5">
                  <div className="flex items-center gap-2">
                    <Captions className="h-4 w-4 text-[#3B82F6]" />
                    <h3 className="font-display text-sm font-semibold text-white">
                      4. Legendas automáticas (.SRT)
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateFreeSubtitles}
                      disabled={isGeneratingSrt}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                    >
                      {isGeneratingSrt ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Captions className="h-3.5 w-3.5" />
                      )}
                      <span>Gerar legendas com IA (Gratuito)</span>
                    </button>
                    {currentProject.subtitlesFile && (
                      <button
                        type="button"
                        onClick={async () => {
                          setEditorError('');
                          try {
                            await mediaApi.downloadVerifiedMediaBlob(
                              currentProject.subtitlesFile!.url,
                              currentProject.subtitlesFile!.fileName,
                              'text/plain;charset=utf-8'
                            );
                          } catch (err) {
                            setEditorError(
                              err instanceof Error ? err.message : 'Erro ao baixar arquivo SRT.'
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5 text-[#60A5FA]" />
                        <span>Baixar .SRT</span>
                      </button>
                    )}
                  </div>
                </div>

                <textarea
                  rows={6}
                  value={srtDraft}
                  onChange={(e) => setSrtDraft(e.target.value)}
                  placeholder="1&#10;00:00:00,000 --> 00:00:04,500&#10;Exemplo de legenda sincronizada..."
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2.5 font-mono text-xs text-[#E5E7EB] placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={burnSubtitles}
                      onChange={(e) => setBurnSubtitles(e.target.checked)}
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                    <span>Gravar legendas visíveis no vídeo final MP4</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleSaveManualSrt}
                    disabled={isSavingSrt || !srtDraft.trim()}
                    className="rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:text-white disabled:opacity-50"
                  >
                    {isSavingSrt ? 'Salvando...' : 'Salvar arquivo .SRT'}
                  </button>
                </div>
              </section>
            </div>

            {/* Coluna Direita: Regras de Edição + Exportação Final MP4 */}
            <aside className="xl:col-span-5 space-y-6">
              {/* Exportação Final MP4 Real */}
              <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-5">
                <div className="border-b border-[#222631] pb-4">
                  <h3 className="font-display text-base font-semibold text-white">
                    Exportar vídeo final (.MP4)
                  </h3>
                  <p className="mt-1 text-xs text-[#9CA3AF]">
                    Montagem real via FFmpeg no servidor combinando os clipes das cenas, narração, música e legendas. Custo: R$ 0,00.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                      Formato de exportação
                    </label>
                    <select
                      value={exportAspect}
                      onChange={(e) => setExportAspect(e.target.value as '16:9' | '9:16')}
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                    >
                      <option value="16:9">16:9 (YouTube)</option>
                      <option value="9:16">9:16 (Shorts / TikTok)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                      Resolução MP4
                    </label>
                    <select
                      value={exportRes}
                      onChange={(e) => setExportRes(e.target.value as '720p' | '1080p')}
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                    >
                      <option value="720p">720p HD (Rápido)</option>
                      <option value="1080p">1080p Full HD</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                      Transição entre cenas
                    </label>
                    <select
                      value={transitionType}
                      onChange={(e) => setTransitionType(e.target.value as TransitionType)}
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                    >
                      <option value="fade">Fade suave</option>
                      <option value="dissolve">Dissolver</option>
                      <option value="slideleft">Deslizar para esquerda</option>
                      <option value="wipeleft">Varredura horizontal</option>
                      <option value="cut">Corte seco (sem transição)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                      Duração da transição
                    </label>
                    <select
                      value={transitionDurationSec}
                      onChange={(e) => setTransitionDurationSec(Number(e.target.value))}
                      disabled={transitionType === 'cut'}
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none disabled:opacity-50"
                    >
                      <option value={0.4}>0.4s (Ágil)</option>
                      <option value={0.5}>0.5s (Equilibrada)</option>
                      <option value={0.8}>0.8s (Cinematográfica)</option>
                      <option value={1.0}>1.0s (Suave)</option>
                    </select>
                  </div>
                </div>

                <dl className="space-y-2 rounded-lg border border-[#222631] bg-[#0D0F13] p-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#6B7280]">Clipes/imagens utilizáveis</dt>
                    <dd className="font-mono text-white">{usableClips.length}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#6B7280]">Narração</dt>
                    <dd className="text-white">
                      {currentProject.narrationAudio ? 'Pronta (.WAV)' : 'Não anexada'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#6B7280]">Música de fundo</dt>
                    <dd className="text-white">
                      {currentProject.musicAudio ? 'Anexada' : 'Opcional (vazia)'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#6B7280]">Legendas SRT</dt>
                    <dd className="text-white">
                      {srtDraft.trim() ? 'Disponíveis' : 'Sem legendas'}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={handleExportFinalMp4}
                  disabled={isExportingMp4 || usableClips.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {isExportingMp4 ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Renderizando vídeo MP4 final...</span>
                    </>
                  ) : (
                    <>
                      <Film className="h-4 w-4" />
                      <span>Montar e exportar MP4 final ({exportAspect})</span>
                    </>
                  )}
                </button>

                {currentProject.finalVideo && (
                  <div className="space-y-3 border-t border-[#222631] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-emerald-400">
                        Vídeo final MP4 disponível
                      </span>
                      <span className="font-mono text-[#9CA3AF]">
                        {currentProject.finalVideo.resolutionLabel} ·{' '}
                        {currentProject.finalVideo.durationSec}s ·{' '}
                        {formatFileSize(currentProject.finalVideo.sizeBytes)}
                      </span>
                    </div>

                    <video
                      src={currentProject.finalVideo.url}
                      controls
                      className="w-full rounded-lg border border-[#222631] bg-black max-h-72"
                    />

                    <button
                      type="button"
                      onClick={async () => {
                        setEditorError('');
                        try {
                          await mediaApi.downloadVerifiedMediaBlob(
                            currentProject.finalVideo!.url,
                            currentProject.finalVideo!.fileName,
                            'video/mp4'
                          );
                        } catch (err) {
                          setEditorError(
                            err instanceof Error ? err.message : 'Erro ao baixar MP4 final.'
                          );
                        }
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#262B37] bg-[#181B22] px-4 py-2.5 text-xs font-medium text-white hover:border-[#3B82F6]/60"
                    >
                      <Download className="h-3.5 w-3.5 text-[#60A5FA]" />
                      <span>Baixar Vídeo Final (.MP4)</span>
                    </button>
                  </div>
                )}
              </section>

              {/* Preset de Regras do Editor */}
              <form
                onSubmit={handleSavePreset}
                className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4"
              >
                <h3 className="font-display text-sm font-semibold text-white">
                  Preferências de montagem do projeto
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[#9CA3AF]">Ritmo de cortes</label>
                    <select
                      value={preset.pacing}
                      onChange={(e) =>
                        setPreset((p) => ({
                          ...p,
                          pacing: e.target.value as AutoEditorPreset['pacing'],
                        }))
                      }
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                    >
                      <option value="Dinâmico (TikTok/Shorts)">Dinâmico (TikTok/Shorts)</option>
                      <option value="Equilibrado">Equilibrado</option>
                      <option value="Contemplativo (Documentário)">Contemplativo</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-[#9CA3AF]">Estilo de legenda</label>
                    <select
                      value={preset.subtitleStyle}
                      onChange={(e) =>
                        setPreset((p) => ({
                          ...p,
                          subtitleStyle: e.target.value as AutoEditorPreset['subtitleStyle'],
                        }))
                      }
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                    >
                      <option value="Minimalista Limpo">Minimalista Limpo</option>
                      <option value="Destaque Palavra-Chave">Destaque Palavra-Chave</option>
                      <option value="Legenda Editorial">Legenda Editorial</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <label className="flex items-center justify-between rounded-lg border border-[#222631] bg-[#0D0F13] px-3.5 py-2.5 cursor-pointer">
                    <span className="text-[#E5E7EB]">Movimento Ken Burns em imagens</span>
                    <input
                      type="checkbox"
                      checked={preset.zoomMotion}
                      onChange={(e) =>
                        setPreset((p) => ({ ...p, zoomMotion: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-lg border border-[#222631] bg-[#0D0F13] px-3.5 py-2.5 cursor-pointer">
                    <span className="text-[#E5E7EB]">Normalização de áudio (-14 LUFS)</span>
                    <input
                      type="checkbox"
                      checked={preset.audioNormalization}
                      onChange={(e) =>
                        setPreset((p) => ({ ...p, audioNormalization: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#2563EB]"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-[#6B7280]">
                    {savedFeedback ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                        Preset salvo
                      </span>
                    ) : (
                      'Salvo localmente'
                    )}
                  </span>
                  <button
                    type="submit"
                    className="rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2 text-xs font-medium text-white hover:border-[#3B82F6]/60"
                  >
                    Salvar preferências
                  </button>
                </div>
              </form>
            </aside>
          </div>
        </>
      )}
    </div>
  );
};
