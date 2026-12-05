import { Project } from '../types/studio';

export interface GeneratedStoryboardScene {
  order: number;
  title: string;
  scriptExcerpt: string;
  visualDescription: string;
  prompt: string;
  framing: string;
  durationSec: number;
  aspectRatio: '16:9' | '9:16';
}

export interface GenerateStoryboardResponse {
  continuityGuide: string;
  scenes: GeneratedStoryboardScene[];
}

function resolveProjectAspectRatio(project: Project): '16:9' | '9:16' {
  return project.format.includes('9:16') ? '9:16' : '16:9';
}

export const storyboardApi = {
  async generateStoryboard(project: Project): Promise<GenerateStoryboardResponse> {
    const response = await fetch('/api/storyboard/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectTitle: project.title,
        theme: project.theme,
        visualStyle: project.visualStyle,
        format: project.format,
        duration: project.duration,
        language: project.language,
        aspectRatio: resolveProjectAspectRatio(project),
        script: {
          hook: project.script.hook,
          body: project.script.body,
          cta: project.script.cta,
          voiceNotes: project.script.voiceNotes,
        },
      }),
    });

    const data = (await response.json().catch(() => ({}))) as Partial<GenerateStoryboardResponse> & {
      error?: string;
    };

    if (!response.ok || !Array.isArray(data.scenes)) {
      throw new Error(data.error || 'Erro ao gerar storyboard com a IA.');
    }

    return {
      continuityGuide: data.continuityGuide ?? '',
      scenes: data.scenes,
    };
  },

  async regenerateScene(
    project: Project,
    params: {
      targetOrder: number;
      currentTitle?: string;
      currentExcerpt?: string;
    }
  ): Promise<GeneratedStoryboardScene> {
    const response = await fetch('/api/storyboard/regenerate-scene', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectTitle: project.title,
        theme: project.theme,
        visualStyle: project.visualStyle,
        format: project.format,
        duration: project.duration,
        language: project.language,
        aspectRatio: resolveProjectAspectRatio(project),
        script: {
          hook: project.script.hook,
          body: project.script.body,
          cta: project.script.cta,
          voiceNotes: project.script.voiceNotes,
        },
        targetOrder: params.targetOrder,
        currentTitle: params.currentTitle,
        currentExcerpt: params.currentExcerpt,
        continuityContext: project.storyboardContinuity,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      scene?: GeneratedStoryboardScene;
      error?: string;
    };

    if (!response.ok || !data.scene) {
      throw new Error(data.error || 'Erro ao regenerar a cena selecionada.');
    }

    return data.scene;
  },
};
