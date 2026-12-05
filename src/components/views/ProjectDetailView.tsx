import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Captions,
  Download,
  Edit3,
  Eye,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Mic,
  Music,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import {
  formatAudioDuration,
  formatFileSize,
  mediaApi,
  triggerLocalBlobDownload,
} from '../../services/mediaApi';
import { ProjectStage } from '../../types/studio';

const STAGE_ORDER: ProjectStage[] = [
  'Roteiro',
  'Imagens',
  'Vídeo',
  'Edição',
  'Finalizado',
  'Publicado',
];

function formatDateBR(iso?: string): string {
  if (!iso) return 'Não definida';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return iso.split('-').reverse().join('/');
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

type ModalPreviewState =
  | { kind: 'text'; title: string; content: string; downloadUrl?: string; fileName?: string }
  | { kind: 'image'; title: string; url: string; fileName: string }
  | { kind: 'video'; title: string; url: string; fileName: string }
  | { kind: 'audio'; title: string; url: string; fileName: string }
  | null;

export const ProjectDetailView: React.FC<{ projectId: string }> = ({ projectId }) => {
  const {
    state,
    closeProjectDetail,
    openChannelProjects,
    openProjectModal,
    updateProjectStage,
    setProjectScriptExport,
    deleteProject,
    setSelectedProjectId,
    setActiveSection,
  } = useStudio();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [previewModal, setPreviewModal] = useState<ModalPreviewState>(null);
  const [modalAudioSrc, setModalAudioSrc] = useState<string>('');
  const [downloadError, setDownloadError] = useState<string>('');
  const [exportingTxt, setExportingTxt] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setDownloadError('');
    if (!previewModal || previewModal.kind !== 'audio') {
      setModalAudioSrc('');
      return;
    }
    const isWav = previewModal.fileName.toLowerCase().endsWith('.wav');
    mediaApi
      .getVerifiedAudioPlayUrl(previewModal.url, isWav)
      .then((blobUrl) => {
        if (!cancelled) setModalAudioSrc(blobUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          setModalAudioSrc('');
          setDownloadError(
            err instanceof Error ? err.message : 'Erro ao validar áudio para reprodução.'
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [previewModal]);

  const project = state.projects.find((p) => p.id === projectId) ?? null;

  if (!project) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={closeProjectDetail}
          className="inline-flex items-center gap-2 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar à lista de projetos</span>
        </button>

        <div className="rounded-xl border border-[#222631] bg-[#14161B] p-10 text-center">
          <p className="text-sm text-[#E5E7EB]">Projeto não encontrado.</p>
        </div>
      </div>
    );
  }

  const channel = state.channels.find((c) => c.id === project.channelId) ?? null;
  const projectScenes = state.scenes
    .filter((s) => s.projectId === project.id)
    .sort((a, b) => a.order - b.order);
  const sceneVideoClips = projectScenes.filter((s) => Boolean(s.videoClip?.url));
  const projectPublications = state.publications.filter((pub) => pub.projectId === project.id);

  const navigateToModule = (
    section: 'scripts' | 'image-studio' | 'video-studio' | 'auto-editor' | 'publications'
  ) => {
    setSelectedProjectId(project.id);
    setActiveSection(section);
  };

  const fullScriptText = [
    `PROJETO: ${project.title}`,
    `TEMA: ${project.theme}`,
    `FORMATO: ${project.format} | DURAÇÃO: ${project.duration}`,
    '',
    `[GANCHO]`,
    project.script.hook || '',
    '',
    `[DESENVOLVIMENTO]`,
    project.script.body || '',
    '',
    `[CHAMADA PARA AÇÃO (CTA)]`,
    project.script.cta || '',
    '',
    `[NOTAS DE LOCUÇÃO]`,
    project.script.voiceNotes || '',
  ].join('\n');

  const handleDownloadScriptTxt = async () => {
    setExportingTxt(true);
    setDownloadError('');
    try {
      const saved = await mediaApi.saveScriptTxt(project.id, project.title, fullScriptText);
      setProjectScriptExport(project.id, {
        id: `txt-${Date.now()}`,
        fileName: saved.fileName,
        url: saved.url,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        createdAt: new Date().toISOString(),
        source: 'local-render',
      });
      await mediaApi.downloadVerifiedMediaBlob(
        saved.url,
        saved.fileName,
        'text/plain;charset=utf-8'
      );
    } catch {
      const blob = new Blob([fullScriptText], { type: 'text/plain;charset=utf-8' });
      triggerLocalBlobDownload(
        blob,
        `${project.title.slice(0, 40).replace(/\s+/g, '_')}.txt`
      );
    } finally {
      setExportingTxt(false);
    }
  };

  const handleVerifiedDownload = async (
    url: string,
    fileName: string,
    fallbackMime = 'application/octet-stream'
  ) => {
    setDownloadError('');
    try {
      await mediaApi.downloadVerifiedMediaBlob(url, fileName, fallbackMime);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Erro ao baixar arquivo.');
    }
  };

  const effectiveCostBRL =
    project.productionMode === 'paid-manual' ? project.estimatedCostBRL : 0;

  return (
    <div className="space-y-6">
      {/* Navegação superior */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={closeProjectDetail}
            className="inline-flex items-center gap-2 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#343B4C] hover:text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Voltar à lista de projetos</span>
          </button>

          {channel && (
            <button
              type="button"
              onClick={() => openChannelProjects(channel.id)}
              className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] whitespace-nowrap"
            >
              Ver todos os projetos de {channel.name}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openProjectModal(project)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Editar projeto</span>
          </button>

          {confirmDelete ? (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs">
              <span className="text-red-200">Excluir projeto?</span>
              <button
                type="button"
                onClick={() => {
                  deleteProject(project.id);
                  setConfirmDelete(false);
                }}
                className="font-semibold text-red-400 hover:text-red-300"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-[#D1D5DB] hover:text-white"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262B37] bg-[#14161B] px-3.5 py-2 text-xs font-medium text-[#9CA3AF] hover:border-red-500/40 hover:text-red-400 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Excluir</span>
            </button>
          )}
        </div>
      </div>

      {/* Cabeçalho Principal do Projeto */}
      <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#222631] pb-5 lg:flex-row lg:items-start">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
              <span className="font-medium text-[#60A5FA]">
                {channel ? `${channel.name} (${channel.platform})` : 'Canal não vinculado'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{project.format}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#D1D5DB]">{project.duration}</span>
              {project.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Exemplo demonstrativo</span>
                </>
              )}
            </div>

            <h2 className="font-display text-2xl font-semibold text-white text-balance">
              {project.title}
            </h2>
            <p className="text-sm text-[#9CA3AF]">{project.theme}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label className="text-xs text-[#9CA3AF]" htmlFor="detail-stage-select">
              Etapa atual
            </label>
            <select
              id="detail-stage-select"
              value={project.stage}
              onChange={(e) => updateProjectStage(project.id, e.target.value as ProjectStage)}
              className="rounded-lg border border-[#262B37] bg-[#0D0F13] px-3 py-2 text-xs font-medium text-white focus:border-[#3B82F6] focus:outline-none"
            >
              {STAGE_ORDER.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <div>
            <dt className="text-[#6B7280]">Idioma</dt>
            <dd className="mt-1 font-medium text-[#E5E7EB]">{project.language}</dd>
          </div>
          <div>
            <dt className="text-[#6B7280]">Formato</dt>
            <dd className="mt-1 font-medium text-[#E5E7EB]">{project.format}</dd>
          </div>
          <div>
            <dt className="text-[#6B7280]">Duração alvo</dt>
            <dd className="mt-1 font-mono font-medium text-[#E5E7EB] tabular-nums">
              {project.duration}
            </dd>
          </div>
          <div>
            <dt className="text-[#6B7280]">Estilo visual</dt>
            <dd className="mt-1 font-medium text-[#E5E7EB]">{project.visualStyle}</dd>
          </div>
          <div>
            <dt className="text-[#6B7280]">Data prevista</dt>
            <dd className="mt-1 font-mono font-medium text-[#E5E7EB] tabular-nums">
              {formatDateBR(project.scheduledDate)}
            </dd>
          </div>
          <div>
            <dt className="text-[#6B7280]">Modo & Custo</dt>
            <dd className="mt-1 font-mono font-medium tabular-nums">
              {project.productionMode === 'paid-manual' ? (
                <span className="text-amber-300">
                  Manual Pago · R$ {effectiveCostBRL.toFixed(2).replace('.', ',')}
                </span>
              ) : (
                <span className="text-emerald-400">Gratuito · R$ 0,00</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* CENTRAL DE ARQUIVOS DO PROJETO */}
      <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#222631] pb-4">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-4 w-4 text-[#3B82F6]" />
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Central de Arquivos do Projeto
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Acesse, visualize e baixe todos os arquivos reais produzidos neste projeto
              </p>
            </div>
          </div>
          {downloadError && !previewModal && (
            <p className="text-xs text-red-400">{downloadError}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* 1. Roteiro */}
          <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#60A5FA]" />
                <span className="text-sm font-medium text-white">Roteiro (.TXT)</span>
              </div>
              <span className="text-[11px] font-mono text-emerald-400">Disponível</span>
            </div>
            <p className="text-xs text-[#9CA3AF] line-clamp-2">
              {project.script.hook || project.script.body || 'Roteiro estruturado do projeto.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setPreviewModal({
                    kind: 'text',
                    title: `Roteiro — ${project.title}`,
                    content: fullScriptText,
                    downloadUrl: project.scriptExportFile?.url,
                    fileName: project.scriptExportFile?.fileName,
                  })
                }
                className="inline-flex items-center gap-1 rounded-md border border-[#262B37] bg-[#14161B] px-2.5 py-1.5 text-xs text-[#E5E7EB] hover:text-white"
              >
                <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                <span>Visualizar</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadScriptTxt}
                disabled={exportingTxt}
                className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exportingTxt ? 'Salvando...' : 'Baixar .TXT'}</span>
              </button>
            </div>
          </div>

          {/* 2. Thumbnail */}
          <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[#60A5FA]" />
                <span className="text-sm font-medium text-white">Thumbnail (.PNG)</span>
              </div>
              <span
                className={`text-[11px] font-mono ${
                  project.thumbnail ? 'text-emerald-400' : 'text-[#6B7280]'
                }`}
              >
                {project.thumbnail ? formatFileSize(project.thumbnail.sizeBytes) : 'Pendente'}
              </span>
            </div>
            {project.thumbnail ? (
              <>
                <p className="text-xs text-[#9CA3AF] truncate">
                  {project.thumbnail.style} · {project.thumbnail.aspectRatio} (
                  {project.thumbnail.resolutionLabel})
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewModal({
                        kind: 'image',
                        title: `Thumbnail — ${project.title}`,
                        url: project.thumbnail!.url,
                        fileName: project.thumbnail!.fileName,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#262B37] bg-[#14161B] px-2.5 py-1.5 text-xs text-[#E5E7EB] hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                    <span>Visualizar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleVerifiedDownload(
                        project.thumbnail!.url,
                        project.thumbnail!.fileName,
                        'image/png'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Baixar PNG</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-[#9CA3AF]">
                  Nenhuma capa gerada ainda neste projeto.
                </p>
                <button
                  type="button"
                  onClick={() => navigateToModule('image-studio')}
                  className="self-start text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                >
                  Criar no Estúdio de imagens
                </button>
              </>
            )}
          </div>

          {/* 3. Vídeos das cenas */}
          <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-[#60A5FA]" />
                <span className="text-sm font-medium text-white">Vídeos das cenas</span>
              </div>
              <span
                className={`text-[11px] font-mono ${
                  sceneVideoClips.length > 0 ? 'text-emerald-400' : 'text-[#6B7280]'
                }`}
              >
                {sceneVideoClips.length}/{projectScenes.length} clipes
              </span>
            </div>

            {sceneVideoClips.length > 0 ? (
              <div className="space-y-1.5 max-h-24 overflow-y-auto pr-1">
                {sceneVideoClips.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between gap-2 text-xs text-[#D1D5DB]"
                  >
                    <span className="truncate">
                      #{String(sc.order).padStart(2, '0')} {sc.title}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'video',
                            title: `Cena ${sc.order} — ${sc.title}`,
                            url: sc.videoClip!.url,
                            fileName: sc.videoClip!.fileName,
                          })
                        }
                        className="text-[#E5E7EB] hover:text-white"
                        title="Visualizar clipe"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleVerifiedDownload(
                            sc.videoClip!.url,
                            sc.videoClip!.fileName,
                            'video/mp4'
                          )
                        }
                        className="text-[#60A5FA] hover:text-[#93C5FD]"
                        title="Baixar clipe MP4"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#9CA3AF]">
                Nenhum clipe MP4/WebM vinculado às cenas ainda.
              </p>
            )}

            <button
              type="button"
              onClick={() => navigateToModule('video-studio')}
              className="self-start text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD]"
            >
              Abrir Gerador de Vídeos
            </button>
          </div>

          {/* 4. Áudios (Narração & Música) */}
          <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[#60A5FA]" />
                <span className="text-sm font-medium text-white">Áudios (Narração & Música)</span>
              </div>
              <span
                className={`text-[11px] font-mono ${
                  project.narrationAudio || project.musicAudio ? 'text-emerald-400' : 'text-[#6B7280]'
                }`}
              >
                {(project.narrationAudio ? 1 : 0) + (project.musicAudio ? 1 : 0)} arquivo(s)
              </span>
            </div>

            {project.narrationAudio || project.musicAudio ? (
              <div className="space-y-2 text-xs">
                {project.narrationAudio && (
                  <div className="flex items-center justify-between gap-2 text-[#D1D5DB]">
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        Narração: {project.narrationAudio.voiceName}
                      </p>
                      <p className="font-mono text-[11px] text-[#9CA3AF]">
                        {formatAudioDuration(project.narrationAudio.durationSec)} ·{' '}
                        {formatFileSize(project.narrationAudio.sizeBytes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'audio',
                            title: `Narração — ${project.narrationAudio!.voiceName}`,
                            url: project.narrationAudio!.url,
                            fileName: project.narrationAudio!.fileName,
                          })
                        }
                        title="Reproduzir narração"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setDownloadError('');
                          try {
                            const isWav =
                              project.narrationAudio!.mimeType?.includes('wav') ||
                              project.narrationAudio!.fileName.toLowerCase().endsWith('.wav');
                            await mediaApi.downloadVerifiedAudioWav(
                              project.narrationAudio!.url,
                              project.narrationAudio!.fileName,
                              isWav
                            );
                          } catch (err) {
                            setDownloadError(
                              err instanceof Error ? err.message : 'Erro ao baixar WAV.'
                            );
                          }
                        }}
                        title="Baixar WAV"
                        className="text-[#60A5FA] hover:text-[#93C5FD]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
                {project.musicAudio && (
                  <div className="flex items-center justify-between gap-2 text-[#D1D5DB]">
                    <span className="inline-flex items-center gap-1 truncate">
                      <Music className="h-3 w-3 text-[#60A5FA]" />
                      {project.musicAudio.fileName}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewModal({
                            kind: 'audio',
                            title: `Música — ${project.musicAudio!.fileName}`,
                            url: project.musicAudio!.url,
                            fileName: project.musicAudio!.fileName,
                          })
                        }
                      >
                        <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleVerifiedDownload(
                            project.musicAudio!.url,
                            project.musicAudio!.fileName,
                            project.musicAudio!.mimeType || 'audio/mpeg'
                          )
                        }
                        title="Baixar música"
                        className="text-[#60A5FA] hover:text-[#93C5FD]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#9CA3AF]">
                Nenhuma narração ou música anexada ainda.
              </p>
            )}

            {downloadError && !previewModal && (
              <p className="text-xs text-red-400">{downloadError}</p>
            )}

            <button
              type="button"
              onClick={() => navigateToModule('auto-editor')}
              className="self-start text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD]"
            >
              Gerar narração WAV gratuita
            </button>
          </div>

          {/* 5. Legendas (.SRT) */}
          <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Captions className="h-4 w-4 text-[#60A5FA]" />
                <span className="text-sm font-medium text-white">Legendas (.SRT)</span>
              </div>
              <span
                className={`text-[11px] font-mono ${
                  project.subtitlesFile ? 'text-emerald-400' : 'text-[#6B7280]'
                }`}
              >
                {project.subtitlesFile ? formatFileSize(project.subtitlesFile.sizeBytes) : 'Pendente'}
              </span>
            </div>

            {project.subtitlesFile ? (
              <>
                <p className="text-xs text-[#9CA3AF] truncate">{project.subtitlesFile.fileName}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewModal({
                        kind: 'text',
                        title: `Legendas SRT — ${project.title}`,
                        content: project.subtitlesFile!.srtContent,
                        downloadUrl: project.subtitlesFile!.url,
                        fileName: project.subtitlesFile!.fileName,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#262B37] bg-[#14161B] px-2.5 py-1.5 text-xs text-[#E5E7EB] hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                    <span>Visualizar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleVerifiedDownload(
                        project.subtitlesFile!.url,
                        project.subtitlesFile!.fileName,
                        'text/plain;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Baixar SRT</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-[#9CA3AF]">Arquivo de legendas ainda não gerado.</p>
                <button
                  type="button"
                  onClick={() => navigateToModule('auto-editor')}
                  className="self-start text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                >
                  Gerar legendas no Editor
                </button>
              </>
            )}
          </div>

          {/* 6. Vídeo Final MP4 */}
          <div className="rounded-lg border border-[#222631] bg-[#0D0F13] p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-medium text-white">Vídeo Final (.MP4)</span>
              </div>
              <span
                className={`text-[11px] font-mono ${
                  project.finalVideo ? 'text-emerald-400' : 'text-[#6B7280]'
                }`}
              >
                {project.finalVideo ? formatFileSize(project.finalVideo.sizeBytes) : 'Pendente'}
              </span>
            </div>

            {project.finalVideo ? (
              <>
                <p className="text-xs text-[#9CA3AF] truncate">
                  {project.finalVideo.aspectRatio} · {project.finalVideo.resolutionLabel} ·{' '}
                  {project.finalVideo.durationSec}s
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewModal({
                        kind: 'video',
                        title: `Vídeo Final — ${project.title}`,
                        url: project.finalVideo!.url,
                        fileName: project.finalVideo!.fileName,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#262B37] bg-[#14161B] px-2.5 py-1.5 text-xs text-[#E5E7EB] hover:text-white"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                    <span>Visualizar MP4</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleVerifiedDownload(
                        project.finalVideo!.url,
                        project.finalVideo!.fileName,
                        'video/mp4'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Baixar MP4</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-[#9CA3AF]">
                  Exporte o vídeo completo no Editor Automático.
                </p>
                <button
                  type="button"
                  onClick={() => navigateToModule('auto-editor')}
                  className="self-start text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD]"
                >
                  Abrir Editor Automático
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Detalhes de Produção: Roteiro, Cenas, Vídeo/Edição e Publicações */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-[#222631] pb-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#3B82F6]" />
              <h3 className="font-display text-base font-semibold text-white">
                Roteiro do projeto
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigateToModule('scripts')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA]"
            >
              <span>Editar em Criar roteiro</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <span className="block text-xs font-medium text-[#6B7280]">Gancho (Hook)</span>
              <p className="mt-1 text-[#F3F4F6] leading-relaxed">
                {project.script.hook || 'Nenhum gancho definido.'}
              </p>
            </div>

            <div className="border-t border-[#222631] pt-3">
              <span className="block text-xs font-medium text-[#6B7280]">Desenvolvimento</span>
              <p className="mt-1 whitespace-pre-line text-[#D1D5DB] leading-relaxed">
                {project.script.body || 'Nenhum desenvolvimento cadastrado.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#222631] pt-3 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-medium text-[#6B7280]">
                  Chamada para ação (CTA)
                </span>
                <p className="mt-1 text-xs text-[#D1D5DB]">
                  {project.script.cta || 'Sem CTA definido.'}
                </p>
              </div>
              <div>
                <span className="block text-xs font-medium text-[#6B7280]">
                  Notas de locução
                </span>
                <p className="mt-1 text-xs text-[#D1D5DB]">
                  {project.script.voiceNotes || 'Sem notas de locução.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="xl:col-span-5 space-y-6">
          <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-[#222631] pb-3.5">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[#3B82F6]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Cenas visuais ({projectScenes.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigateToModule('image-studio')}
                className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA]"
              >
                Abrir Estúdio de imagens
              </button>
            </div>

            {projectScenes.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">
                Nenhuma cena visual adicionada a este projeto ainda.
              </p>
            ) : (
              <div className="divide-y divide-[#222631]">
                {projectScenes.map((scene) => (
                  <div key={scene.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#F3F4F6] truncate">
                        #{String(scene.order).padStart(2, '0')} {scene.title}
                      </span>
                      <span className="font-mono text-[#9CA3AF] tabular-nums shrink-0">
                        {scene.durationSec}s · {scene.videoClip ? 'MP4 pronto' : scene.status}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#6B7280]">{scene.prompt}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-[#222631] pb-3.5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[#3B82F6]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Vídeo e Edição automática
                </h3>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => navigateToModule('video-studio')}
                  className="inline-flex items-center gap-1 font-medium text-[#9CA3AF] hover:text-white"
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>Vídeo</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateToModule('auto-editor')}
                  className="font-medium text-[#3B82F6] hover:text-[#60A5FA]"
                >
                  Editor
                </button>
              </div>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-[#6B7280]">Ritmo de cortes</dt>
                <dd className="text-[#E5E7EB]">{project.editorPreset.pacing}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6B7280]">Legendas</dt>
                <dd className="text-[#E5E7EB]">
                  {project.subtitlesFile
                    ? 'Arquivo .SRT pronto'
                    : project.editorPreset.subtitlesEnabled
                    ? project.editorPreset.subtitleStyle
                    : 'Desativadas'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#6B7280]">Resolução de saída</dt>
                <dd className="font-mono text-[#E5E7EB]">
                  {project.finalVideo?.resolutionLabel || project.editorPreset.exportResolution}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-[#222631] bg-[#14161B] p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-[#222631] pb-3.5">
              <div className="flex items-center gap-2">
                <Send className="h-4 w-4 text-[#3B82F6]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Publicações ({projectPublications.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => navigateToModule('publications')}
                className="text-xs font-medium text-[#3B82F6] hover:text-[#60A5FA]"
              >
                Ver em Publicações
              </button>
            </div>

            {projectPublications.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">
                Nenhuma publicação agendada para este projeto ainda.
              </p>
            ) : (
              <div className="divide-y divide-[#222631]">
                {projectPublications.map((pub) => (
                  <div
                    key={pub.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="flex items-center gap-2 text-[#E5E7EB]">
                      <CalendarDays className="h-3.5 w-3.5 text-[#6B7280]" />
                      <span className="font-mono tabular-nums">
                        {formatDateBR(pub.scheduledDate)} · {pub.scheduledTime}
                      </span>
                      <span className="text-[#60A5FA]">{pub.platform}</span>
                    </div>
                    <span className="text-[#9CA3AF]">{pub.status}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Modal Universal de Visualização de Arquivos */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-4xl w-full rounded-xl border border-[#262B37] bg-[#14161B] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#222631] pb-3">
              <span className="text-sm font-semibold text-white">{previewModal.title}</span>
              <div className="flex items-center gap-3">
                {previewModal.kind === 'audio' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setDownloadError('');
                      try {
                        await mediaApi.downloadVerifiedAudioWav(
                          previewModal.url,
                          previewModal.fileName,
                          previewModal.fileName.toLowerCase().endsWith('.wav')
                        );
                      } catch (err) {
                        setDownloadError(
                          err instanceof Error ? err.message : 'Erro ao baixar áudio.'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Baixar arquivo</span>
                  </button>
                ) : previewModal.kind !== 'text' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setDownloadError('');
                      try {
                        await mediaApi.downloadVerifiedMediaBlob(
                          previewModal.url,
                          previewModal.fileName
                        );
                      } catch (err) {
                        setDownloadError(
                          err instanceof Error ? err.message : 'Erro ao baixar arquivo.'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Baixar arquivo</span>
                  </button>
                ) : null}
                {previewModal.kind === 'text' && previewModal.downloadUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleVerifiedDownload(
                        previewModal.downloadUrl!,
                        previewModal.fileName || 'arquivo.txt',
                        'text/plain;charset=utf-8'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Baixar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="rounded-md p-1 text-[#9CA3AF] hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {previewModal.kind === 'image' && (
              <div className="flex justify-center bg-[#0A0B0E] rounded-lg p-3">
                <img
                  src={previewModal.url}
                  alt={previewModal.title}
                  className="max-h-[75vh] w-auto rounded object-contain"
                />
              </div>
            )}

            {previewModal.kind === 'video' && (
              <div className="flex justify-center bg-[#0A0B0E] rounded-lg p-3">
                <video
                  src={previewModal.url}
                  controls
                  autoPlay
                  className="max-h-[75vh] w-full rounded"
                />
              </div>
            )}

            {previewModal.kind === 'audio' && (
              <div className="bg-[#0A0B0E] rounded-lg p-6 space-y-3">
                {downloadError && (
                  <p className="text-xs text-red-400">{downloadError}</p>
                )}
                {modalAudioSrc ? (
                  <audio src={modalAudioSrc} controls autoPlay className="w-full" />
                ) : !downloadError ? (
                  <p className="text-xs text-[#9CA3AF]">Validando áudio WAV...</p>
                ) : null}
              </div>
            )}

            {previewModal.kind === 'text' && (
              <pre className="max-h-[65vh] overflow-auto rounded-lg border border-[#222631] bg-[#0A0B0E] p-4 font-mono text-xs leading-relaxed text-[#E5E7EB] whitespace-pre-wrap">
                {previewModal.content}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
