import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { normalizeStudioState, storageService } from '../services/storageService';
import {
  ActivityLog,
  AutoEditorPreset,
  Channel,
  CostConfig,
  MediaFileRef,
  NavSection,
  Platform,
  ProductionMode,
  ProductionPipelineState,
  Project,
  ProjectFinalVideoAsset,
  ProjectFormat,
  ProjectMusicAsset,
  ProjectNarrationAsset,
  ProjectScript,
  ProjectSfxAsset,
  ProjectStage,
  ProjectSubtitlesAsset,
  ProjectThumbnailAsset,
  PublicationItem,
  SceneAsset,
  StudioSettings,
  StudioState,
  VisualStyle,
} from '../types/studio';

export interface ChannelFormInput {
  name: string;
  niche: string;
  language: string;
  country: string;
  description: string;
  platform: Platform;
  frequency: string;
}

export interface ProjectFormInput {
  channelId: string;
  title: string;
  theme: string;
  additionalInstructions?: string;
  language: string;
  format: ProjectFormat;
  duration: string;
  visualStyle: VisualStyle;
  productionMode?: ProductionMode;
  stage?: ProjectStage;
  scheduledDate?: string;
}

interface ProjectReturnContext {
  section: NavSection;
  channelId: string | null;
}

interface StudioContextValue {
  state: StudioState;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;

  // Navegação contextual de Canal -> Projetos -> Detalhes do Projeto
  viewingChannelId: string | null;
  viewingProjectId: string | null;
  openChannelProjects: (channelId: string) => void;
  closeChannelProjects: () => void;
  openProjectDetail: (projectId: string, returnChannelId?: string | null) => void;
  closeProjectDetail: () => void;

  // Modais globais reutilizáveis
  channelModalOpen: boolean;
  editingChannel: Channel | null;
  channelPrefill: Partial<ChannelFormInput> | null;
  openChannelModal: (channel?: Channel | null, prefill?: Partial<ChannelFormInput>) => void;
  closeChannelModal: () => void;

  projectModalOpen: boolean;
  editingProject: Project | null;
  projectPrefill: Partial<ProjectFormInput> | null;
  openProjectModal: (project?: Project | null, prefill?: Partial<ProjectFormInput>) => void;
  closeProjectModal: () => void;

  // Operações de Canais
  saveChannel: (data: ChannelFormInput, id?: string) => Channel;
  deleteChannel: (id: string) => void;

  // Operações de Projetos
  saveProject: (data: ProjectFormInput, id?: string) => Project;
  updateProjectTitleAndTheme: (id: string, title: string, theme?: string) => void;
  updateProjectStage: (id: string, stage: ProjectStage) => void;
  updateProjectProductionMode: (id: string, mode: ProductionMode) => void;
  updateProjectPipeline: (id: string, pipeline: ProductionPipelineState) => void;
  deleteProject: (id: string) => void;

  // Roteiro & Estúdios
  updateProjectScript: (projectId: string, script: ProjectScript) => void;
  updateProjectEditorPreset: (projectId: string, preset: AutoEditorPreset) => void;
  updateProjectVideoTrack: (projectId: string, trackName: string) => void;
  setProjectThumbnail: (projectId: string, thumbnail: ProjectThumbnailAsset | undefined) => void;
  setProjectThumbnailVertical: (
    projectId: string,
    thumbnailVertical: ProjectThumbnailAsset | undefined
  ) => void;
  setProjectNarration: (projectId: string, narration: ProjectNarrationAsset | undefined) => void;
  setProjectMusic: (projectId: string, music: ProjectMusicAsset | undefined) => void;
  addProjectSfx: (projectId: string, sfx: ProjectSfxAsset) => void;
  updateProjectSfx: (projectId: string, sfxId: string, patch: Partial<ProjectSfxAsset>) => void;
  removeProjectSfx: (projectId: string, sfxId: string) => void;
  setProjectSubtitles: (projectId: string, subtitles: ProjectSubtitlesAsset | undefined) => void;
  setProjectFinalVideo: (projectId: string, finalVideo: ProjectFinalVideoAsset | undefined) => void;
  setProjectScriptExport: (projectId: string, fileRef: MediaFileRef | undefined) => void;
  addScene: (scene: Omit<SceneAsset, 'id'>) => void;
  replaceProjectScenes: (
    projectId: string,
    newScenes: Array<Omit<SceneAsset, 'id' | 'projectId'>>,
    continuityGuide?: string
  ) => SceneAsset[];
  updateScene: (id: string, patch: Partial<SceneAsset>) => void;
  deleteScene: (id: string) => void;

