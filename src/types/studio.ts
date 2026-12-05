export type NavSection =
  | 'dashboard'
  | 'new-production'
  | 'channels'
  | 'niches'
  | 'trends'
  | 'scripts'
  | 'image-studio'
  | 'video-studio'
  | 'auto-editor'
  | 'calendar'
  | 'publications'
  | 'analytics'
  | 'costs'
  | 'settings';

export type Platform = 'YouTube' | 'TikTok' | 'YouTube & TikTok';

export type ProjectStage =
  | 'Roteiro'
  | 'Imagens'
  | 'Vídeo'
  | 'Edição'
  | 'Finalizado'
  | 'Publicado';

export type ProjectFormat =
  | 'Vídeo Longo 16:9'
  | 'YouTube Shorts 9:16'
  | 'TikTok Vertical 9:16'
  | 'Série Episódica 16:9';

export type VisualStyle =
  | 'Cinematográfico Realista'
  | 'Documentário Editorial'
  | 'Animação 3D Estilizada'
  | 'Minimalista Corporativo'
  | 'Dark Storytelling';

export type ThumbnailStyle = 'Cinematográfico' | 'Documental' | 'Realista';

export type ProductionMode = 'free' | 'paid-manual';

export type CameraMotionType = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'static';

export type TransitionType = 'cut' | 'fade' | 'dissolve' | 'wipeleft' | 'slideleft';

export type SubtitleFontFamily =
  | 'DejaVu Sans'
  | 'Liberation Sans'
  | 'Liberation Serif'
  | 'DejaVu Sans Mono';

export type SubtitlePosition = 'inferior' | 'centro' | 'superior';

export type ProductionStepKey =
  | 'script'
  | 'images'
  | 'thumbnail'
  | 'narration'
  | 'subtitles'
  | 'scenes'
  | 'assembly';

export type ProductionStepStatus = 'pending' | 'running' | 'completed' | 'error' | 'skipped';

export interface ProductionStepState {
  key: ProductionStepKey;
  label: string;
  status: ProductionStepStatus;
  detail?: string;
  error?: string;
  updatedAt?: string;
}

export interface ProductionPipelineState {
  running: boolean;
  lastStartedAt?: string;
  lastCompletedAt?: string;
  config?: {
    additionalInstructions?: string;
    voiceName: string;
    narrationStyle: string;
    resolution: '720p' | '1080p';
    sceneCount: number;
  };
  steps: ProductionStepState[];
}

export interface MediaFileRef {
  id: string;
  fileName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  source: 'local-render' | 'upload' | 'gemini-free' | 'paid-connector';
  durationSec?: number;
  resolutionLabel?: string;
}

export interface ProjectThumbnailAsset extends MediaFileRef {
  titleText: string;
  subtitleText?: string;
  style: ThumbnailStyle;
  aspectRatio: '16:9' | '9:16';
  variantSeed?: number;
}

export interface ProjectNarrationAsset extends MediaFileRef {
  voiceName: string;
  voiceGender?: 'Feminina' | 'Masculina';
  language?: string;
  style?: string;
  speed?: number;
  chunksCount?: number;
  validated?: boolean;
}

export interface ProjectMusicAsset extends MediaFileRef {
  volume: number;
  fadeInSec?: number;
  fadeOutSec?: number;
}

export interface ProjectSfxAsset extends MediaFileRef {
  startSec: number;
  volume: number;
  fadeInSec?: number;
  fadeOutSec?: number;
  sceneOrder?: number;
}

export interface ProjectSubtitlesAsset extends MediaFileRef {
  srtContent: string;
  vttFileName?: string;
  vttUrl?: string;
  vttContent?: string;
}

export interface ProjectFinalVideoAsset extends MediaFileRef {
  aspectRatio: '16:9' | '9:16';
}

