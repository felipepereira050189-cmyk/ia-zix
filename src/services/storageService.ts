import { INITIAL_DEMO_STATE } from '../data/demoData';
import { ProductionMode, StudioState } from '../types/studio';

const STORAGE_KEY = 'vision_lab_ai_workspace_v1';

/**
 * Normaliza e preserva dados existentes garantindo modo gratuito padrão e novos campos.
 */
export function normalizeStudioState(parsed: Partial<StudioState> | null | undefined): StudioState {
  if (!parsed || typeof parsed !== 'object') {
    return structuredClone(INITIAL_DEMO_STATE);
  }

  const loadedProjects = Array.isArray(parsed.projects)
    ? parsed.projects.map((p) => {
        const mode: ProductionMode =
          p.productionMode === 'paid-manual' ? 'paid-manual' : 'free';
        return {
          ...p,
          productionMode: mode,
          estimatedCostBRL: mode === 'free' ? 0 : Number(p.estimatedCostBRL) || 0,
          sfxClips: Array.isArray(p.sfxClips) ? p.sfxClips : [],
          editorPreset: {
            ...p.editorPreset,
            subtitleFont: p.editorPreset?.subtitleFont || 'DejaVu Sans',
            subtitleFontSize: p.editorPreset?.subtitleFontSize ?? 20,
            subtitlePosition: p.editorPreset?.subtitlePosition || 'inferior',
            transitionType: p.editorPreset?.transitionType || 'fade',
            transitionDurationSec: p.editorPreset?.transitionDurationSec ?? 0.5,
          },
        };
      })
    : structuredClone(INITIAL_DEMO_STATE.projects);

  return {
    channels: Array.isArray(parsed.channels)
      ? parsed.channels
      : structuredClone(INITIAL_DEMO_STATE.channels),
    projects: loadedProjects,
    scenes: Array.isArray(parsed.scenes)
      ? parsed.scenes
      : structuredClone(INITIAL_DEMO_STATE.scenes),
    publications: Array.isArray(parsed.publications)
      ? parsed.publications
      : structuredClone(INITIAL_DEMO_STATE.publications),
    activities: Array.isArray(parsed.activities)
      ? parsed.activities
      : structuredClone(INITIAL_DEMO_STATE.activities),
    savedNicheIds: Array.isArray(parsed.savedNicheIds)
      ? parsed.savedNicheIds
      : structuredClone(INITIAL_DEMO_STATE.savedNicheIds),
    costConfig: parsed.costConfig
      ? { ...INITIAL_DEMO_STATE.costConfig, ...parsed.costConfig }
      : structuredClone(INITIAL_DEMO_STATE.costConfig),
    settings: parsed.settings
      ? {
          ...INITIAL_DEMO_STATE.settings,
          ...parsed.settings,
          allowPaidServices: Boolean(parsed.settings.allowPaidServices),
        }
      : structuredClone(INITIAL_DEMO_STATE.settings),
  };
}

export const storageService = {
  hasLocalData(): boolean {
    try {
      return Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  },

  loadState(): StudioState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return structuredClone(INITIAL_DEMO_STATE);
      }
      const parsed = JSON.parse(raw) as Partial<StudioState>;
      return normalizeStudioState(parsed);
    } catch {
      return structuredClone(INITIAL_DEMO_STATE);
    }
  },

  saveState(state: StudioState): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Falha silenciosa caso armazenamento local esteja indisponível
    }
  },

  resetToDemo(): StudioState {
    const fresh = structuredClone(INITIAL_DEMO_STATE);
    this.saveState(fresh);
    return fresh;
  },

  exportBackupJSON(state: StudioState): string {
    return JSON.stringify(state, null, 2);
  },

  parseBackupJSON(jsonText: string): StudioState | null {
    try {
      const parsed = JSON.parse(jsonText) as Partial<StudioState>;
      if (!parsed || !Array.isArray(parsed.channels) || !Array.isArray(parsed.projects)) {
        return null;
      }
      return normalizeStudioState(parsed);
    } catch {
      return null;
    }
  },
};
