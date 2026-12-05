import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ThinkingLevel, Type } from '@google/genai';
import {
  deleteProjectMediaFile,
  getMediaFilePathIfExists,
  getMimeForFileName,
  isSupportedMimeType,
  resolveProjectFile,
  saveProjectMediaBuffer,
  sanitizeIdSegment,
} from './server/mediaStore.ts';
import {
  animateImageToMp4,
  isValidWavBuffer,
  probeMediaDuration,
  renderFinalMp4,
  type CameraMotionType,
  type TimelineClipInput,
  type TransitionType,
} from './server/ffmpegService.ts';
import {
  generateFreeSubtitlesSrt,
  generateFreeTtsWav,
  generatePaidSceneVideo,
  generatePaidThumbnailImage,
  getGeminiClient,
  getIntegrationsStatus,
  isPaidGeminiEnabled,
} from './server/geminiMediaService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

interface StoryboardRequestBody {
  projectTitle: string;
  theme: string;
  visualStyle: string;
  format: string;
  duration: string;
  language: string;
  aspectRatio: '16:9' | '9:16';
  script: {
    hook: string;
    body: string;
    cta: string;
    voiceNotes?: string;
  };
}

interface RegenerateSceneRequestBody extends StoryboardRequestBody {
  targetOrder: number;
  currentTitle?: string;
  currentExcerpt?: string;
  continuityContext?: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await sleep(700 * Math.pow(2, attempt));
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const statusOverride = (err as { statusCode?: number })?.statusCode;
  const raw = err instanceof Error ? err.message : String(err);
  if (typeof statusOverride === 'number') {
    return { status: statusOverride, message: raw };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Chave da API Gemini inválida ou não autorizada. Verifique a configuração em Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Limite gratuito da API Gemini atingido temporariamente. Aguarde alguns segundos e tente novamente.',
    };
  }
  return {
    status: 500,
    message: raw || 'Erro ao comunicar com o provedor de IA. Tente novamente.',
  };
}

function validateBaseBody(body: Partial<StoryboardRequestBody>): body is StoryboardRequestBody {
  if (!body || typeof body.projectTitle !== 'string' || !body.script) return false;
  const fullScript = `${body.script.hook ?? ''} ${body.script.body ?? ''} ${body.script.cta ?? ''}`.trim();
  return fullScript.length >= 10;
}

