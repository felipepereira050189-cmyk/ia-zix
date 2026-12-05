import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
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
import {
  renderFreeSceneImageBlob,
  renderThumbnailPngBlob,
} from '../../services/thumbnailRenderer';
import { SceneAsset, ThumbnailStyle } from '../../types/studio';

type ImageStudioTab = 'thumbnails' | 'storyboard';

export const ImageStudioView: React.FC = () => {
  const {
    state,
    selectedProjectId,
    setSelectedProjectId,
    setActiveSection,
    setProjectThumbnail,
    addScene,
    replaceProjectScenes,
    updateScene,
    deleteScene,
  } = useStudio();

  const currentProject =
    state.projects.find((p) => p.id === selectedProjectId) ?? state.projects[0] ?? null;

  const currentChannel = currentProject
    ? state.channels.find((c) => c.id === currentProject.channelId) ?? null
    : null;

  const projectScenes = state.scenes
    .filter((s) => s.projectId === currentProject?.id)
    .sort((a, b) => a.order - b.order);

  const defaultAspectRatio: '16:9' | '9:16' = currentProject?.format.includes('9:16')
    ? '9:16'
    : '16:9';

  const [activeTab, setActiveTab] = useState<ImageStudioTab>('thumbnails');

  // --- Estado do Criador de Thumbnails ---
  const [thumbTitle, setThumbTitle] = useState('');
  const [thumbSubtitle, setThumbSubtitle] = useState('');
  const [thumbStyle, setThumbStyle] = useState<ThumbnailStyle>('Cinematográfico');
  const [thumbAspect, setThumbAspect] = useState<'16:9' | '9:16'>(defaultAspectRatio);
  const [thumbBgUrl, setThumbBgUrl] = useState<string>('');
  const [thumbSeed, setThumbSeed] = useState(0);
  const [isRenderingThumb, setIsRenderingThumb] = useState(false);
  const [isUploadingBg, setIsUploadingBg] = useState(false);
  const [thumbError, setThumbError] = useState('');
  const [thumbModalPreview, setThumbModalPreview] = useState(false);
  const [connectors, setConnectors] = useState<ConnectorStatusItem[]>([]);
  const [showPaidManualImage, setShowPaidManualImage] = useState(false);
  const [paidImageConfirmOpen, setPaidImageConfirmOpen] = useState(false);
  const [paidImagePrompt, setPaidImagePrompt] = useState('');
  const [isRequestingPaidImg, setIsRequestingPaidImg] = useState(false);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);

  // --- Estado do Storyboard com IA ---
  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingSceneId, setRegeneratingSceneId] = useState<string | null>(null);
  const [generatingSceneImgId, setGeneratingSceneImgId] = useState<string | null>(null);
  const [aiError, setAiError] = useState('');
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedSceneId, setCopiedSceneId] = useState<string | null>(null);
  const [uploadingSceneId, setUploadingSceneId] = useState<string | null>(null);

  // Cadastro manual alternativo
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualExcerpt, setManualExcerpt] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [manualPrompt, setManualPrompt] = useState('');
  const [manualFraming, setManualFraming] = useState('Plano Médio (35mm) · Câmera estática');
  const [manualAspectRatio, setManualAspectRatio] = useState<'16:9' | '9:16' | '1:1'>(
    defaultAspectRatio
  );
  const [manualDurationSec, setManualDurationSec] = useState(6);

  // Edição inline de cena individual
  const [editingSceneId, setEditingSceneId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    scriptExcerpt: string;
    visualDescription: string;
    prompt: string;
    framing: string;
    durationSec: number;
    aspectRatio: '16:9' | '9:16' | '1:1';
  } | null>(null);

  useEffect(() => {
    mediaApi
      .getIntegrationsStatus()
      .then(setConnectors)
      .catch(() => setConnectors([]));
  }, []);

  useEffect(() => {
    if (!currentProject) return;
    setManualAspectRatio(defaultAspectRatio);
    setAiError('');
    setThumbError('');
    setEditingSceneId(null);
    setEditDraft(null);
    setThumbTitle(currentProject.thumbnail?.titleText || currentProject.title);
    setThumbSubtitle(currentProject.thumbnail?.subtitleText || '');
    setThumbStyle(currentProject.thumbnail?.style || 'Cinematográfico');
    setThumbAspect(currentProject.thumbnail?.aspectRatio || defaultAspectRatio);
    setThumbSeed(currentProject.thumbnail?.variantSeed ?? 0);
    setPaidImagePrompt(
      `${currentProject.theme}, estilo ${currentProject.visualStyle}, iluminação cinematográfica de alto contraste, sem textos`
    );
  }, [currentProject?.id, defaultAspectRatio]);

  const paidImageConnector = connectors.find((c) => c.id === 'gemini-paid-image');

  const fullScriptPreview = currentProject
    ? [currentProject.script.hook, currentProject.script.body, currentProject.script.cta]
        .filter((part) => part && part.trim().length > 0)
        .join(' ')
    : '';

  const hasValidScript = fullScriptPreview.trim().length >= 10;

  // --- Handlers do Criador de Thumbnails ---
  const handleRenderThumbnail = async (nextSeed: number) => {
    if (!currentProject) return;
    setThumbError('');
    setIsRenderingThumb(true);
    try {
      const pngBlob = await renderThumbnailPngBlob({
        titleText: thumbTitle.trim() || currentProject.title,
        subtitleText: thumbSubtitle.trim(),
        style: thumbStyle,
        aspectRatio: thumbAspect,
        backgroundUrl: thumbBgUrl || undefined,
        variantSeed: nextSeed,
        channelName: currentChannel?.name,
      });

      const uploaded = await mediaApi.uploadFile(
        currentProject.id,
        pngBlob,
        `thumbnail_${thumbAspect.replace(':', 'x')}.png`,
        'image/png'
      );

      setThumbSeed(nextSeed);
      setProjectThumbnail(currentProject.id, {
        id: `thumb-${Date.now()}`,
        fileName: uploaded.fileName,
        url: uploaded.url,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        createdAt: new Date().toISOString(),
        source: 'local-render',
        titleText: thumbTitle.trim() || currentProject.title,
        subtitleText: thumbSubtitle.trim() || undefined,
        style: thumbStyle,
        aspectRatio: thumbAspect,
        variantSeed: nextSeed,
        resolutionLabel: thumbAspect === '9:16' ? '1080x1920' : '1280x720',
      });
    } catch (err) {
      setThumbError(err instanceof Error ? err.message : 'Erro ao gerar thumbnail.');
    } finally {
      setIsRenderingThumb(false);
    }
  };

  const handleUploadThumbnailBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentProject) return;
    setThumbError('');
    setIsUploadingBg(true);
    try {
      const uploaded = await mediaApi.uploadFile(currentProject.id, file, file.name, file.type);
      setThumbBgUrl(uploaded.url);
    } catch (err) {
      setThumbError(err instanceof Error ? err.message : 'Erro ao enviar imagem de fundo.');
    } finally {
      setIsUploadingBg(false);
      e.target.value = '';
    }
  };

  const handleRequestPaidBackground = async () => {
    if (!currentProject) return;
    setThumbError('');
    setIsRequestingPaidImg(true);
    try {
      const uploaded = await mediaApi.requestPaidThumbnailAi({
        projectId: currentProject.id,
        prompt: paidImagePrompt,
        aspectRatio: thumbAspect,
        confirmPaidCost: true,
      });
      setThumbBgUrl(uploaded.url);
      setPaidImageConfirmOpen(false);
    } catch (err) {
      setThumbError(err instanceof Error ? err.message : 'Provedor pago indisponível.');
    } finally {
      setIsRequestingPaidImg(false);
    }
  };

  // --- Handlers de Storyboard ---
  const handleGenerateStoryboard = async () => {
    if (!currentProject) return;
    if (!hasValidScript) {
      setAiError(
        'O roteiro deste projeto está vazio ou muito curto. Preencha o roteiro em "Criar roteiro" antes de gerar o storyboard.'
      );
      return;
    }

    setAiError('');
    setIsGenerating(true);
    try {
      const result = await storyboardApi.generateStoryboard(currentProject);
      replaceProjectScenes(
        currentProject.id,
        result.scenes.map((scene) => ({
          order: scene.order,
          title: scene.title,
          scriptExcerpt: scene.scriptExcerpt,
          visualDescription: scene.visualDescription,
          prompt: scene.prompt,
          framing: scene.framing,
          aspectRatio: scene.aspectRatio,
          durationSec: scene.durationSec,
          status: 'Rascunho',
          generatedByAI: true,
        })),
        result.continuityGuide
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro ao gerar storyboard com IA.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerateSingleScene = async (scene: SceneAsset) => {
    if (!currentProject) return;
    setAiError('');
    setRegeneratingSceneId(scene.id);
    try {
      const updated = await storyboardApi.regenerateScene(currentProject, {
        targetOrder: scene.order,
        currentTitle: scene.title,
        currentExcerpt: scene.scriptExcerpt,
      });
      updateScene(scene.id, {
        title: updated.title,
        scriptExcerpt: updated.scriptExcerpt,
        visualDescription: updated.visualDescription,
        prompt: updated.prompt,
        framing: updated.framing,
        durationSec: updated.durationSec,
        aspectRatio: updated.aspectRatio,
        generatedByAI: true,
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro ao regenerar cena.');
    } finally {
      setRegeneratingSceneId(null);
    }
  };

  const handleUploadSceneImage = async (scene: SceneAsset, file: File) => {
    if (!currentProject) return;
    setAiError('');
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
        status: 'Pronto',
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro ao enviar imagem da cena.');
    } finally {
      setUploadingSceneId(null);
    }
  };

  const handleGenerateFreeSceneImage = async (scene: SceneAsset) => {
    if (!currentProject) return;
    setAiError('');
    setGeneratingSceneImgId(scene.id);
    try {
      const pngBlob = await renderFreeSceneImageBlob({
        sceneOrder: scene.order,
        title: scene.title,
        visualDescription: scene.visualDescription,
        scriptExcerpt: scene.scriptExcerpt,
        framing: scene.framing,
        visualStyle: currentProject.visualStyle,
        aspectRatio: scene.aspectRatio,
        projectTitle: currentProject.title,
      });
      const uploaded = await mediaApi.uploadFile(
        currentProject.id,
        pngBlob,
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
        status: 'Pronto',
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erro ao gerar imagem gratuita da cena.');
    } finally {
      setGeneratingSceneImgId(null);
    }
  };

  const handleCopyAllPrompts = async () => {
    if (projectScenes.length === 0) return;
    const text = projectScenes
      .map(
        (scene) =>
          `Cena ${String(scene.order).padStart(2, '0')} — ${scene.title} (${scene.aspectRatio} · ${scene.durationSec}s · ${scene.framing})\nPrompt: ${scene.prompt}`
      )
      .join('\n\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2200);
    } catch {
      setAiError('Não foi possível acessar a área de transferência do navegador.');
    }
  };

  const handleCopySinglePrompt = async (scene: SceneAsset) => {
    try {
      await navigator.clipboard.writeText(scene.prompt);
      setCopiedSceneId(scene.id);
      setTimeout(() => setCopiedSceneId(null), 1800);
    } catch {
      setAiError('Não foi possível copiar o prompt.');
    }
  };

  const handleAddManualScene = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProject || !manualTitle.trim() || !manualPrompt.trim()) return;
    addScene({
      projectId: currentProject.id,
      order: projectScenes.length + 1,
      title: manualTitle.trim(),
      scriptExcerpt: manualExcerpt.trim() || undefined,
      visualDescription: manualDescription.trim() || undefined,
      prompt: manualPrompt.trim(),
      framing: manualFraming.trim() || 'Plano Médio (35mm)',
      aspectRatio: manualAspectRatio,
      durationSec: manualDurationSec,
      status: 'Rascunho',
      generatedByAI: false,
    });
    setManualTitle('');
    setManualExcerpt('');
    setManualDescription('');
    setManualPrompt('');
    setShowManualForm(false);
  };

  const startEditingScene = (scene: SceneAsset) => {
    setEditingSceneId(scene.id);
    setEditDraft({
      title: scene.title,
      scriptExcerpt: scene.scriptExcerpt ?? '',
      visualDescription: scene.visualDescription ?? '',
      prompt: scene.prompt,
      framing: scene.framing,
      durationSec: scene.durationSec,
      aspectRatio: scene.aspectRatio,
    });
  };

  const saveEditedScene = (sceneId: string) => {
    if (!editDraft || !editDraft.title.trim() || !editDraft.prompt.trim()) return;
    updateScene(sceneId, {
      title: editDraft.title.trim(),
      scriptExcerpt: editDraft.scriptExcerpt.trim() || undefined,
      visualDescription: editDraft.visualDescription.trim() || undefined,
      prompt: editDraft.prompt.trim(),
      framing: editDraft.framing.trim() || 'Plano Médio (35mm)',
      durationSec: Math.max(2, editDraft.durationSec),
      aspectRatio: editDraft.aspectRatio,
    });
    setEditingSceneId(null);
    setEditDraft(null);
  };

  const sceneImagesAvailable = projectScenes.filter((s) => s.customImage?.url || s.previewImage);

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Seletor de Projeto */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-semibold text-white">
              Estúdio de imagens e Thumbnails
            </h2>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              MODO GRATUITO · R$ 0,00
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#9CA3AF]">
            Criador real de capas PNG (16:9 e 9:16), imagens gratuitas de cena e storyboard com IA vinculado ao roteiro do projeto
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-[#262B37] bg-[#0D0F13] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('thumbnails')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'thumbnails'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Criador de Thumbnails
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('storyboard')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'storyboard'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Storyboard e Cenas ({projectScenes.length})
            </button>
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
                  {p.title} ({p.format})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {!currentProject ? (
        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-8 text-center text-sm text-[#9CA3AF]">
          Cadastre um projeto para criar thumbnails e gerar cenas visuais.
        </div>
      ) : activeTab === 'thumbnails' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Configuração da Thumbnail */}
          <section className="xl:col-span-6 rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#222631] pb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Criador de Thumbnails reais (.PNG)
                </h3>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  Gera arquivo PNG em alta definição pronto para upload no YouTube ou capa de Shorts/TikTok. Processamento local gratuito (R$ 0,00).
                </p>
              </div>
              <span className="font-mono text-xs font-medium text-emerald-400 shrink-0">
                Gratuito
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Título principal na capa *
                </label>
                <input
                  type="text"
                  value={thumbTitle}
                  onChange={(e) => setThumbTitle(e.target.value)}
                  placeholder="Ex.: O SEGREDO QUE NINGUÉM CONTA"
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Texto complementar / destaque
                </label>
                <input
                  type="text"
                  value={thumbSubtitle}
                  onChange={(e) => setThumbSubtitle(e.target.value)}
                  placeholder="Ex.: Análise completa passo a passo"
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2.5 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Estilo visual da capa
                  </label>
                  <select
                    value={thumbStyle}
                    onChange={(e) => setThumbStyle(e.target.value as ThumbnailStyle)}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="Cinematográfico">Cinematográfico</option>
                    <option value="Documental">Documental</option>
                    <option value="Realista">Realista</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Formato da capa
                  </label>
                  <select
                    value={thumbAspect}
                    onChange={(e) => setThumbAspect(e.target.value as '16:9' | '9:16')}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2.5 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="16:9">16:9 (YouTube 1280×720)</option>
                    <option value="9:16">9:16 (Shorts / TikTok 1080×1920)</option>
                  </select>
                </div>
              </div>

              {/* Imagem de Fundo Real (Upload ou Cena Existente) */}
              <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#D1D5DB]">
                    Imagem de fundo da thumbnail (opcional)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => bgUploadRef.current?.click()}
                      disabled={isUploadingBg}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#262B37] bg-[#14161B] px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60"
                    >
                      {isUploadingBg ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5 text-[#60A5FA]" />
                      )}
                      <span>Enviar foto/arte</span>
                    </button>
                    {thumbBgUrl && (
                      <button
                        type="button"
                        onClick={() => setThumbBgUrl('')}
                        className="text-xs text-[#9CA3AF] hover:text-red-400"
                      >
                        Usar fundo estúdio
                      </button>
                    )}
                    <input
                      ref={bgUploadRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadThumbnailBackground}
                      className="hidden"
                    />
                  </div>
                </div>

                {sceneImagesAvailable.length > 0 && (
                  <div>
                    <span className="block text-[11px] text-[#6B7280] mb-2">
                      Ou escolha uma imagem vinculada às cenas deste projeto:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {sceneImagesAvailable.map((s) => {
                        const imgUrl = s.customImage?.url || s.previewImage || '';
                        const active = thumbBgUrl === imgUrl;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setThumbBgUrl(imgUrl)}
                            className={`overflow-hidden rounded-md border transition-colors ${
                              active ? 'border-[#3B82F6]' : 'border-[#262B37] opacity-80 hover:opacity-100'
                            }`}
                            title={`Cena ${s.order}: ${s.title}`}
                          >
                            <img
                              src={imgUrl}
                              alt={s.title}
                              className="h-12 w-20 object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {thumbError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                  {thumbError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleRenderThumbnail(thumbSeed)}
                  disabled={isRenderingThumb}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {isRenderingThumb ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {currentProject.thumbnail ? 'Atualizar thumbnail PNG' : 'Gerar thumbnail (.PNG)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRenderThumbnail(thumbSeed + 1)}
                  disabled={isRenderingThumb}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2.5 text-xs font-medium text-[#E5E7EB] hover:text-white disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#60A5FA]" />
                  <span>Regenerar composição</span>
                </button>
              </div>
            </div>

            {/* Conector Opcional Pago de Fundo IA (Recolhido por padrão — uso manual) */}
            <div className="border-t border-[#222631] pt-4">
              <button
                type="button"
                onClick={() => {
                  setShowPaidManualImage((v) => !v);
                  setPaidImageConfirmOpen(false);
                }}
                className="flex w-full items-center justify-between text-xs font-medium text-[#9CA3AF] hover:text-white"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    Fundo gerado por IA paga (Gemini Image — Opção manual, {paidImageConnector?.estimatedCostLabel || '~R$ 0,22'})
                  </span>
                </span>
                {showPaidManualImage ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showPaidManualImage && (
                <div className="mt-3 space-y-3">
                  {!paidImageConnector?.configured ? (
                    <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-200">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                      <div>
                        <p className="font-medium">Conector pago não habilitado neste ambiente</p>
                        <p className="mt-0.5 text-[#D1D5DB]">
                          {paidImageConnector?.missingReason ||
                            'Requer chave GEMINI_API_KEY com faturamento habilitado e ENABLE_PAID_GEMINI=true. Use o gerador PNG gratuito acima ou envie sua foto real.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <textarea
                        rows={2}
                        value={paidImagePrompt}
                        onChange={(e) => setPaidImagePrompt(e.target.value)}
                        className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                      />
                      {paidImageConfirmOpen ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                          <span className="text-amber-200">
                            Custo total desta geração: <strong>R$ 0,22</strong>. Confirmar geração paga?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleRequestPaidBackground}
                              disabled={isRequestingPaidImg}
                              className="rounded-md bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-500"
                            >
                              {isRequestingPaidImg ? 'Gerando...' : 'Confirmar custo (R$ 0,22)'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPaidImageConfirmOpen(false)}
                              className="text-[#D1D5DB] hover:text-white"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPaidImageConfirmOpen(true)}
                          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                        >
                          Gerar fundo com Gemini Image (~R$ 0,22)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Prévia Real e Download da Thumbnail */}
          <aside className="xl:col-span-6 rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222631] pb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-white">
                  Prévia e download da thumbnail
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  {currentProject.thumbnail
                    ? `${currentProject.thumbnail.fileName} · ${
                        currentProject.thumbnail.resolutionLabel || thumbAspect
                      } · ${formatFileSize(currentProject.thumbnail.sizeBytes)}`
                    : 'Nenhuma thumbnail gerada ainda para este projeto'}
                </p>
              </div>

              {currentProject.thumbnail && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setThumbModalPreview(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3 py-2 text-xs font-medium text-[#E5E7EB] hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                    <span>Visualizar</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setThumbError('');
                      try {
                        await mediaApi.downloadVerifiedMediaBlob(
                          currentProject.thumbnail!.url,
                          currentProject.thumbnail!.fileName,
                          'image/png'
                        );
                      } catch (err) {
                        setThumbError(
                          err instanceof Error ? err.message : 'Erro ao baixar thumbnail PNG.'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Baixar PNG</span>
                  </button>
                </div>
              )}
            </div>

            {currentProject.thumbnail ? (
              <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 flex items-center justify-center">
                <img
                  src={currentProject.thumbnail.url}
                  alt={`Thumbnail de ${currentProject.title}`}
                  className={`rounded-md border border-[#262B37] object-contain ${
                    currentProject.thumbnail.aspectRatio === '9:16'
                      ? 'max-h-[460px] w-auto'
                      : 'w-full max-h-[380px]'
                  }`}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#2A303E] bg-[#0D0F13] p-12 text-center">
                <ImageIcon className="h-9 w-9 text-[#4B5563]" />
                <p className="mt-3 text-sm font-medium text-[#E5E7EB]">
                  Nenhuma capa PNG salva neste projeto ainda
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#9CA3AF]">
                  Preencha o título da capa ao lado e clique em "Gerar thumbnail (.PNG)" para criar o arquivo real e salvá-lo na Central de Arquivos do projeto.
                </p>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <>
          {/* Painel de Geração Automática de Storyboard com IA */}
          <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                  <span className="font-medium text-[#60A5FA]">{currentProject.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>Proporção padrão {defaultAspectRatio}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentProject.visualStyle}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-white">
                  Gerar storyboard automaticamente com IA
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  Lê o roteiro salvo de "{currentProject.title}", divide em cenas na ordem da narrativa e cria prompts consistentes com personagens, roupas e cenários.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleGenerateStoryboard}
                  disabled={isGenerating || !hasValidScript}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Analisando roteiro...</span>
                    </>
                  ) : projectScenes.length > 0 ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Gerar novamente</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Gerar storyboard automaticamente com IA</span>
                    </>
                  )}
                </button>

                {projectScenes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyAllPrompts}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2.5 text-xs font-medium text-[#E5E7EB] hover:border-[#343B4C] hover:text-white whitespace-nowrap"
                  >
                    {copiedAll ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Prompts copiados</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#60A5FA]" />
                        <span>Copiar todos os prompts</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowManualForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#0D0F13] px-3.5 py-2.5 text-xs font-medium text-[#D1D5DB] hover:border-[#343B4C] hover:text-white whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{showManualForm ? 'Fechar cadastro manual' : 'Adicionar cena manual'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D1D5DB]">
                  <FileText className="h-3.5 w-3.5 text-[#3B82F6]" />
                  Roteiro salvo no projeto
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSection('scripts')}
                  className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                >
                  Editar roteiro
                </button>
              </div>

              {hasValidScript ? (
                <p className="line-clamp-3 text-xs leading-relaxed text-[#9CA3AF]">
                  {fullScriptPreview}
                </p>
              ) : (
                <p className="text-xs text-amber-300">
                  Este projeto ainda não tem roteiro suficiente salvo. Escreva o roteiro em "Criar roteiro" para liberar a geração automática com IA ou adicione cenas manualmente.
                </p>
              )}
            </div>

            {currentProject.storyboardContinuity && (
              <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4">
                <span className="block text-xs font-medium text-[#60A5FA]">
                  Guia de continuidade visual (personagens, roupas e cenários)
                </span>
                <p className="mt-1 text-xs leading-relaxed text-[#D1D5DB]">
                  {currentProject.storyboardContinuity}
                </p>
              </div>
            )}

            {aiError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                {aiError}
              </div>
            )}
          </section>

          {showManualForm && (
            <form
              onSubmit={handleAddManualScene}
              className="rounded-xl border border-[#262B37] bg-[#14161B] p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#222631] pb-3">
                <h3 className="font-display text-sm font-semibold text-white">
                  Cadastro manual de cena
                </h3>
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="rounded-md p-1 text-[#9CA3AF] hover:text-white"
                  aria-label="Fechar cadastro manual"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Título da cena *
                  </label>
                  <input
                    type="text"
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="Ex.: Plano de abertura do estúdio"
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Enquadramento e câmera
                  </label>
                  <input
                    type="text"
                    value={manualFraming}
                    onChange={(e) => setManualFraming(e.target.value)}
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                      Proporção
                    </label>
                    <select
                      value={manualAspectRatio}
                      onChange={(e) =>
                        setManualAspectRatio(e.target.value as '16:9' | '9:16' | '1:1')
                      }
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                    >
                      <option value="16:9">16:9 (YouTube)</option>
                      <option value="9:16">9:16 (TikTok/Shorts)</option>
                      <option value="1:1">1:1 (Quadrado)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                      Duração (s)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={60}
                      value={manualDurationSec}
                      onChange={(e) => setManualDurationSec(Number(e.target.value) || 6)}
                      className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Trecho do roteiro correspondente
                  </label>
                  <textarea
                    rows={2}
                    value={manualExcerpt}
                    onChange={(e) => setManualExcerpt(e.target.value)}
                    placeholder="Trecho da narração coberto por esta cena..."
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                    Descrição visual detalhada
                  </label>
                  <textarea
                    rows={2}
                    value={manualDescription}
                    onChange={(e) => setManualDescription(e.target.value)}
                    placeholder="Personagens, roupas, cenário e iluminação..."
                    className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D1D5DB]">
                  Prompt para geração de imagem *
                </label>
                <textarea
                  rows={2}
                  value={manualPrompt}
                  onChange={(e) => setManualPrompt(e.target.value)}
                  placeholder="Prompt técnico pronto para geração de imagem..."
                  className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="rounded-lg border border-[#262B37] bg-[#181B22] px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Salvar cena no projeto</span>
                </button>
              </div>
            </form>
          )}

          {projectScenes.length === 0 ? (
            <div className="rounded-xl border border-[#222631] bg-[#14161B] p-12 text-center">
              <ImageIcon className="mx-auto h-9 w-9 text-[#4B5563]" />
              <p className="mt-3 text-sm font-medium text-[#E5E7EB]">
                Nenhuma cena no storyboard de "{currentProject.title}".
              </p>
              <p className="mt-1 text-xs text-[#9CA3AF]">
                Clique em "Gerar storyboard automaticamente com IA" acima para dividir o roteiro em cenas ou adicione manualmente.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {projectScenes.map((scene) => {
                const isEditing = editingSceneId === scene.id && editDraft !== null;
                const isRegenerating = regeneratingSceneId === scene.id;
                const isUploading = uploadingSceneId === scene.id;
                const displayImage = scene.customImage?.url || scene.previewImage;

                return (
                  <article
                    key={scene.id}
                    className="rounded-xl border border-[#222631] bg-[#14161B] p-6"
                  >
                    {isEditing && editDraft ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between border-b border-[#222631] pb-3">
                          <span className="font-mono text-xs font-semibold text-[#60A5FA]">
                            Editando Cena {String(scene.order).padStart(2, '0')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSceneId(null);
                              setEditDraft(null);
                            }}
                            className="rounded-md p-1 text-[#9CA3AF] hover:text-white"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-xs text-[#9CA3AF]">Título</label>
                            <input
                              type="text"
                              value={editDraft.title}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, title: e.target.value })
                              }
                              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs text-[#9CA3AF]">
                              Enquadramento e câmera
                            </label>
                            <input
                              type="text"
                              value={editDraft.framing}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, framing: e.target.value })
                              }
                              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="mb-1 block text-xs text-[#9CA3AF]">
                                Proporção
                              </label>
                              <select
                                value={editDraft.aspectRatio}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    aspectRatio: e.target.value as '16:9' | '9:16' | '1:1',
                                  })
                                }
                                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                              >
                                <option value="16:9">16:9</option>
                                <option value="9:16">9:16</option>
                                <option value="1:1">1:1</option>
                              </select>
                            </div>

                            <div>
                              <label className="mb-1 block text-xs text-[#9CA3AF]">
                                Duração (s)
                              </label>
                              <input
                                type="number"
                                min={2}
                                max={60}
                                value={editDraft.durationSec}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    durationSec: Number(e.target.value) || 5,
                                  })
                                }
                                className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs text-[#9CA3AF]">
                              Trecho do roteiro correspondente
                            </label>
                            <textarea
                              rows={3}
                              value={editDraft.scriptExcerpt}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, scriptExcerpt: e.target.value })
                              }
                              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-xs text-[#9CA3AF]">
                              Descrição visual detalhada
                            </label>
                            <textarea
                              rows={3}
                              value={editDraft.visualDescription}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  visualDescription: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs text-[#9CA3AF]">
                            Prompt para geração de imagem
                          </label>
                          <textarea
                            rows={3}
                            value={editDraft.prompt}
                            onChange={(e) =>
                              setEditDraft({ ...editDraft, prompt: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 font-mono text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                          />
                        </div>

                        <div className="flex justify-end gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSceneId(null);
                              setEditDraft(null);
                            }}
                            className="rounded-lg border border-[#262B37] bg-[#181B22] px-3.5 py-2 text-xs text-[#D1D5DB] hover:text-white"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEditedScene(scene.id)}
                            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                          >
                            Salvar alterações
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        <div className="lg:col-span-3 space-y-2.5">
                          <div
                            className={`overflow-hidden rounded-lg border border-[#222631] bg-[#0D0F13] ${
                              scene.aspectRatio === '9:16'
                                ? 'aspect-[9/16] max-h-64 mx-auto'
                                : 'aspect-video'
                            }`}
                          >
                            {displayImage ? (
                              <img
                                src={displayImage}
                                alt={scene.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#141821] to-[#0B0D12] p-4 text-center">
                                <ImageIcon className="h-6 w-6 text-[#3B82F6]/70" />
                                <span className="mt-2 font-mono text-xs font-semibold text-[#E5E7EB] tabular-nums">
                                  Cena {String(scene.order).padStart(2, '0')}
                                </span>
                                <span className="mt-0.5 font-mono text-[11px] text-[#9CA3AF]">
                                  {scene.aspectRatio} · {scene.durationSec}s
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#262B37] bg-[#0D0F13] px-2.5 py-1.5 text-[11px] font-medium text-[#D1D5DB] hover:border-[#3B82F6]/60 hover:text-white">
                                {isUploading ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Upload className="h-3 w-3 text-[#60A5FA]" />
                                )}
                                <span>{scene.customImage ? 'Trocar imagem' : 'Enviar imagem'}</span>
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

                              <button
                                type="button"
                                onClick={() => handleGenerateFreeSceneImage(scene)}
                                disabled={generatingSceneImgId === scene.id}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                              >
                                {generatingSceneImgId === scene.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <ImageIcon className="h-3 w-3" />
                                )}
                                <span>Gerar (Grátis)</span>
                              </button>
                            </div>

                            {scene.customImage && (
                              <button
                                type="button"
                                onClick={async () => {
                                  setAiError('');
                                  try {
                                    await mediaApi.downloadVerifiedMediaBlob(
                                      scene.customImage!.url,
                                      scene.customImage!.fileName,
                                      scene.customImage!.mimeType
                                    );
                                  } catch (err) {
                                    setAiError(
                                      err instanceof Error ? err.message : 'Erro ao baixar imagem.'
                                    );
                                  }
                                }}
                                className="text-[11px] font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                              >
                                Baixar
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="lg:col-span-9 flex flex-col justify-between space-y-4">
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
                                  <span className="font-mono font-semibold text-[#60A5FA] tabular-nums">
                                    Cena {String(scene.order).padStart(2, '0')}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums text-[#D1D5DB]">
                                    {scene.durationSec}s
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono text-[#D1D5DB]">
                                    {scene.aspectRatio}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <Camera className="h-3 w-3 text-[#6B7280]" />
                                    {scene.framing}
                                  </span>
                                </div>
                                <h4 className="mt-1 font-display text-base font-semibold text-white">
                                  {scene.title}
                                </h4>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={scene.status}
                                  onChange={(e) =>
                                    updateScene(scene.id, {
                                      status: e.target.value as SceneAsset['status'],
                                    })
                                  }
                                  aria-label={`Status da Cena ${scene.order}`}
                                  className="rounded-md border border-[#262B37] bg-[#0D0F13] px-2.5 py-1.5 text-xs text-[#E5E7EB] focus:border-[#3B82F6] focus:outline-none"
                                >
                                  <option value="Rascunho">Rascunho</option>
                                  <option value="Pronto">Pronto</option>
                                  <option value="Aprovado">Aprovado</option>
                                </select>

                                <button
                                  type="button"
                                  onClick={() => handleRegenerateSingleScene(scene)}
                                  disabled={isRegenerating || !hasValidScript}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-[#262B37] bg-[#181B22] px-2.5 py-1.5 text-xs font-medium text-[#E5E7EB] hover:border-[#3B82F6]/60 hover:text-white disabled:opacity-50"
                                  title="Regenerar cena com IA"
                                >
                                  {isRegenerating ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#60A5FA]" />
                                  ) : (
                                    <RefreshCw className="h-3.5 w-3.5 text-[#60A5FA]" />
                                  )}
                                  <span>Regenerar</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => startEditingScene(scene)}
                                  className="rounded-md border border-[#262B37] bg-[#181B22] p-1.5 text-[#9CA3AF] hover:text-white"
                                  title="Editar cena"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => deleteScene(scene.id)}
                                  className="rounded-md border border-[#262B37] bg-[#181B22] p-1.5 text-[#9CA3AF] hover:border-red-500/40 hover:text-red-400"
                                  title="Excluir cena"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {scene.scriptExcerpt && (
                              <div className="border-t border-[#222631] pt-2.5">
                                <span className="block text-[11px] font-medium text-[#6B7280]">
                                  Trecho do roteiro correspondente
                                </span>
                                <p className="mt-0.5 text-xs italic text-[#D1D5DB]">
                                  "{scene.scriptExcerpt}"
                                </p>
                              </div>
                            )}

                            {scene.visualDescription && (
                              <div className="border-t border-[#222631] pt-2.5">
                                <span className="block text-[11px] font-medium text-[#6B7280]">
                                  Descrição visual detalhada
                                </span>
                                <p className="mt-0.5 text-xs leading-relaxed text-[#D1D5DB]">
                                  {scene.visualDescription}
                                </p>
                              </div>
                            )}

                            <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-3">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-[11px] font-medium text-[#60A5FA]">
                                  Prompt para geração de imagem
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopySinglePrompt(scene)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9CA3AF] hover:text-white"
                                >
                                  {copiedSceneId === scene.id ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-400" />
                                      <span>Copiado</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      <span>Copiar prompt</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <p className="font-mono text-xs leading-relaxed text-[#E5E7EB]">
                                {scene.prompt}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modal de Prévia em Tela Cheia da Thumbnail */}
      {thumbModalPreview && currentProject?.thumbnail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-4xl w-full rounded-xl border border-[#262B37] bg-[#14161B] p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#222631] pb-3">
              <span className="text-sm font-semibold text-white">
                {currentProject.thumbnail.fileName}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    setThumbError('');
                    try {
                      await mediaApi.downloadVerifiedMediaBlob(
                        currentProject.thumbnail!.url,
                        currentProject.thumbnail!.fileName,
                        'image/png'
                      );
                    } catch (err) {
                      setThumbError(
                        err instanceof Error ? err.message : 'Erro ao baixar thumbnail PNG.'
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Baixar PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setThumbModalPreview(false)}
                  className="rounded-md p-1 text-[#9CA3AF] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="flex justify-center bg-[#0A0B0E] rounded-lg p-3">
              <img
                src={currentProject.thumbnail.url}
                alt={currentProject.title}
                className="max-h-[75vh] w-auto rounded object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