  // Publicações & Calendário
  savePublication: (pub: Omit<PublicationItem, 'id'>, id?: string) => PublicationItem;
  updatePublicationStatus: (id: string, status: PublicationItem['status']) => void;
  deletePublication: (id: string) => void;

  // Nichos, Custos & Configurações
  toggleSavedNiche: (nicheId: string) => void;
  updateCostConfig: (config: CostConfig) => void;
  updateSettings: (settings: StudioSettings) => void;
  resetDemoData: () => void;
  importBackup: (json: string) => boolean;
}

const StudioContext = createContext<StudioContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function estimateProjectCost(
  duration: string,
  format: ProjectFormat,
  costConfig: CostConfig,
  productionMode: ProductionMode = 'free'
): number {
  if (productionMode === 'free') {
    return 0;
  }
  const numericMatch = duration.match(/\d+/);
  const value = numericMatch ? Number(numericMatch[0]) : 1;
  const isSeconds = duration.toLowerCase().includes('seg');
  const minutes = isSeconds ? Math.max(1, value / 60) : value;
  const scenesCount = format.includes('9:16') ? 4 : Math.max(5, Math.round(minutes * 1.4));
  const total =
    costConfig.scriptUnitBRL +
    scenesCount * costConfig.imageSceneBRL +
    minutes * costConfig.videoMinuteBRL +
    costConfig.autoEditUnitBRL;
  return Number(total.toFixed(2));
}

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<StudioState>(() => storageService.loadState());
  const [activeSection, setActiveSectionState] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    const loaded = storageService.loadState();
    return loaded.projects[0]?.id ?? '';
  });
  const serverHydratedRef = useRef(false);

  const [viewingChannelId, setViewingChannelId] = useState<string | null>(null);
  const [viewingProjectId, setViewingProjectId] = useState<string | null>(null);
  const [projectReturnContext, setProjectReturnContext] = useState<ProjectReturnContext>({
    section: 'channels',
    channelId: null,
  });

  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [channelPrefill, setChannelPrefill] = useState<Partial<ChannelFormInput> | null>(null);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [projectPrefill, setProjectPrefill] = useState<Partial<ProjectFormInput> | null>(null);

  // Hidrata estado persistido do servidor sem apagar registros locais existentes
  useEffect(() => {
    let cancelled = false;
    fetch('/api/workspace/state', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { state?: Partial<StudioState> | null } | null) => {
        if (cancelled) return;
        if (data?.state && Array.isArray(data.state.projects) && data.state.projects.length > 0) {
          const normalized = normalizeStudioState(data.state);
          // Se o localStorage ainda estava vazio/demo e servidor tem dados reais, usa do servidor
          // Se ambos têm dados, preserva união por ID priorizando registros modificados mais recentemente
          setState((localCurrent) => {
            const hasLocalReal =
              storageService.hasLocalData() &&
              localCurrent.projects.some((p) => !p.isDemo);
            const hasServerReal = normalized.projects.some((p) => !p.isDemo);
            if (!hasLocalReal && hasServerReal) {
              setSelectedProjectId((prev) =>
                normalized.projects.some((p) => p.id === prev)
                  ? prev
                  : normalized.projects[0]?.id ?? ''
              );
              return normalized;
            }
            if (hasLocalReal && !hasServerReal) {
              return localCurrent;
            }
            // Ambos têm projetos: faz merge inteligente preservando projetos mais recentes
            const projectMap = new Map<string, Project>();
            for (const p of normalized.projects) projectMap.set(p.id, p);
            for (const p of localCurrent.projects) {
              const srv = projectMap.get(p.id);
              if (!srv || new Date(p.updatedAt).getTime() >= new Date(srv.updatedAt).getTime()) {
                projectMap.set(p.id, p);
              }
            }
            const mergedProjects = Array.from(projectMap.values()).sort(
              (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
            );

            const channelMap = new Map<string, Channel>();
            for (const c of normalized.channels) channelMap.set(c.id, c);
            for (const c of localCurrent.channels) channelMap.set(c.id, c);

            const sceneMap = new Map<string, SceneAsset>();
            for (const s of normalized.scenes) sceneMap.set(s.id, s);
            for (const s of localCurrent.scenes) sceneMap.set(s.id, s);

            const pubMap = new Map<string, PublicationItem>();
            for (const pub of normalized.publications) pubMap.set(pub.id, pub);
            for (const pub of localCurrent.publications) pubMap.set(pub.id, pub);

            return {
              ...localCurrent,
              channels: Array.from(channelMap.values()),
              projects: mergedProjects,
              scenes: Array.from(sceneMap.values()),
              publications: Array.from(pubMap.values()),
            };
          });
        }
        serverHydratedRef.current = true;
      })
      .catch(() => {
        serverHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    storageService.saveState(state);
    if (!serverHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      fetch('/api/workspace/state', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state }),
      }).catch(() => {
        // Silencioso caso servidor esteja reiniciando
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [state]);

  const setActiveSection = useCallback((section: NavSection) => {
    setActiveSectionState(section);
    setViewingProjectId(null);
    if (section !== 'channels') {
      setViewingChannelId(null);
    }
  }, []);

  const openChannelProjects = useCallback((channelId: string) => {
    setActiveSectionState('channels');
    setViewingChannelId(channelId);
    setViewingProjectId(null);
  }, []);

  const closeChannelProjects = useCallback(() => {
    setViewingChannelId(null);
    setViewingProjectId(null);
  }, []);

  const openProjectDetail = useCallback(
    (projectId: string, returnChannelId?: string | null) => {
      setProjectReturnContext({
        section: activeSection,
        channelId: returnChannelId !== undefined ? returnChannelId : viewingChannelId,
      });
      setSelectedProjectId(projectId);
      setViewingProjectId(projectId);
    },
    [activeSection, viewingChannelId]
  );

  const closeProjectDetail = useCallback(() => {
    setViewingProjectId(null);
    setActiveSectionState(projectReturnContext.section);
    setViewingChannelId(projectReturnContext.channelId);
  }, [projectReturnContext]);

  const appendActivity = useCallback(
    (prev: StudioState, action: string, target: string, category: ActivityLog['category']): ActivityLog[] => {
      const entry: ActivityLog = {
        id: makeId('act'),
        action,
        target,
        category,
        timestamp: new Date().toISOString(),
      };
      return [entry, ...prev.activities].slice(0, 30);
    },
    []
  );

  const openChannelModal = useCallback(
    (channel: Channel | null = null, prefill: Partial<ChannelFormInput> | undefined = undefined) => {
      setEditingChannel(channel);
      setChannelPrefill(prefill ?? null);
      setChannelModalOpen(true);
    },
    []
  );

  const closeChannelModal = useCallback(() => {
    setChannelModalOpen(false);
    setEditingChannel(null);
    setChannelPrefill(null);
  }, []);

  const openProjectModal = useCallback(
    (project: Project | null = null, prefill: Partial<ProjectFormInput> | undefined = undefined) => {
      setEditingProject(project);
      setProjectPrefill(prefill ?? null);
      setProjectModalOpen(true);
    },
    []
  );

  const closeProjectModal = useCallback(() => {
    setProjectModalOpen(false);
    setEditingProject(null);
    setProjectPrefill(null);
  }, []);

  const saveChannel = useCallback(
    (data: ChannelFormInput, id?: string): Channel => {
      const now = new Date().toISOString();
      if (id) {
        let updatedChannel: Channel | null = null;
        setState((prev) => {
          const channels = prev.channels.map((ch) => {
            if (ch.id === id) {
              updatedChannel = { ...ch, ...data, isDemo: false };
              return updatedChannel;
            }
            return ch;
          });
          return {
            ...prev,
            channels,
            activities: appendActivity(prev, 'Canal atualizado', data.name, 'canal'),
          };
        });
        return (
          updatedChannel ?? {
            id,
            ...data,
            createdAt: now,
          }
        );
      }

      const newChannel: Channel = {
        id: makeId('ch'),
        ...data,
        createdAt: now,
        isDemo: false,
      };
      setState((prev) => ({
        ...prev,
        channels: [newChannel, ...prev.channels],
        activities: appendActivity(prev, 'Novo canal cadastrado', newChannel.name, 'canal'),
      }));
      return newChannel;
    },
    [appendActivity]
  );

  const deleteChannel = useCallback(
    (id: string) => {
      if (viewingChannelId === id) {
        setViewingChannelId(null);
      }
      setState((prev) => {
        const target = prev.channels.find((c) => c.id === id);
        return {
          ...prev,
          channels: prev.channels.filter((c) => c.id !== id),
          publications: prev.publications.filter((p) => p.channelId !== id),
          activities: appendActivity(
            prev,
            'Canal removido',
            target?.name ?? 'Canal',
            'canal'
          ),
        };
      });
    },
    [appendActivity, viewingChannelId]
  );

  const saveProject = useCallback(
    (data: ProjectFormInput, id?: string): Project => {
      const now = new Date().toISOString();
      const targetMode: ProductionMode = data.productionMode ?? 'free';
      if (id) {
        let updated: Project | null = null;
        setState((prev) => {
          const projects = prev.projects.map((p) => {
            if (p.id === id) {
              const effectiveMode = data.productionMode ?? p.productionMode ?? 'free';
              updated = {
                ...p,
                ...data,
                productionMode: effectiveMode,
                stage: data.stage ?? p.stage,
                updatedAt: now,
                estimatedCostBRL: estimateProjectCost(
                  data.duration,
                  data.format,
                  prev.costConfig,
                  effectiveMode
                ),
                isDemo: false,
              };
              return updated;
            }
            return p;
          });
          return {
            ...prev,
            projects,
            activities: appendActivity(prev, 'Projeto editado', data.title, 'projeto'),
          };
        });
        return (
          updated ?? {
            id,
            ...data,
            productionMode: targetMode,
            stage: data.stage ?? 'Roteiro',
            createdAt: now,
            updatedAt: now,
            estimatedCostBRL: 0,
            sfxClips: [],
            script: { hook: '', body: '', cta: '', voiceNotes: '', updatedAt: now },
            editorPreset: {
              subtitlesEnabled: true,
              subtitleStyle: 'Minimalista Limpo',
              subtitleFont: 'DejaVu Sans',
              subtitleFontSize: 20,
              subtitlePosition: 'inferior',
              cutSilence: true,
              pacing: 'Equilibrado',
              zoomMotion: true,
              transitionType: 'fade',
              transitionDurationSec: 0.5,
              audioNormalization: true,
              exportResolution: '1080p Full HD',
            },
          }
        );
      }

      const newProject: Project = {
        id: makeId('prj'),
        channelId: data.channelId,
        title: data.title,
        theme: data.theme,
        additionalInstructions: data.additionalInstructions,
        language: data.language,
        format: data.format,
        duration: data.duration,
        visualStyle: data.visualStyle,
        productionMode: targetMode,
        stage: data.stage ?? 'Roteiro',
        scheduledDate: data.scheduledDate ?? '',
        createdAt: now,
        updatedAt: now,
        estimatedCostBRL: estimateProjectCost(data.duration, data.format, state.costConfig, targetMode),
        isDemo: false,
        sfxClips: [],
        videoTrackName: 'Precisão Urbana (Minimal Tech)',
        script: {
          hook: `Abertura inicial sobre ${data.theme}.`,
          body: `Desenvolvimento estruturado em ${data.duration} com linguagem em ${data.language} e abordagem ${data.visualStyle}.`,
          cta: 'Inscreva-se e acompanhe o próximo episódio do canal.',
          voiceNotes: 'Ritmo claro e pausas naturais entre blocos.',
          updatedAt: now,
        },
        editorPreset: {
          subtitlesEnabled: true,
          subtitleStyle: data.format.includes('9:16') ? 'Destaque Palavra-Chave' : 'Minimalista Limpo',
          subtitleFont: 'DejaVu Sans',
          subtitleFontSize: data.format.includes('9:16') ? 16 : 20,
          subtitlePosition: 'inferior',
          cutSilence: true,
          pacing: data.format.includes('9:16') ? 'Dinâmico (TikTok/Shorts)' : 'Equilibrado',
          zoomMotion: true,
          transitionType: 'fade',
          transitionDurationSec: 0.5,
          audioNormalization: true,
          exportResolution: '1080p Full HD',
        },
      };

      setState((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
        activities: appendActivity(prev, 'Novo projeto criado (Modo Gratuito)', newProject.title, 'projeto'),
      }));
      setSelectedProjectId(newProject.id);
      return newProject;
    },
    [appendActivity, state.costConfig]
  );

  const updateProjectTitleAndTheme = useCallback(
    (id: string, title: string, theme?: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id
            ? {
                ...p,
                title,
                ...(theme ? { theme } : {}),
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
    },
    []
  );

  const updateProjectStage = useCallback(
    (id: string, stage: ProjectStage) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === id);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === id ? { ...p, stage, updatedAt: new Date().toISOString() } : p
          ),
          activities: appendActivity(
            prev,
            `Etapa atualizada para ${stage}`,
            target?.title ?? 'Projeto',
            'projeto'
          ),
        };
      });
    },
    [appendActivity]
  );

  const updateProjectProductionMode = useCallback(
    (id: string, productionMode: ProductionMode) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === id);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === id
              ? {
                  ...p,
                  productionMode,
                  estimatedCostBRL: estimateProjectCost(
                    p.duration,
                    p.format,
                    prev.costConfig,
                    productionMode
                  ),
                  updatedAt: new Date().toISOString(),
                }
              : p
          ),
          activities: appendActivity(
            prev,
            productionMode === 'free'
              ? 'Modo Gratuito ativado no projeto'
              : 'Modo Pago Manual selecionado no projeto',
            target?.title ?? 'Projeto',
            'projeto'
          ),
        };
      });
    },
    [appendActivity]
  );

  const updateProjectPipeline = useCallback((id: string, productionPipeline: ProductionPipelineState) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === id ? { ...p, productionPipeline, updatedAt: new Date().toISOString() } : p
      ),
    }));
  }, []);

  const deleteProject = useCallback(
    (id: string) => {
      if (viewingProjectId === id) {
        setViewingProjectId(null);
      }
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === id);
        const remaining = prev.projects.filter((p) => p.id !== id);
        if (selectedProjectId === id) {
          setSelectedProjectId(remaining[0]?.id ?? '');
        }
        return {
          ...prev,
          projects: remaining,
          scenes: prev.scenes.filter((s) => s.projectId !== id),
          publications: prev.publications.filter((pub) => pub.projectId !== id),
          activities: appendActivity(
            prev,
            'Projeto excluído',
            target?.title ?? 'Projeto',
            'projeto'
          ),
        };
      });
    },
    [appendActivity, selectedProjectId, viewingProjectId]
  );

  const updateProjectScript = useCallback(
    (projectId: string, script: ProjectScript) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  script: { ...script, updatedAt: new Date().toISOString() },
                  updatedAt: new Date().toISOString(),
                }
              : p
          ),
          activities: appendActivity(
            prev,
            'Roteiro salvo no workspace',
            target?.title ?? 'Projeto',
            'roteiro'
          ),
        };
      });
    },
    [appendActivity]
  );

  const updateProjectEditorPreset = useCallback(
    (projectId: string, preset: AutoEditorPreset) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, editorPreset: preset, updatedAt: new Date().toISOString() }
              : p
          ),
          activities: appendActivity(
            prev,
            'Preset do editor automático salvo',
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const updateProjectVideoTrack = useCallback(
    (projectId: string, trackName: string) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, videoTrackName: trackName, updatedAt: new Date().toISOString() }
              : p
          ),
          activities: appendActivity(
            prev,
            `Trilha sonora vinculada: ${trackName}`,
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const setProjectThumbnail = useCallback(
    (projectId: string, thumbnail: ProjectThumbnailAsset | undefined) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, thumbnail, updatedAt: new Date().toISOString() }
              : p
          ),
          activities: appendActivity(
            prev,
            thumbnail ? `Thumbnail salva (${thumbnail.aspectRatio})` : 'Thumbnail removida',
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const setProjectThumbnailVertical = useCallback(
    (projectId: string, thumbnailVertical: ProjectThumbnailAsset | undefined) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, thumbnailVertical, updatedAt: new Date().toISOString() }
              : p
          ),
          activities: appendActivity(
            prev,
            thumbnailVertical ? 'Capa vertical 9:16 salva' : 'Capa vertical removida',
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const setProjectNarration = useCallback(
    (projectId: string, narrationAudio: ProjectNarrationAsset | undefined) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, narrationAudio, updatedAt: new Date().toISOString() }
              : p
          ),
          activities: appendActivity(
            prev,
            narrationAudio
              ? `Narração em áudio salva (${narrationAudio.voiceName})`
              : 'Narração removida',
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const setProjectMusic = useCallback(
    (projectId: string, musicAudio: ProjectMusicAsset | undefined) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, musicAudio, updatedAt: new Date().toISOString() }
              : p
          ),
          activities: appendActivity(
            prev,
            musicAudio ? `Música anexada: ${musicAudio.fileName}` : 'Música removida',
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const addProjectSfx = useCallback(
    (projectId: string, sfx: ProjectSfxAsset) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  sfxClips: [...(p.sfxClips || []), sfx],
                  updatedAt: new Date().toISOString(),
                }
              : p
          ),
          activities: appendActivity(
            prev,
            `Efeito sonoro adicionado: ${sfx.fileName}`,
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const updateProjectSfx = useCallback(
    (projectId: string, sfxId: string, patch: Partial<ProjectSfxAsset>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                sfxClips: (p.sfxClips || []).map((item) =>
                  item.id === sfxId ? { ...item, ...patch } : item
                ),
                updatedAt: new Date().toISOString(),
              }
            : p
        ),
      }));
    },
    []
  );

  const removeProjectSfx = useCallback((projectId: string, sfxId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              sfxClips: (p.sfxClips || []).filter((item) => item.id !== sfxId),
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    }));
  }, []);

  const setProjectSubtitles = useCallback(
    (projectId: string, subtitlesFile: ProjectSubtitlesAsset | undefined) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? { ...p, subtitlesFile, updatedAt: new Date().toISOString() }
              : p
          ),
          activities: appendActivity(
            prev,
            subtitlesFile ? 'Legendas SRT/VTT salvas' : 'Legendas removidas',
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const setProjectFinalVideo = useCallback(
    (projectId: string, finalVideo: ProjectFinalVideoAsset | undefined) => {
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        return {
          ...prev,
          projects: prev.projects.map((p) =>
            p.id === projectId
              ? {
                  ...p,
                  finalVideo,
                  stage: finalVideo ? 'Finalizado' : p.stage,
                  updatedAt: new Date().toISOString(),
                }
              : p
          ),
          activities: appendActivity(
            prev,
            finalVideo ? `Vídeo final MP4 exportado (${finalVideo.aspectRatio})` : 'MP4 final removido',
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
    },
    [appendActivity]
  );

  const setProjectScriptExport = useCallback(
    (projectId: string, scriptExportFile: MediaFileRef | undefined) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === projectId
            ? { ...p, scriptExportFile, updatedAt: new Date().toISOString() }
            : p
        ),
      }));
    },
    []
  );

  const addScene = useCallback(
    (scene: Omit<SceneAsset, 'id'>) => {
      const created: SceneAsset = { ...scene, id: makeId('scn') };
      setState((prev) => ({
        ...prev,
        scenes: [...prev.scenes, created],
        activities: appendActivity(prev, 'Nova cena adicionada', created.title, 'estudio'),
      }));
    },
    [appendActivity]
  );

  const replaceProjectScenes = useCallback(
    (
      projectId: string,
      newScenes: Array<Omit<SceneAsset, 'id' | 'projectId'>>,
      continuityGuide?: string
    ): SceneAsset[] => {
      const createdScenes: SceneAsset[] = newScenes.map((scene, idx) => ({
        ...scene,
        id: makeId('scn'),
        projectId,
        order: idx + 1,
      }));
      setState((prev) => {
        const target = prev.projects.find((p) => p.id === projectId);
        const otherScenes = prev.scenes.filter((s) => s.projectId !== projectId);

        const updatedProjects = prev.projects.map((p) =>
          p.id === projectId
            ? {
                ...p,
                storyboardContinuity: continuityGuide ?? p.storyboardContinuity,
                updatedAt: new Date().toISOString(),
              }
            : p
        );

        return {
          ...prev,
          projects: updatedProjects,
          scenes: [...otherScenes, ...createdScenes],
          activities: appendActivity(
            prev,
            `Storyboard gerado com IA (${createdScenes.length} cenas)`,
            target?.title ?? 'Projeto',
            'estudio'
          ),
        };
      });
      return createdScenes;
    },
    [appendActivity]
  );

  const updateScene = useCallback((id: string, patch: Partial<SceneAsset>) => {
    setState((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const deleteScene = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.scenes.find((s) => s.id === id);
      const remaining = prev.scenes.filter((s) => s.id !== id);
      if (!target) {
        return { ...prev, scenes: remaining };
      }
      let orderCounter = 1;
      const renumbered = remaining.map((s) => {
        if (s.projectId !== target.projectId) return s;
        return { ...s, order: orderCounter++ };
      });
      return {
        ...prev,
        scenes: renumbered,
      };
    });
  }, []);

  const savePublication = useCallback(
    (pub: Omit<PublicationItem, 'id'>, id?: string): PublicationItem => {
      let result: PublicationItem = {
        ...pub,
        id: id || makeId('pub'),
        isDemo: false,
      };
      setState((prev) => {
        if (id) {
          return {
            ...prev,
            publications: prev.publications.map((item) =>
              item.id === id ? { ...item, ...pub, isDemo: false } : item
            ),
            activities: appendActivity(prev, 'Agendamento atualizado', pub.title, 'publicacao'),
          };
        }
        return {
          ...prev,
          publications: [result, ...prev.publications],
          activities: appendActivity(prev, 'Publicação registrada', pub.title, 'publicacao'),
        };
      });
      return result;
    },
    [appendActivity]
  );

  const updatePublicationStatus = useCallback(
    (id: string, status: PublicationItem['status']) => {
      setState((prev) => {
        const target = prev.publications.find((p) => p.id === id);
        return {
          ...prev,
          publications: prev.publications.map((item) =>
            item.id === id ? { ...item, status } : item
          ),
          activities: appendActivity(
            prev,
            `Publicação marcada como ${status}`,
            target?.title ?? 'Publicação',
            'publicacao'
          ),
        };
      });
    },
    [appendActivity]
  );

  const deletePublication = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      publications: prev.publications.filter((item) => item.id !== id),
    }));
  }, []);

  const toggleSavedNiche = useCallback((nicheId: string) => {
    setState((prev) => {
      const exists = prev.savedNicheIds.includes(nicheId);
      return {
        ...prev,
        savedNicheIds: exists
          ? prev.savedNicheIds.filter((id) => id !== nicheId)
          : [...prev.savedNicheIds, nicheId],
      };
    });
  }, []);

  const updateCostConfig = useCallback(
    (costConfig: CostConfig) => {
      setState((prev) => ({
        ...prev,
        costConfig,
        activities: appendActivity(
          prev,
          'Parâmetros de estimativa atualizados',
          `Orçamento R$ ${costConfig.monthlyBudgetBRL.toFixed(0)}`,
          'sistema'
        ),
      }));
    },
    [appendActivity]
  );

  const updateSettings = useCallback(
    (settings: StudioSettings) => {
      setState((prev) => ({
        ...prev,
        settings,
        activities: appendActivity(
          prev,
          'Configurações do workspace salvas',
          settings.workspaceName,
          'sistema'
        ),
      }));
    },
    [appendActivity]
  );

  const resetDemoData = useCallback(() => {
    const fresh = storageService.resetToDemo();
    setState(fresh);
    setSelectedProjectId(fresh.projects[0]?.id ?? '');
  }, []);

  const importBackup = useCallback((json: string): boolean => {
    const parsed = storageService.parseBackupJSON(json);
    if (!parsed) return false;
    setState(parsed);
    setSelectedProjectId(parsed.projects[0]?.id ?? '');
    return true;
  }, []);

  return (
    <StudioContext.Provider
      value={{
        state,
        activeSection,
        setActiveSection,
        selectedProjectId,
        setSelectedProjectId,
        viewingChannelId,
        viewingProjectId,
        openChannelProjects,
        closeChannelProjects,
        openProjectDetail,
        closeProjectDetail,
        channelModalOpen,
        editingChannel,
        channelPrefill,
        openChannelModal,
        closeChannelModal,
        projectModalOpen,
        editingProject,
        projectPrefill,
        openProjectModal,
        closeProjectModal,
        saveChannel,
        deleteChannel,
        saveProject,
        updateProjectTitleAndTheme,
        updateProjectStage,
        updateProjectProductionMode,
        updateProjectPipeline,
        deleteProject,
        updateProjectScript,
        updateProjectEditorPreset,
        updateProjectVideoTrack,
        setProjectThumbnail,
        setProjectThumbnailVertical,
        setProjectNarration,
        setProjectMusic,
        addProjectSfx,
        updateProjectSfx,
        removeProjectSfx,
        setProjectSubtitles,
        setProjectFinalVideo,
        setProjectScriptExport,
        addScene,
        replaceProjectScenes,
        updateScene,
        deleteScene,
        savePublication,
        updatePublicationStatus,
        deletePublication,
        toggleSavedNiche,
        updateCostConfig,
        updateSettings,
        resetDemoData,
        importBackup,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio deve ser utilizado dentro de StudioProvider');
  }
  return ctx;
}