async function startServer() {
  const app = express();

  // Upload binário direto para vídeos MP4/WebM, imagens PNG/JPG e áudios WAV/MP3 (até 100 MB)
  app.post(
    '/api/media/:projectId/upload',
    express.raw({ type: '*/*', limit: '100mb' }),
    async (req, res) => {
      try {
        const projectId = sanitizeIdSegment(req.params.projectId);
        const fileNameHeader = String(req.headers['x-file-name'] || 'arquivo.bin');
        const mimeHeader = String(req.headers['x-mime-type'] || req.headers['content-type'] || '');
        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

        if (buffer.byteLength === 0) {
          res.status(400).json({ error: 'Arquivo vazio ou inválido no upload.' });
          return;
        }
        if (!isSupportedMimeType(mimeHeader)) {
          res.status(400).json({
            error:
              'Formato de arquivo não suportado. Envie PNG, JPG, WEBP, MP4, WEBM, MOV, WAV, MP3 ou SRT.',
          });
          return;
        }

        const saved = saveProjectMediaBuffer({
          projectId,
          fileName: decodeURIComponent(fileNameHeader),
          buffer,
          mimeType: mimeHeader,
        });

        let durationSec: number | undefined;
        if (saved.mimeType.startsWith('audio/') || saved.mimeType.startsWith('video/')) {
          const probed = await probeMediaDuration(saved.filePath);
          if (probed !== null) {
            durationSec = Number(probed.toFixed(2));
          }
        }

        res.json({
          fileName: saved.fileName,
          url: saved.url,
          mimeType: saved.mimeType,
          sizeBytes: saved.sizeBytes,
          durationSec,
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Erro ao salvar arquivo de mídia.',
        });
      }
    }
  );

  app.use(express.json({ limit: '15mb' }));

  // Status transparente de conectores reais (gratuitos, locais e pagos)
  app.get('/api/integrations/status', (_req, res) => {
    res.json({ connectors: getIntegrationsStatus() });
  });

  // Streaming e download real de arquivos persistidos por projeto
  app.get('/api/media/:projectId/:filename', (req, res) => {
    try {
      const projectId = sanitizeIdSegment(req.params.projectId);
      const filePath = resolveProjectFile(projectId, req.params.filename);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Arquivo não encontrado no projeto.' });
        return;
      }

      const mime = getMimeForFileName(filePath);
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (req.query.download === '1') {
        res.download(filePath, path.basename(filePath));
        return;
      }
      res.sendFile(filePath);
    } catch {
      res.status(400).json({ error: 'Parâmetros de mídia inválidos.' });
    }
  });

  app.delete('/api/media/:projectId/:filename', (req, res) => {
    try {
      const projectId = sanitizeIdSegment(req.params.projectId);
      const deleted = deleteProjectMediaFile(projectId, req.params.filename);
      res.json({ deleted });
    } catch {
      res.status(400).json({ error: 'Parâmetros inválidos para remoção.' });
    }
  });

  // Storyboard completo gratuito via Gemini 4 Hydrogen
  app.post('/api/storyboard/generate', async (req, res) => {
    const body = req.body as Partial<StoryboardRequestBody>;
    if (!validateBaseBody(body)) {
      res.status(400).json({
        error: 'O roteiro do projeto está vazio ou muito curto. Preencha o roteiro antes de gerar o storyboard.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chave GEMINI_API_KEY não configurada no ambiente. Configure em Settings > Secrets.',
      });
      return;
    }

    const aspectRatio = body.aspectRatio === '9:16' ? '9:16' : '16:9';
    const scriptText = [
      `GANCHO: ${body.script.hook || ''}`,
      `DESENVOLVIMENTO: ${body.script.body || ''}`,
      `CTA: ${body.script.cta || ''}`,
      body.script.voiceNotes ? `NOTAS DE LOCUÇÃO: ${body.script.voiceNotes}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const promptText = [
      `Analise o roteiro completo abaixo e divida-o em uma sequência narrativa organizada de 4 a 8 cenas visuais para produção audiovisual.`,
      `Projeto: ${body.projectTitle}`,
      `Tema: ${body.theme}`,
      `Estilo visual: ${body.visualStyle}`,
      `Formato: ${body.format} | Duração alvo: ${body.duration} | Idioma: ${body.language}`,
      `Proporção obrigatória de todas as cenas: ${aspectRatio}`,
      ``,
      `ROTEIRO COMPLETO:`,
      scriptText,
      ``,
      `REGRAS OBRIGATÓRIAS:`,
      `1. Primeiro defina um guia curto de continuidade visual (personagens, roupas, paleta e ambientes recorrentes) e mantenha exatamente os mesmos traços, vestimentas e cenários em todas as cenas em que aparecerem.`,
      `2. Respeite rigorosamente a ordem cronológica do roteiro (do gancho até o CTA).`,
      `3. Cada cena deve trazer: número sequencial, título objetivo em português, trecho exato/correspondente do roteiro, descrição visual detalhada em português, prompt profissional pronto para gerador de imagem/vídeo (detalhando sujeito, vestimenta consistente, ambiente, iluminação, movimento, lente, estilo "${body.visualStyle}" e proporção "--ar ${aspectRatio}"), enquadramento com movimento de câmera em português, e duração sugerida em segundos (entre 4 e 12).`,
    ].join('\n');

    try {
      const result = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: promptText,
          config: {
            systemInstruction:
              'Você é um diretor de fotografia e supervisor de storyboard para YouTube e TikTok. Responda exclusivamente em JSON válido conforme o esquema solicitado, mantendo consistência visual rigorosa de personagens, figurinos e locações entre todas as cenas.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                continuityGuide: {
                  type: Type.STRING,
                  description:
                    'Resumo de continuidade visual descrevendo personagens, roupas, paleta de cores e ambientes consistentes do projeto.',
                },
                scenes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      order: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      scriptExcerpt: { type: Type.STRING },
                      visualDescription: { type: Type.STRING },
                      prompt: { type: Type.STRING },
                      framing: { type: Type.STRING },
                      durationSec: { type: Type.INTEGER },
                    },
                    required: [
                      'order',
                      'title',
                      'scriptExcerpt',
                      'visualDescription',
                      'prompt',
                      'framing',
                      'durationSec',
                    ],
                  },
                },
              },
              required: ['continuityGuide', 'scenes'],
            },
          },
        })
      );

      const parsed = JSON.parse((result.text ?? '{}').trim()) as {
        continuityGuide?: string;
        scenes?: Array<{
          order: number;
          title: string;
          scriptExcerpt: string;
          visualDescription: string;
          prompt: string;
          framing: string;
          durationSec: number;
        }>;
      };

      const scenes = Array.isArray(parsed.scenes)
        ? parsed.scenes.map((s, idx) => ({
            order: idx + 1,
            title: String(s.title || `Cena ${idx + 1}`).trim(),
            scriptExcerpt: String(s.scriptExcerpt || '').trim(),
            visualDescription: String(s.visualDescription || '').trim(),
            prompt: String(s.prompt || '').trim(),
            framing: String(s.framing || 'Plano Médio (35mm) · Câmera estática').trim(),
            durationSec: Math.min(30, Math.max(3, Number(s.durationSec) || 6)),
            aspectRatio,
          }))
        : [];

      if (scenes.length === 0) {
        res.status(502).json({
          error: 'O modelo não retornou cenas estruturadas. Tente gerar novamente.',
        });
        return;
      }

      res.json({
        continuityGuide: String(parsed.continuityGuide || '').trim(),
        scenes,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Regeneração de uma cena individual
  app.post('/api/storyboard/regenerate-scene', async (req, res) => {
    const rawBody = req.body as Partial<RegenerateSceneRequestBody>;
    if (!validateBaseBody(rawBody)) {
      res.status(400).json({
        error: 'Dados insuficientes para regenerar a cena selecionada.',
      });
      return;
    }

    const body = req.body as RegenerateSceneRequestBody;
    if (typeof body.targetOrder !== 'number') {
      res.status(400).json({
        error: 'Número da cena inválido para regeneração.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Chave GEMINI_API_KEY não configurada no ambiente. Configure em Settings > Secrets.',
      });
      return;
    }

    const aspectRatio = body.aspectRatio === '9:16' ? '9:16' : '16:9';
    const promptText = [
      `Regenere apenas a CENA ${body.targetOrder} do storyboard mantendo total consistência visual com o restante do projeto.`,
      `Projeto: ${body.projectTitle} | Estilo visual: ${body.visualStyle} | Proporção: ${aspectRatio}`,
      body.continuityContext ? `GUIA DE CONTINUIDADE VISUAL:\n${body.continuityContext}` : '',
      body.currentTitle ? `Título anterior da cena: ${body.currentTitle}` : '',
      body.currentExcerpt ? `Trecho do roteiro desta cena: ${body.currentExcerpt}` : '',
      `ROTEIRO COMPLETO DO PROJETO:\n${body.script.hook}\n${body.script.body}\n${body.script.cta}`,
      `Crie uma nova variação criativa, mais nítida e cinematográfica para a cena ${body.targetOrder}, preservando os mesmos personagens, roupas e ambiente do guia de continuidade, e incluindo "--ar ${aspectRatio}" no prompt.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const result = await generateWithRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: promptText,
          config: {
            systemInstruction:
              'Você é um diretor de fotografia. Regenere exclusivamente uma única cena em JSON válido mantendo continuidade visual de personagens, vestimentas e cenário.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                scriptExcerpt: { type: Type.STRING },
                visualDescription: { type: Type.STRING },
                prompt: { type: Type.STRING },
                framing: { type: Type.STRING },
                durationSec: { type: Type.INTEGER },
              },
              required: [
                'title',
                'scriptExcerpt',
                'visualDescription',
                'prompt',
                'framing',
                'durationSec',
              ],
            },
          },
        })
      );

      const s = JSON.parse((result.text ?? '{}').trim()) as {
        title?: string;
        scriptExcerpt?: string;
        visualDescription?: string;
        prompt?: string;
        framing?: string;
        durationSec?: number;
      };

      res.json({
        scene: {
          order: body.targetOrder,
          title: String(s.title || body.currentTitle || `Cena ${body.targetOrder}`).trim(),
          scriptExcerpt: String(s.scriptExcerpt || body.currentExcerpt || '').trim(),
          visualDescription: String(s.visualDescription || '').trim(),
          prompt: String(s.prompt || '').trim(),
          framing: String(s.framing || 'Plano Médio (35mm) · Câmera estática').trim(),
          durationSec: Math.min(30, Math.max(3, Number(s.durationSec) || 6)),
          aspectRatio,
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Narração gratuita em WAV real via Gemini TTS (gemini-3.8-flash-lite-tts)
  app.post('/api/audio/tts', async (req, res) => {
    try {
      const { projectId, text, voiceName, language, style, speed } = req.body as {
        projectId?: string;
        text?: string;
        voiceName?: string;
        language?: string;
        style?: string;
        speed?: number;
      };
      if (!projectId || !text || text.trim().length < 3) {
        res.status(400).json({
          error: 'Selecione um projeto e informe o texto do roteiro para gerar a narração.',
        });
        return;
      }

      const generated = await generateFreeTtsWav({
        text,
        voiceName: voiceName || 'Kore',
        language: language || 'Português (BR)',
        style: style || 'Natural e claro',
        speed: Number(speed) || 1.0,
      });

      if (!isValidWavBuffer(generated.buffer) || generated.durationSec <= 0) {
        res.status(500).json({
          error: 'O áudio retornado pelo serviço TTS não possui assinatura RIFF/WAVE ou duração válida.',
        });
        return;
      }

      const saved = saveProjectMediaBuffer({
        projectId,
        fileName: `narracao_${generated.voiceName.toLowerCase()}.wav`,
        buffer: generated.buffer,
        mimeType: 'audio/wav',
      });

      if (!fs.existsSync(saved.filePath) || saved.sizeBytes <= 44) {
        res.status(500).json({
          error: 'O arquivo WAV não pôde ser gravado ou está vazio após o processamento.',
        });
        return;
      }

      const includeBase64 = generated.buffer.byteLength <= 32 * 1024 * 1024;

      res.json({
        fileName: saved.fileName,
        url: saved.url,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        durationSec: generated.durationSec,
        voiceName: generated.voiceName,
        voiceGender: generated.voiceGender,
        language: generated.language,
        style: generated.style,
        speed: generated.speed,
        chunksCount: generated.chunksCount,
        validated: generated.validated,
        audioBase64: includeBase64 ? generated.buffer.toString('base64') : undefined,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Geração gratuita de legendas .SRT via Gemini 4 Hydrogen
  app.post('/api/subtitles/generate', async (req, res) => {
    try {
      const { projectId, scriptText, totalDurationSec, language } = req.body as {
        projectId?: string;
        scriptText?: string;
        totalDurationSec?: number;
        language?: string;
      };
      if (!projectId || !scriptText || scriptText.trim().length < 10) {
        res.status(400).json({ error: 'Roteiro insuficiente para gerar legendas SRT.' });
        return;
      }

      const srtContent = await generateWithRetry(() =>
        generateFreeSubtitlesSrt({
          scriptText,
          totalDurationSec: totalDurationSec || 45,
          language: language || 'Português (BR)',
        })
      );

      const saved = saveProjectMediaBuffer({
        projectId,
        fileName: 'legendas_projeto.srt',
        buffer: Buffer.from(srtContent, 'utf8'),
        mimeType: 'application/x-subrip',
      });

      res.json({
        fileName: saved.fileName,
        url: saved.url,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        srtContent,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Salvar alterações manuais no arquivo .SRT
  app.post('/api/subtitles/save', (req, res) => {
    try {
      const { projectId, srtContent } = req.body as {
        projectId?: string;
        srtContent?: string;
      };
      if (!projectId || typeof srtContent !== 'string' || !srtContent.trim()) {
        res.status(400).json({ error: 'Conteúdo de legendas inválido.' });
        return;
      }

      const saved = saveProjectMediaBuffer({
        projectId,
        fileName: 'legendas_projeto.srt',
        buffer: Buffer.from(srtContent.trim(), 'utf8'),
        mimeType: 'application/x-subrip',
      });

      res.json({
        fileName: saved.fileName,
        url: saved.url,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
        srtContent: srtContent.trim(),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Erro ao salvar arquivo SRT.',
      });
    }
  });

  // Exportar roteiro real em .TXT na pasta do projeto
  app.post('/api/script/save-txt', (req, res) => {
    try {
      const { projectId, title, content } = req.body as {
        projectId?: string;
        title?: string;
        content?: string;
      };
      if (!projectId || !content?.trim()) {
        res.status(400).json({ error: 'Roteiro vazio para exportação.' });
        return;
      }

      const saved = saveProjectMediaBuffer({
        projectId,
        fileName: `${(title || 'roteiro').slice(0, 40)}.txt`,
        buffer: Buffer.from(content, 'utf8'),
        mimeType: 'text/plain',
      });

      res.json({
        fileName: saved.fileName,
        url: saved.url,
        mimeType: saved.mimeType,
        sizeBytes: saved.sizeBytes,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Erro ao salvar roteiro TXT.',
      });
    }
  });

  // Animação gratuita de imagem de cena em clipe MP4 real com zoom/pan via FFmpeg
  app.post('/api/video/animate-image', async (req, res) => {
    try {
      const {
        projectId,
        sceneOrder,
        imageFileNameOrUrl,
        durationSec,
        aspectRatio,
        resolution,
        cameraMotion,
      } = req.body as {
        projectId?: string;
        sceneOrder?: number;
        imageFileNameOrUrl?: string;
        durationSec?: number;
        aspectRatio?: '16:9' | '9:16';
        resolution?: '720p' | '1080p';
        cameraMotion?: CameraMotionType;
      };

      if (!projectId || !imageFileNameOrUrl) {
        res.status(400).json({
          error: 'Informe o projeto e a imagem da cena para gerar o clipe animado.',
        });
        return;
      }

      const imagePath = getMediaFilePathIfExists(imageFileNameOrUrl, projectId);
      if (!imagePath) {
        res.status(404).json({
          error:
            'Imagem da cena não encontrada no armazenamento do projeto. Envie ou gere a imagem da cena antes de animar.',
        });
        return;
      }

      const animated = await animateImageToMp4({
        projectId,
        sceneOrder: Number(sceneOrder) || 1,
        imagePath,
        durationSec: Number(durationSec) || 6,
        aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
        resolution: resolution === '1080p' ? '1080p' : '720p',
        cameraMotion: cameraMotion || 'zoom-in',
      });

      res.json(animated);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Falha ao animar imagem em MP4 com FFmpeg.',
      });
    }
  });

  // Montagem e exportação real de vídeo final MP4 via FFmpeg
  app.post('/api/editor/export-mp4', async (req, res) => {
    try {
      const {
        projectId,
        aspectRatio,
        resolution,
        clips,
        narrationFileName,
        musicFileName,
        musicVolume,
        srtContent,
        burnSubtitles,
        zoomMotion,
        transitionType,
        transitionDurationSec,
      } = req.body as {
        projectId?: string;
        aspectRatio?: '16:9' | '9:16';
        resolution?: '720p' | '1080p';
        clips?: Array<{
          type: 'video' | 'image';
          fileNameOrUrl: string;
          durationSec: number;
          title?: string;
          cameraMotion?: CameraMotionType;
        }>;
        narrationFileName?: string;
        musicFileName?: string;
        musicVolume?: number;
        srtContent?: string;
        burnSubtitles?: boolean;
        zoomMotion?: boolean;
        transitionType?: TransitionType;
        transitionDurationSec?: number;
      };

      if (!projectId) {
        res.status(400).json({ error: 'Projeto não informado para renderização MP4.' });
        return;
      }

      const resolvedClips: TimelineClipInput[] = [];
      for (const item of clips || []) {
        const filePath = getMediaFilePathIfExists(item.fileNameOrUrl, projectId);
        if (filePath) {
          resolvedClips.push({
            type: item.type,
            filePath,
            durationSec: item.durationSec,
            title: item.title,
            cameraMotion: item.cameraMotion,
          });
        }
      }

      if (resolvedClips.length === 0) {
        res.status(400).json({
          error:
            'Nenhum clipe de vídeo real ou imagem foi encontrado nas cenas deste projeto. Gere ou envie imagens/vídeos nas cenas antes de exportar o MP4 final.',
        });
        return;
      }

      const narrationPath = getMediaFilePathIfExists(narrationFileName, projectId);
      const musicPath = getMediaFilePathIfExists(musicFileName, projectId);

      const rendered = await renderFinalMp4({
        projectId,
        aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
        resolution: resolution === '1080p' ? '1080p' : '720p',
        clips: resolvedClips,
        narrationPath,
        musicPath,
        musicVolume,
        srtContent,
        burnSubtitles: Boolean(burnSubtitles),
        zoomMotion: Boolean(zoomMotion),
        transitionType: transitionType || 'cut',
        transitionDurationSec: Number(transitionDurationSec) || 0.5,
      });

      res.json(rendered);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Falha na exportação MP4 pelo FFmpeg.',
      });
    }
  });

  // Conectores pagos explícitos (nunca simulam resultado; mostram exatamente o que falta ou cobram confirmação)
  app.post('/api/connectors/thumbnail-ai', async (req, res) => {
    try {
      const { projectId, prompt, aspectRatio, confirmPaidCost } = req.body as {
        projectId?: string;
        prompt?: string;
        aspectRatio?: '16:9' | '9:16';
        confirmPaidCost?: boolean;
      };
      if (!projectId || !prompt?.trim()) {
        res.status(400).json({ error: 'Informe o projeto e o prompt da capa.' });
        return;
      }
      const generated = await generatePaidThumbnailImage({
        prompt,
        aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
        confirmPaidCost: Boolean(confirmPaidCost),
      });
      const saved = saveProjectMediaBuffer({
        projectId,
        fileName: 'thumbnail_ai_bg.png',
        buffer: generated.buffer,
        mimeType: generated.mimeType,
      });
      res.json(saved);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/connectors/video-ai', async (req, res) => {
    try {
      const { projectId, sceneOrder, provider, prompt, aspectRatio, durationSec, confirmPaidCost } =
        req.body as {
          projectId?: string;
          sceneOrder?: number;
          provider?: 'gemini-omni' | 'runway' | 'kling' | 'luma';
          prompt?: string;
          aspectRatio?: '16:9' | '9:16';
          durationSec?: number;
          confirmPaidCost?: boolean;
        };
      if (!projectId || !prompt?.trim()) {
        res.status(400).json({ error: 'Informe o projeto e o prompt da cena.' });
        return;
      }

      const generated = await generatePaidSceneVideo({
        provider: provider || 'gemini-omni',
        prompt,
        aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
        durationSec: durationSec || 5,
        confirmPaidCost: Boolean(confirmPaidCost),
      });

      const saved = saveProjectMediaBuffer({
        projectId,
        fileName: `cena_${String(sceneOrder || 1).padStart(2, '0')}.mp4`,
        buffer: generated.buffer,
        mimeType: generated.mimeType,
      });
      res.json(saved);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/connectors/music-ai', (_req, res) => {
    if (!isPaidGeminiEnabled()) {
      res.status(402).json({
        error:
          'Geração de trilha sonora por IA (Google Lyria, ~R$ 0,35/faixa) desativada porque a chave paga não foi autorizada (ENABLE_PAID_GEMINI=true ausente). Faça upload de uma faixa MP3/WAV própria gratuitamente.',
      });
      return;
    }
    res.status(501).json({
      error: 'Conector Lyria pronto para uso mediante habilitação da fila assíncrona de áudio.',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build não encontrado.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VISION LAB AI servidor ativo em http://0.0.0.0:${PORT}`);
  });
}

startServer();