export interface Channel {
  id: string;
  name: string;
  niche: string;
  language: string;
  country: string;
  description: string;
  platform: Platform;
  frequency: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface ProjectScript {
  hook: string;
  body: string;
  cta: string;
  voiceNotes: string;
  updatedAt: string;
}

export interface SceneAsset {
  id: string;
  projectId: string;
  order: number;
  title: string;
  scriptExcerpt?: string;
  visualDescription?: string;
  prompt: string;
  framing: string;
  aspectRatio: '16:9' | '9:16' | '1:1';
  durationSec: number;
  status: 'Rascunho' | 'Pronto' | 'Aprovado';
  cameraMotion?: CameraMotionType;
  transition?: TransitionType;
  previewImage?: string;
  generatedByAI?: boolean;
  customImage?: MediaFileRef;
  videoClip?: MediaFileRef;
}

export interface AutoEditorPreset {
  subtitlesEnabled: boolean;
  subtitleStyle: 'Minimalista Limpo' | 'Destaque Palavra-Chave' | 'Legenda Editorial';
  subtitleFont?: SubtitleFontFamily;
  subtitleFontSize?: number;
  subtitlePosition?: SubtitlePosition;
  cutSilence: boolean;
  pacing: 'Dinâmico (TikTok/Shorts)' | 'Equilibrado' | 'Contemplativo (Documentário)';
  zoomMotion: boolean;
  transitionType?: TransitionType;
  transitionDurationSec?: number;
  audioNormalization: boolean;
  exportResolution: '1080p Full HD' | '4K Ultra HD';
}

export interface Project {
  id: string;
  channelId: string;
  title: string;
  theme: string;
  additionalInstructions?: string;
  language: string;
  format: ProjectFormat;
  duration: string;
  visualStyle: VisualStyle;
  stage: ProjectStage;
  productionMode?: ProductionMode;
  scheduledDate?: string;
  createdAt: string;
  updatedAt: string;
  estimatedCostBRL: number;
  script: ProjectScript;
  editorPreset: AutoEditorPreset;
  videoTrackName?: string;
  storyboardContinuity?: string;
  thumbnail?: ProjectThumbnailAsset;
  thumbnailVertical?: ProjectThumbnailAsset;
  narrationAudio?: ProjectNarrationAsset;
  musicAudio?: ProjectMusicAsset;
  sfxClips?: ProjectSfxAsset[];
  subtitlesFile?: ProjectSubtitlesAsset;
  finalVideo?: ProjectFinalVideoAsset;
  scriptExportFile?: MediaFileRef;
  productionPipeline?: ProductionPipelineState;
  isDemo?: boolean;
}

export interface PublicationItem {
  id: string;
  projectId: string;
  channelId: string;
  title: string;
  platform: 'YouTube' | 'TikTok';
  scheduledDate: string;
  scheduledTime: string;
  status: 'Rascunho' | 'Agendado' | 'Publicado';
  caption: string;
  privacyStatus?: 'private' | 'unlisted' | 'public';
  tags?: string[];
  youtubeVideoId?: string;
  tiktokPublishId?: string;
  publishedUrl?: string;
  externalStatus?: string;
  lastError?: string;
  isDemo?: boolean;
}

export interface ActivityLog {
  id: string;
  action: string;
  target: string;
  category: 'canal' | 'projeto' | 'roteiro' | 'estudio' | 'publicacao' | 'sistema';
  timestamp: string;
}

export interface NicheSuggestion {
  id: string;
  name: string;
  category: string;
  platformFocus: 'YouTube' | 'TikTok' | 'Ambos';
  language: string;
  competition: 'Baixa' | 'Média' | 'Alta';
  rpmEstimate: string;
  recommendedFormat: ProjectFormat;
  summary: string;
  saved?: boolean;
}

export interface TrendTopic {
  id: string;
  topic: string;
  niche: string;
  platform: 'YouTube' | 'TikTok';
  region: string;
  growthLabel: string;
  format: ProjectFormat;
  hookIdea: string;
}

export interface CostConfig {
  scriptUnitBRL: number;
  imageSceneBRL: number;
  videoMinuteBRL: number;
  autoEditUnitBRL: number;
  monthlyBudgetBRL: number;
}

export interface StudioSettings {
  workspaceName: string;
  producerName: string;
  defaultLanguage: string;
  defaultCountry: string;
  timezone: string;
  compactDensity: boolean;
  showDemoWatermarkNotice: boolean;
  allowPaidServices: boolean;
}

export interface WeeklyProductionPoint {
  day: string;
  youtube: number;
  tiktok: number;
}

export interface StudioState {
  channels: Channel[];
  projects: Project[];
  scenes: SceneAsset[];
  publications: PublicationItem[];
  activities: ActivityLog[];
  savedNicheIds: string[];
  costConfig: CostConfig;
  settings: StudioSettings;
}
