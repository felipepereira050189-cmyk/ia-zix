import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Film,
  Image as ImageIcon,
  Loader2,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import {
  ConnectorStatusItem,
  formatFileSize,
  mediaApi,
} from '../../services/mediaApi';
import { storyboardApi } from '../../services/storyboardApi';
import { renderFreeSceneImageBlob } from '../../services/thumbnailRenderer';
import { CameraMotionType, SceneAsset, VisualStyle } from '../../types/studio';

type VideoProviderId = 'gemini-omni' | 'runway' | 'kling' | 'luma';

const PROVIDER_TO_CONNECTOR: Record<VideoProviderId, string> = {
  'gemini-omni': 'gemini-omni-video',
  runway: 'runway-video',
  kling: 'kling-video',
  luma: 'luma-video',
};

const CAMERA_MOTION_LABELS: Record<CameraMotionType, string> = {
  'zoom-in': 'Zoom In suave',
  'zoom-out': 'Zoom Out (revelação)',
  'pan-left': 'Pan Direita → Esquerda',
  'pan-right': 'Pan Esquerda → Direita',
  static: 'Estático (sem movimento)',
};

export const VideoStudioView: React.FC = () => {
  const {
    state,
    selectedProjectId,
    setSelectedProjectId,
    replaceProjectScenes,
    updateScene,
    updateProjectStage,
    updateProjectProductionMode,
    setActiveSection,
  } = useStudio();

  const currentProject =
    state.projects.find((p) => p.id === selectedProjectId) ?? state.projects[0] ?? null;

  const projectScenes = state.scenes
    .filter((s) => s.projectId === currentProject?.id)
    .sort((a, b) => a.order - b.order);

  const defaultAspectRatio: '16:9' | '9:16' = currentProject?.format.includes('9:16')
    ? '9:16'
    : '16:9';

  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>(defaultAspectRatio);
  const [sceneDuration, setSceneDuration] = useState<number>(6);
  const [defaultMotion, setDefaultMotion] = useState<CameraMotionType>('zoom-in');
  const [visualStyle, setVisualStyle] = useState<VisualStyle>(
    currentProject?.visualStyle ?? 'Cinematográfico Realista'
  );

  // Provedores pagos DESATIVADOS por padrão — seleção apenas manual e explícita
  const [showPaidManualPanel, setShowPaidManualPanel] = useState(false);
  const [selectedPaidProvider, setSelectedPaidProvider] = useState<VideoProviderId | ''>('');
  const [connectors, setConnectors] = useState<ConnectorStatusItem[]>([]);

  const [isSplitting, setIsSplitting] = useState(false);
  const [isBatchAnimating, setIsBatchAnimating] = useState(false);
  const [batchProgressText, setBatchProgressText] = useState('');
  const [generatingSceneId, setGeneratingSceneId] = useState<string | null>(null);
  const [animatingSceneId, setAnimatingSceneId] = useState<string | null>(null);
  const [renderingImgSceneId, setRenderingImgSceneId] = useState<string | null>(null);
  const [uploadingSceneId, setUploadingSceneId] = useState<string | null>(null);
  const [confirmCostScene, setConfirmCostScene] = useState<SceneAsset | null>(null);
  const [previewClipModal, setPreviewClipModal] = useState<{
    title: string;
    url: string;
    fileName: string;
  } | null>(null);
  const [statusError, setStatusError] = useState('');
  const [statusSuccess, setStatusSuccess] = useState('');

  useEffect(() => {
    mediaApi
      .getIntegrationsStatus()
      .then(setConnectors)
      .catch(() => setConnectors([]));
  }, []);

  useEffect(() => {
    if (!currentProject) return;
    setAspectRatio(defaultAspectRatio);
    setVisualStyle(currentProject.visualStyle);
    setStatusError('');
    setStatusSuccess('');
    setConfirmCostScene(null);
    setShowPaidManualPanel(false);
    setSelectedPaidProvider('');
  }, [currentProject?.id, defaultAspectRatio]);

  const activePaidConnector = selectedPaidProvider
    ? connectors.find((c) => c.id === PROVIDER_TO_CONNECTOR[selectedPaidProvider])
    : undefined;

  const ffmpegConnector = connectors.find((c) => c.id === 'local-ffmpeg-animator');

  const fullScriptText = currentProject
    ? [currentProject.script.hook, currentProject.script.body, currentProject.script.cta]
        .filter((part) => part && part.trim().length > 0)
        .join(' ')
    : '';

  const hasValidScript = fullScriptText.trim().length >= 10;
  const totalSceneDuration = projectScenes.reduce((sum, s) => sum + s.durationSec, 0);
  const clipsReadyCount = projectScenes.filter((s) => Boolean(s.videoClip?.url)).length;
  const imagesReadyCount = projectScenes.filter(
    (s) => Boolean(s.customImage?.url || s.previewImage)
  ).length;

  const ensureSceneLocalImage = async (scene: SceneAsset): Promise<string> => {
    if (!currentProject) throw new Error('Projeto não selecionado.');
    if (scene.customImage?.url) {
      return scene.customImage.url;
    }

    let imageBlob: Blob;
    let fileName = `cena_${String(scene.order).padStart(2, '0')}_visual.png`;

    if (scene.previewImage) {
      try {
        const res = await fetch(scene.previewImage);
        if (res.ok) {
          imageBlob = await res.blob();
        } else {
          imageBlob = await renderFreeSceneImageBlob({
            sceneOrder: scene.order,
            title: scene.title,
            visualDescription: scene.visualDescription,
            scriptExcerpt: scene.scriptExcerpt,
            framing: scene.framing,
            visualStyle,
            aspectRatio,
            projectTitle: currentProject.title,
          });
        }
      } catch {
        imageBlob = await renderFreeSceneImageBlob({
          sceneOrder: scene.order,
          title: scene.title,
          visualDescription: scene.visualDescription,
          scriptExcerpt: scene.scriptExcerpt,
          framing: scene.framing,
          visualStyle,
          aspectRatio,
          projectTitle: currentProject.title,
        });
      }
    } else {
      imageBlob = await renderFreeSceneImageBlob({
        sceneOrder: scene.order,
        title: scene.title,
        visualDescription: scene.visualDescription,
        scriptExcerpt: scene.scriptExcerpt,
        framing: scene.framing,
        visualStyle,
        aspectRatio,
        projectTitle: currentProject.title,
      });
    }

    const uploaded = await mediaApi.uploadFile(
      currentProject.id,
      imageBlob,
      fileName,
      imageBlob.type || 'image/png'
    );

    updateScene(scene.id, {
      previewImage: uploaded.url,
      customImage: {
        id: `img-${Date.now()}`,
        fileName: uploaded.fileName,
        url: uploaded.url,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        createdAt: new Date().toISOString(),
        source: 'local-render',
      },
    });

    return uploaded.url;
  };

  const handleAutoSplitScript = async () => {
    if (!currentProject) return;
    if (!hasValidScript) {
      setStatusError(
        'O roteiro deste projeto está vazio ou curto. Escreva o roteiro antes de dividir em cenas.'
      );
      return;
    }
    setStatusError('');
    setStatusSuccess('');
    setIsSplitting(true);
    try {
      const result = await storyboardApi.generateStoryboard({
        ...currentProject,
        visualStyle,
      });
      replaceProjectScenes(
        currentProject.id,
        result.scenes.map((scene, idx) => {
          const motions: CameraMotionType[] = ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'];
          return {
            order: scene.order,
            title: scene.title,
            scriptExcerpt: scene.scriptExcerpt,
            visualDescription: scene.visualDescription,
            prompt: scene.prompt,
            framing: scene.framing,
            aspectRatio,
            durationSec: scene.durationSec || sceneDuration,
            cameraMotion: motions[idx % motions.length],
            status: 'Rascunho',
            generatedByAI: true,
          };
        }),
        result.continuityGuide
      );
      setStatusSuccess(
        `${result.scenes.length} cenas criadas gratuitamente! Agora envie imagens/MP4 ou gere clipes animados pelo FFmpeg.`
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao dividir roteiro em cenas.');
    } finally {
      setIsSplitting(false);
    }
  };

  const handleGenerateFreeSceneImage = async (scene: SceneAsset) => {
    if (!currentProject) return;
    setStatusError('');
    setStatusSuccess('');
    setRenderingImgSceneId(scene.id);
    try {
      const blob = await renderFreeSceneImageBlob({
        sceneOrder: scene.order,
        title: scene.title,
        visualDescription: scene.visualDescription,
        scriptExcerpt: scene.scriptExcerpt,
        framing: scene.framing,
        visualStyle,
        aspectRatio,
        projectTitle: currentProject.title,
      });
      const uploaded = await mediaApi.uploadFile(
        currentProject.id,
        blob,
        `cena_${String(scene.order).padStart(2, '0')}_gratis.png`,
        'image/png'
      );
      updateScene(scene.id, {
        previewImage: uploaded.url,
        customImage: {
          id: `img-${Date.now()}`,
          fileName: uploaded.fileName,
          url: uploaded.url,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          createdAt: new Date().toISOString(),
          source: 'local-render',
        },
        status: scene.videoClip ? 'Pronto' : 'Rascunho',
      });
      setStatusSuccess(`Imagem gratuita da Cena ${scene.order} gerada e salva (R$ 0,00).`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao gerar imagem gratuita.');
    } finally {
      setRenderingImgSceneId(null);
    }
  };

  const handleUploadSceneImage = async (scene: SceneAsset, file: File) => {
    if (!currentProject) return;
    setStatusError('');
    setStatusSuccess('');
    setUploadingSceneId(scene.id);
    try {
      const uploaded = await mediaApi.uploadFile(currentProject.id, file, file.name, file.type);
      updateScene(scene.id, {
        previewImage: uploaded.url,
        customImage: {
          id: `img-${Date.now()}`,
          fileName: uploaded.fileName,
          url: uploaded.url,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          createdAt: new Date().toISOString(),
          source: 'upload',
        },
      });
      setStatusSuccess(`Imagem real enviada na Cena ${scene.order}. Clique em "Animar em MP4" para gerar o clipe.`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao enviar imagem da cena.');
    } finally {
      setUploadingSceneId(null);
    }
  };

  const handleAnimateSceneImageToMp4 = async (scene: SceneAsset) => {
    if (!currentProject) return;
    setStatusError('');
    setStatusSuccess('');
    setAnimatingSceneId(scene.id);
    try {
      const imageUrl = await ensureSceneLocalImage(scene);
      const motion: CameraMotionType = scene.cameraMotion || defaultMotion;
      const animated = await mediaApi.animateImageToMp4({
        projectId: currentProject.id,
        sceneOrder: scene.order,
        imageFileNameOrUrl: imageUrl,
        durationSec: scene.durationSec || sceneDuration,
        aspectRatio,
        resolution: '720p',
        cameraMotion: motion,
      });

      updateScene(scene.id, {
        cameraMotion: motion,
        videoClip: {
          id: `clip-${Date.now()}`,
          fileName: animated.fileName,
          url: animated.url,
          mimeType: 'video/mp4',
          sizeBytes: animated.sizeBytes,
          createdAt: new Date().toISOString(),
          source: 'local-render',
          durationSec: animated.durationSec,
          resolutionLabel: animated.resolutionLabel,
        },
        status: 'Pronto',
      });
      setStatusSuccess(
        `Clipe MP4 da Cena ${scene.order} animado via FFmpeg (${CAMERA_MOTION_LABELS[motion]}) · R$ 0,00.`
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Erro ao animar imagem em vídeo MP4 via FFmpeg.'
      );
    } finally {
      setAnimatingSceneId(null);
    }
  };

  const handleBatchAnimateAllFree = async () => {
    if (!currentProject || projectScenes.length === 0) return;
    setStatusError('');
    setStatusSuccess('');
    setIsBatchAnimating(true);
    let generatedCount = 0;
    try {
      for (let i = 0; i < projectScenes.length; i++) {
        const scene = projectScenes[i];
        setBatchProgressText(
          `Processando Cena ${i + 1} de ${projectScenes.length} com FFmpeg (R$ 0,00)...`
        );
        // Preserva vídeos MP4 já enviados pelo usuário
        if (scene.videoClip?.source === 'upload') {
          continue;
        }
        const imageUrl = await ensureSceneLocalImage(scene);
        const motion: CameraMotionType = scene.cameraMotion || defaultMotion;
        const animated = await mediaApi.animateImageToMp4({
          projectId: currentProject.id,
          sceneOrder: scene.order,
          imageFileNameOrUrl: imageUrl,
          durationSec: scene.durationSec || sceneDuration,
          aspectRatio,
          resolution: '720p',
          cameraMotion: motion,
        });

        updateScene(scene.id, {
          cameraMotion: motion,
          videoClip: {
            id: `clip-${Date.now()}-${i}`,
            fileName: animated.fileName,
            url: animated.url,
            mimeType: 'video/mp4',
            sizeBytes: animated.sizeBytes,
            createdAt: new Date().toISOString(),
            source: 'local-render',
            durationSec: animated.durationSec,
            resolutionLabel: animated.resolutionLabel,
          },
          status: 'Pronto',
        });
        generatedCount++;
      }
      setStatusSuccess(
        `${generatedCount} clipe(s) MP4 animados com sucesso pelo motor gratuito FFmpeg (R$ 0,00).`
      );
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Erro ao animar cenas em lote com FFmpeg.'
      );
    } finally {
      setIsBatchAnimating(false);
      setBatchProgressText('');
    }
  };

  const handleUploadSceneClip = async (scene: SceneAsset, file: File) => {
    if (!currentProject) return;
    setStatusError('');
    setStatusSuccess('');
    setUploadingSceneId(scene.id);
    try {
      const uploaded = await mediaApi.uploadFile(currentProject.id, file, file.name, file.type);
      updateScene(scene.id, {
        videoClip: {
          id: `clip-${Date.now()}`,
          fileName: uploaded.fileName,
          url: uploaded.url,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          createdAt: new Date().toISOString(),
          source: 'upload',
          durationSec: uploaded.durationSec || scene.durationSec,
        },
        durationSec: uploaded.durationSec
          ? Math.max(2, Math.round(uploaded.durationSec))
          : scene.durationSec,
        status: 'Pronto',
      });
      setStatusSuccess(`Clipe MP4/WebM próprio anexado na Cena ${scene.order}.`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao enviar clipe MP4/WebM.');
    } finally {
      setUploadingSceneId(null);
    }
  };

  const handleConfirmPaidGenerateClip = async (scene: SceneAsset) => {
    if (!currentProject || !selectedPaidProvider) return;
    setStatusError('');
    setStatusSuccess('');
    setGeneratingSceneId(scene.id);
    try {
      const generated = await mediaApi.requestPaidVideoClip({
        projectId: currentProject.id,
        sceneOrder: scene.order,
        provider: selectedPaidProvider,
        prompt: `${
          currentProject.storyboardContinuity
            ? `Continuidade: ${currentProject.storyboardContinuity}. `
            : ''
        }${scene.prompt} | Estilo: ${visualStyle}`,
        aspectRatio,
        durationSec: scene.durationSec || sceneDuration,
        confirmPaidCost: true,
      });
      updateScene(scene.id, {
        videoClip: {
          id: `clip-${Date.now()}`,
          fileName: generated.fileName,
          url: generated.url,
          mimeType: generated.mimeType,
          sizeBytes: generated.sizeBytes,
          createdAt: new Date().toISOString(),
          source: 'paid-connector',
          durationSec: scene.durationSec,
        },
        status: 'Pronto',
      });
      setConfirmCostScene(null);
      setStatusSuccess(`Clipe pago gerado e salvo na Cena ${scene.order}.`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Conector de vídeo pago não configurado.');
      setConfirmCostScene(null);
    } finally {
      setGeneratingSceneId(null);
    }
  };

  const handleDownloadClipBlob = async (url: string, fileName: string) => {
    setStatusError('');
    try {
      await mediaApi.downloadVerifiedMediaBlob(url, fileName, 'video/mp4');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Erro ao baixar clipe MP4.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-semibold text-white">
              Estúdio de Vídeos — Modo Gratuito
            </h2>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              MODO GRATUITO ATIVO · R$ 0,00
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Produza vídeos completos sem cobranças usando imagens reais/gratuitas + animação de câmera via FFmpeg + clipes MP4 próprios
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
          Cadastre um projeto para produzir os clipes de vídeo das cenas.
        </div>
      ) : (
        <>
          {/* Painel Principal: Modo Gratuito por Padrão */}
          <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#222631] pb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  {currentProject.title}
                </h3>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  {projectScenes.length} cenas · {imagesReadyCount} imagens · {clipsReadyCount} clipes MP4 prontos · Duração mapeada{' '}
                  <span className="font-mono text-white">{totalSceneDuration}s</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleAutoSplitScript}
                  disabled={isSplitting || !hasValidScript}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white disabled:opacity-50"
                >
                  {isSplitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#60A5FA]" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5 text-[#60A5FA]" />
                  )}
                  <span>
                    {projectScenes.length > 0
                      ? 'Reanalisar roteiro em cenas (Gratuito)'
                      : 'Dividir roteiro em cenas (Gratuito)'}
                  </span>
                </button>

                {projectScenes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleBatchAnimateAllFree}
                    disabled={isBatchAnimating || !ffmpegConnector?.configured}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    {isBatchAnimating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isBatchAnimating
                        ? batchProgressText || 'Animando cenas...'
                        : 'Gerar e animar todas as cenas (FFmpeg Gratuito)'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    updateProjectStage(currentProject.id, 'Edição');
                    setActiveSection('auto-editor');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Montar no Editor Automático</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Parâmetros Gratuitos do Motor FFmpeg */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Proporção dos clipes
                </label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16')}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="16:9">16:9 (YouTube Horizontal)</option>
                  <option value="9:16">9:16 (Shorts / TikTok)</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Duração padrão por cena
                </label>
                <select
                  value={sceneDuration}
                  onChange={(e) => setSceneDuration(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value={5}>5 segundos</option>
                  <option value={6}>6 segundos</option>
                  <option value={8}>8 segundos</option>
                  <option value={10}>10 segundos</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Movimento de câmera padrão (FFmpeg)
                </label>
                <select
                  value={defaultMotion}
                  onChange={(e) => setDefaultMotion(e.target.value as CameraMotionType)}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {Object.entries(CAMERA_MOTION_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Estilo visual contínuo
                </label>
                <select
                  value={visualStyle}
                  onChange={(e) => setVisualStyle(e.target.value as VisualStyle)}
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="Cinematográfico Realista">Cinematográfico Realista</option>
                  <option value="Documentário Editorial">Documentário Editorial</option>
                  <option value="Animação 3D Estilizada">Animação 3D Estilizada</option>
                  <option value="Minimalista Corporativo">Minimalista Corporativo</option>
                  <option value="Dark Storytelling">Dark Storytelling</option>
                </select>
              </div>
            </div>

            {/* Banner Transparente do Motor Gratuito */}
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-4 text-xs text-[#D1D5DB] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-emerald-300">
                  Motor local ativo: FFmpeg Imagem → Vídeo MP4 (R$ 0,00)
                </span>
                <span className="font-mono text-emerald-400">
                  {ffmpegConnector?.configured ? 'FFmpeg pronto no servidor' : 'Verificando FFmpeg...'}
                </span>
              </div>
              <p className="text-[#9CA3AF]">
                Neste modo padrão, nenhum provedor pago (Gemini Omni / Veo / Runway / Kling) é selecionado ou cobrado. Envie suas imagens reais ou gere visuais gratuitos e anime cada cena em MP4 com zoom e movimento de câmera, ou envie seus próprios clipes MP4.
              </p>
            </div>

            {/* Opção Manual Recolhida para Provedores Pagos */}
            <div className="rounded-lg border border-[#222631] bg-[#0D0F13]">
              <button
                type="button"
                onClick={() => {
                  const next = !showPaidManualPanel;
                  setShowPaidManualPanel(next);
                  if (!next) {
                    setSelectedPaidProvider('');
                    setConfirmCostScene(null);
                  }
                }}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium text-[#9CA3AF] hover:text-white"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    Provedores pagos por IA (Gemini Omni / Veo, Runway, Kling, Luma) — Opção manual avançada (desativado por padrão)
                  </span>
                </span>
                {showPaidManualPanel ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showPaidManualPanel && (
                <div className="border-t border-[#222631] p-4 space-y-3">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-end">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                        Selecionar provedor pago manualmente (nenhum pré-selecionado)
                      </label>
                      <select
                        value={selectedPaidProvider}
                        onChange={(e) => {
                          const val = e.target.value as VideoProviderId | '';
                          setSelectedPaidProvider(val);
                          setConfirmCostScene(null);
                          if (val && currentProject.productionMode !== 'paid-manual') {
                            updateProjectProductionMode(currentProject.id, 'paid-manual');
                          } else if (!val && currentProject.productionMode !== 'free') {
                            updateProjectProductionMode(currentProject.id, 'free');
                          }
                        }}
                        className="w-full rounded-lg border border-[#262B37] bg-[#14161B] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                      >
                        <option value="">— Permanecer apenas no Modo Gratuito (R$ 0,00) —</option>
                        <option value="gemini-omni">Gemini Omni / Veo (~R$ 2,40 por clipe)</option>
                        <option value="runway">Runway Gen-4 (~R$ 2,80 por clipe)</option>
                        <option value="kling">Kling AI (~R$ 1,95 por clipe)</option>
                        <option value="luma">Luma Dream Machine (~R$ 2,10 por clipe)</option>
                      </select>
                    </div>

                    {selectedPaidProvider && activePaidConnector && (
                      <div className="text-xs font-mono text-amber-300">
                        Unitário: {activePaidConnector.estimatedCostLabel} · Total ({projectScenes.length} cenas): R${' '}
                        {(projectScenes.length * activePaidConnector.estimatedCostUnitBRL)
                          .toFixed(2)
                          .replace('.', ',')}
                      </div>
                    )}
                  </div>

                  {selectedPaidProvider && !activePaidConnector?.configured && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-200">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                      <p>
                        <strong>Integração paga não configurada:</strong>{' '}
                        {activePaidConnector?.missingReason ||
                          'Faturamento/chave paga não habilitada no servidor.'}{' '}
                        Não simulamos geração por IA — utilize o Modo Gratuito com imagens + FFmpeg ou envie seus clipes MP4.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {currentProject.storyboardContinuity && (
              <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-3.5">
                <span className="block text-[11px] font-medium text-[#60A5FA]">
                  Continuidade aplicada a todas as cenas
                </span>
                <p className="mt-0.5 text-xs text-[#D1D5DB]">
                  {currentProject.storyboardContinuity}
                </p>
              </div>
            )}

            {statusError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                {statusError}
              </div>
            )}

            {statusSuccess && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
                {statusSuccess}
              </div>
            )}
          </section>

          {/* Lista de Cenas */}
          {projectScenes.length === 0 ? (
            <div className="rounded-xl border border-[#222631] bg-[#14161B] p-10 text-center space-y-3">
              <Film className="mx-auto h-9 w-9 text-[#4B5563]" />
              <p className="text-sm font-medium text-[#E5E7EB]">
                Nenhuma cena dividida ainda para "{currentProject.title}".
              </p>
              <p className="text-xs text-[#9CA3AF]">
                Clique em "Dividir roteiro em cenas (Gratuito)" acima para estruturar todas as cenas do roteiro mantendo continuidade visual.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {projectScenes.map((scene) => {
                const isUploading = uploadingSceneId === scene.id;
                const isAnimating = animatingSceneId === scene.id;
                const isRenderingImg = renderingImgSceneId === scene.id;
                const isGeneratingPaid = generatingSceneId === scene.id;
                const sceneMotion: CameraMotionType = scene.cameraMotion || defaultMotion;
                const sceneImageSrc = scene.customImage?.url || scene.previewImage;

                return (
                  <article
                    key={scene.id}
                    className="rounded-xl border border-[#222631] bg-[#14161B] p-6"
                  >
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Player Real ou Imagem da Cena */}
                      <div className="lg:col-span-4 space-y-2.5">
                        <div
                          className={`overflow-hidden rounded-lg border border-[#222631] bg-[#0D0F13] ${
                            aspectRatio === '9:16' ? 'aspect-[9/16] max-h-72 mx-auto' : 'aspect-video'
                          }`}
                        >
                          {scene.videoClip?.url ? (
                            <video
                              src={scene.videoClip.url}
                              controls
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                          ) : sceneImageSrc ? (
                            <img
                              src={sceneImageSrc}
                              alt={scene.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
                              <Film className="h-7 w-7 text-[#4B5563]" />
                              <span className="mt-2 font-mono text-xs text-[#D1D5DB]">
                                Sem imagem ou clipe nesta cena
                              </span>
                              <span className="mt-1 text-[11px] text-[#6B7280]">
                                Envie imagem/MP4 ou gere uma imagem gratuita para animar com FFmpeg
                              </span>
                            </div>
                          )}
                        </div>

                        {scene.videoClip && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-[11px] text-emerald-400 truncate max-w-[190px]">
                              {scene.videoClip.source === 'upload'
                                ? 'MP4 Próprio'
                                : scene.videoClip.source === 'local-render'
                                ? 'FFmpeg Animado (Gratuito)'
                                : 'Provedor Pago'}{' '}
                              · {formatFileSize(scene.videoClip.sizeBytes)}
                            </span>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewClipModal({
                                    title: `Cena ${scene.order}: ${scene.title}`,
                                    url: scene.videoClip!.url,
                                    fileName: scene.videoClip!.fileName,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[#E5E7EB] hover:text-white"
                              >
                                <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                                <span>Ampliar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDownloadClipBlob(
                                    scene.videoClip!.url,
                                    scene.videoClip!.fileName
                                  )
                                }
                                className="inline-flex items-center gap-1 font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Baixar MP4</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Metadados + Controles Gratuitos */}
                      <div className="lg:col-span-8 flex flex-col justify-between space-y-4">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                                <span className="font-mono font-semibold text-[#60A5FA] tabular-nums">
                                  Cena {String(scene.order).padStart(2, '0')}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[#D1D5DB]">{aspectRatio}</span>
                                <span aria-hidden="true">·</span>
                                <span>{scene.framing}</span>
                              </div>
                              <h4 className="mt-1 font-display text-base font-semibold text-white">
                                {scene.title}
                              </h4>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              <div className="flex items-center gap-1.5">
                                <label className="text-[#9CA3AF]" htmlFor={`motion-${scene.id}`}>
                                  Câmera:
                                </label>
                                <select
                                  id={`motion-${scene.id}`}
                                  value={sceneMotion}
                                  onChange={(e) =>
                                    updateScene(scene.id, {
                                      cameraMotion: e.target.value as CameraMotionType,
                                    })
                                  }
                                  className="rounded-md border border-[#262B37] bg-[#0D0F13] px-2 py-1 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                                >
                                  {Object.entries(CAMERA_MOTION_LABELS).map(([val, label]) => (
                                    <option key={val} value={val}>
                                      {label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <label className="text-[#9CA3AF]" htmlFor={`dur-${scene.id}`}>
                                  Duração (s):
                                </label>
                                <input
                                  id={`dur-${scene.id}`}
                                  type="number"
                                  min={2}
                                  max={60}
                                  value={scene.durationSec}
                                  onChange={(e) =>
                                    updateScene(scene.id, {
                                      durationSec: Math.max(2, Number(e.target.value) || 5),
                                    })
                                  }
                                  className="w-16 rounded-md border border-[#262B37] bg-[#0D0F13] px-2 py-1 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                                />
                              </div>
                            </div>
                          </div>

                          {scene.scriptExcerpt && (
                            <p className="text-xs italic text-[#D1D5DB]">
                              Trecho do roteiro: "{scene.scriptExcerpt}"
                            </p>
                          )}

                          <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-3">
                            <span className="block text-[11px] font-medium text-[#60A5FA] mb-1">
                              Descrição e direção visual ({visualStyle})
                            </span>
                            <p className="font-mono text-xs leading-relaxed text-[#E5E7EB]">
                              {scene.prompt}
                            </p>
                          </div>
                        </div>

                        {/* Confirmação Explícita de Custo Total (Somente se provedor pago selecionado manualmente) */}
                        {confirmCostScene?.id === scene.id && selectedPaidProvider ? (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs">
                            <span className="text-amber-200">
                              Provedor manual: <strong>{activePaidConnector?.name || selectedPaidProvider}</strong> ·{' '}
                              <strong>
                                Custo total desta geração: R${' '}
                                {(activePaidConnector?.estimatedCostUnitBRL ?? 2.4)
                                  .toFixed(2)
                                  .replace('.', ',')}
                              </strong>
                              . Confirmar tentativa com provedor pago?
                            </span>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleConfirmPaidGenerateClip(scene)}
                                disabled={isGeneratingPaid}
                                className="rounded-md bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-500"
                              >
                                {isGeneratingPaid
                                  ? 'Conectando...'
                                  : `Confirmar custo (R$ ${(activePaidConnector?.estimatedCostUnitBRL ?? 2.4)
                                      .toFixed(2)
                                      .replace('.', ',')})`}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCostScene(null)}
                                className="text-[#D1D5DB] hover:text-white"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            {/* Ação Gratuita Principal 1: Gerar imagem gratuita da cena */}
                            <button
                              type="button"
                              onClick={() => handleGenerateFreeSceneImage(scene)}
                              disabled={isRenderingImg || isBatchAnimating}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white disabled:opacity-50"
                            >
                              {isRenderingImg ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#60A5FA]" />
                              ) : (
                                <ImageIcon className="h-3.5 w-3.5 text-[#60A5FA]" />
                              )}
                              <span>
                                {sceneImageSrc ? 'Regenerar imagem (R$ 0,00)' : 'Gerar imagem gratuita'}
                              </span>
                            </button>

                            {/* Ação Gratuita Principal 2: Enviar imagem real */}
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white">
                              {isUploading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Upload className="h-3.5 w-3.5 text-[#60A5FA]" />
                              )}
                              <span>Enviar imagem real</span>
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadSceneImage(scene, f);
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                            </label>

                            {/* Ação Gratuita Principal 3: Animar imagem -> MP4 via FFmpeg */}
                            <button
                              type="button"
                              onClick={() => handleAnimateSceneImageToMp4(scene)}
                              disabled={isAnimating || isBatchAnimating || !ffmpegConnector?.configured}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                            >
                              {isAnimating ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {isAnimating
                                  ? 'Animando MP4...'
                                  : 'Animar em MP4 (FFmpeg Gratuito)'}
                              </span>
                            </button>

                            {/* Ação Gratuita Principal 4: Upload de MP4/WebM próprio */}
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20">
                              {isUploading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Upload className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {scene.videoClip?.source === 'upload'
                                  ? 'Trocar MP4 próprio'
                                  : 'Enviar MP4 próprio'}
                              </span>
                              <input
                                type="file"
                                accept="video/mp4,video/webm,video/quicktime"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadSceneClip(scene, f);
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                            </label>

                            {/* Botão pago aparece APENAS quando usuário abriu e selecionou provedor manual */}
                            {showPaidManualPanel && selectedPaidProvider && (
                              <button
                                type="button"
                                onClick={() => setConfirmCostScene(scene)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                <span>
                                  Gerar via {activePaidConnector?.name.split(' ')[0] || 'Pago'} (
                                  {activePaidConnector?.estimatedCostLabel || '~R$ 2,40'})
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modal para ampliar vídeo da cena */}
      {previewClipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-4xl w-full rounded-xl border border-[#262B37] bg-[#14161B] p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#222631] pb-3">
              <span className="text-sm font-semibold text-white">{previewClipModal.title}</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadClipBlob(previewClipModal.url, previewClipModal.fileName)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Baixar MP4</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewClipModal(null)}
                  className="rounded-md p-1 text-[#9CA3AF] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex justify-center bg-[#0A0B0E] rounded-lg p-3">
              <video
                src={previewClipModal.url}
                controls
                autoPlay
                className="max-h-[75vh] w-full rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
