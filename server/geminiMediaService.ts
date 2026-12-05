import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { isFfmpegAvailable, stitchAndProcessWavChunks } from './ffmpegService.ts';

export interface ProviderConnectorStatus {
  id: string;
  name: string;
  category: 'Roteiro & Legendas' | 'Narração (Voz)' | 'Thumbnails & Imagens' | 'Geração de Vídeo' | 'Música & SFX' | 'Renderização MP4';
  tier: 'free' | 'paid' | 'local';
  configured: boolean;
  statusLabel: string;
  missingReason?: string;
  estimatedCostLabel: string;
  estimatedCostUnitBRL: number;
  modelOrEngine: string;
}

const RAW_GEMINI_KEY = process.env.GEMINI_API_KEY?.trim();
const HAS_VALID_GEMINI_KEY = Boolean(RAW_GEMINI_KEY && RAW_GEMINI_KEY !== 'MY_GEMINI_API_KEY');

const defaultAi = HAS_VALID_GEMINI_KEY
  ? new GoogleGenAI({
      apiKey: RAW_GEMINI_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// speechMetadata e speechConfig exigem apiVersion "v1beta" no SDK @google/genai >= 3.0.0
const ttsAi = HAS_VALID_GEMINI_KEY
  ? new GoogleGenAI({
      apiKey: RAW_GEMINI_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

export function getGeminiClient(apiVersion?: string): GoogleGenAI | null {
  if (apiVersion === 'v1beta' && ttsAi) return ttsAi;
  if (!apiVersion && defaultAi) return defaultAi;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isPaidGeminiEnabled(): boolean {
  return process.env.ENABLE_PAID_GEMINI?.trim().toLowerCase() === 'true' && getGeminiClient() !== null;
}

export function getIntegrationsStatus(): ProviderConnectorStatus[] {
  const hasGeminiKey = getGeminiClient() !== null;
  const paidGemini = isPaidGeminiEnabled();
  const hasFfmpeg = isFfmpegAvailable();
  const hasRunway = Boolean(process.env.RUNWAY_API_KEY?.trim());
  const hasKling = Boolean(process.env.KLING_API_KEY?.trim());
  const hasLuma = Boolean(process.env.LUMA_API_KEY?.trim());
  const hasElevenLabs = Boolean(process.env.ELEVENLABS_API_KEY?.trim());

  return [
    {
      id: 'gemini-hydrogen',
      name: 'Gemini Storyboard & Legendas SRT',
      category: 'Roteiro & Legendas',
      tier: 'free',
      configured: hasGeminiKey,
      statusLabel: hasGeminiKey ? 'Ativo (Nível gratuito)' : 'Chave ausente',
      missingReason: hasGeminiKey
        ? undefined
        : 'Configure GEMINI_API_KEY nos Secrets do ambiente.',
      estimatedCostLabel: 'Gratuito (cota free tier)',
      estimatedCostUnitBRL: 0,
      modelOrEngine: 'gemini-4-hydrogen',
    },
    {
      id: 'gemini-tts',
      name: 'Gemini TTS (Narração em WAV)',
      category: 'Narração (Voz)',
      tier: 'free',
      configured: hasGeminiKey,
      statusLabel: hasGeminiKey ? 'Ativo (Nível gratuito)' : 'Chave ausente',
      missingReason: hasGeminiKey
        ? undefined
        : 'Configure GEMINI_API_KEY nos Secrets do ambiente.',
      estimatedCostLabel: 'Gratuito (cota free tier)',
      estimatedCostUnitBRL: 0,
      modelOrEngine: 'gemini-3.8-flash-lite-tts',
    },
    {
      id: 'local-thumbnail-canvas',
      name: 'Compositor de Thumbnails HD/Vertical',
      category: 'Thumbnails & Imagens',
      tier: 'local',
      configured: true,
      statusLabel: 'Ativo (Processamento local PNG)',
      estimatedCostLabel: 'R$ 0,00 (Renderização local PNG)',
      estimatedCostUnitBRL: 0,
      modelOrEngine: 'Canvas 2D + Upload de Fundo Real',
    },
    {
      id: 'local-ffmpeg-animator',
      name: 'Animador de Cenas FFmpeg (Imagem → Vídeo MP4)',
      category: 'Geração de Vídeo',
      tier: 'local',
      configured: hasFfmpeg,
      statusLabel: hasFfmpeg ? 'Ativo no servidor (Modo Gratuito)' : 'Binário ausente',
      missingReason: hasFfmpeg ? undefined : 'FFmpeg não instalado no servidor.',
      estimatedCostLabel: 'R$ 0,00 (Zoom, Pan e Transições locais)',
      estimatedCostUnitBRL: 0,
      modelOrEngine: 'FFmpeg zoompan + xfade + libx264',
    },
    {
      id: 'local-ffmpeg',
      name: 'Motor de Exportação MP4 (FFmpeg)',
      category: 'Renderização MP4',
      tier: 'local',
      configured: hasFfmpeg,
      statusLabel: hasFfmpeg ? 'Ativo no servidor' : 'Binário ausente',
      missingReason: hasFfmpeg ? undefined : 'FFmpeg não instalado no servidor.',
      estimatedCostLabel: 'R$ 0,00 (Servidor local)',
      estimatedCostUnitBRL: 0,
      modelOrEngine: 'FFmpeg libx264 + AAC',
    },
    {
      id: 'gemini-paid-image',
      name: 'Gemini Image (Fundos e Capas por IA)',
      category: 'Thumbnails & Imagens',
      tier: 'paid',
      configured: paidGemini,
      statusLabel: paidGemini ? 'Ativo (Pago autorizado)' : 'Não autorizado / Chave paga ausente',
      missingReason: paidGemini
        ? undefined
        : 'Requer chave com faturamento habilitado e ENABLE_PAID_GEMINI=true.',
      estimatedCostLabel: '~R$ 0,22 por imagem',
      estimatedCostUnitBRL: 0.22,
      modelOrEngine: 'gemini-3.1-flash-lite-image',
    },
    {
      id: 'gemini-omni-video',
      name: 'Gemini Omni Video (Geração de Clipes)',
      category: 'Geração de Vídeo',
      tier: 'paid',
      configured: paidGemini,
      statusLabel: paidGemini ? 'Ativo (Pago autorizado)' : 'Não autorizado / Chave paga ausente',
      missingReason: paidGemini
        ? undefined
        : 'Requer chave com faturamento habilitado e ENABLE_PAID_GEMINI=true.',
      estimatedCostLabel: '~R$ 2,40 por clipe de cena',
      estimatedCostUnitBRL: 2.4,
      modelOrEngine: 'gemini-omni-1.2-flash',
    },
    {
      id: 'gemini-lyria-music',
      name: 'Google Lyria (Trilha Sonora por IA)',
      category: 'Música & SFX',
      tier: 'paid',
      configured: paidGemini,
      statusLabel: paidGemini ? 'Ativo (Pago autorizado)' : 'Não autorizado / Chave paga ausente',
      missingReason: paidGemini
        ? undefined
        : 'Requer chave com faturamento habilitado e ENABLE_PAID_GEMINI=true.',
      estimatedCostLabel: '~R$ 0,35 por trilha de 30s',
      estimatedCostUnitBRL: 0.35,
      modelOrEngine: 'lyria-3-clip-preview',
    },
    {
      id: 'runway-video',
      name: 'Runway Gen-3 / Gen-4 API',
      category: 'Geração de Vídeo',
      tier: 'paid',
      configured: hasRunway,
      statusLabel: hasRunway ? 'Chave configurada' : 'API não configurada',
      missingReason: hasRunway ? undefined : 'Falta variável RUNWAY_API_KEY no ambiente do servidor.',
      estimatedCostLabel: '~R$ 2,80 por clipe (5s)',
      estimatedCostUnitBRL: 2.8,
      modelOrEngine: 'Runway API',
    },
    {
      id: 'kling-video',
      name: 'Kling AI Video API',
      category: 'Geração de Vídeo',
      tier: 'paid',
      configured: hasKling,
      statusLabel: hasKling ? 'Chave configurada' : 'API não configurada',
      missingReason: hasKling ? undefined : 'Falta variável KLING_API_KEY no ambiente do servidor.',
      estimatedCostLabel: '~R$ 1,95 por clipe (5s)',
      estimatedCostUnitBRL: 1.95,
      modelOrEngine: 'Kling API',
    },
    {
      id: 'luma-video',
      name: 'Luma Dream Machine API',
      category: 'Geração de Vídeo',
      tier: 'paid',
      configured: hasLuma,
      statusLabel: hasLuma ? 'Chave configurada' : 'API não configurada',
      missingReason: hasLuma ? undefined : 'Falta variável LUMA_API_KEY no ambiente do servidor.',
      estimatedCostLabel: '~R$ 2,10 por clipe (5s)',
      estimatedCostUnitBRL: 2.1,
      modelOrEngine: 'Luma Ray API',
    },
    {
      id: 'elevenlabs-tts',
      name: 'ElevenLabs Voice Studio API',
      category: 'Narração (Voz)',
      tier: 'paid',
      configured: hasElevenLabs,
      statusLabel: hasElevenLabs ? 'Chave configurada' : 'API não configurada',
      missingReason: hasElevenLabs
        ? undefined
        : 'Falta variável ELEVENLABS_API_KEY (use o Gemini TTS gratuito como alternativa principal).',
      estimatedCostLabel: '~R$ 0,45 por minuto de voz',
      estimatedCostUnitBRL: 0.45,
      modelOrEngine: 'ElevenLabs Multilingual v2',
    },
  ];
}

const VOICE_GENDER_MAP: Record<string, 'Feminina' | 'Masculina'> = {
  Kore: 'Feminina',
  Zephyr: 'Feminina',
  Charon: 'Masculina',
  Fenrir: 'Masculina',
  Puck: 'Masculina',
};

const STYLE_INSTRUCTIONS: Record<string, string> = {
  'Natural e claro': 'Natural, warm, clear conversational delivery with smooth phrasing',
  'Documentário editorial': 'Authoritative, poised documentary narrator with crisp articulation',
  'Dinâmico (YouTube/TikTok)': 'Engaging, energetic YouTube and short-form video presenter pace',
  'Storytelling envolvente': 'Expressive storytelling cadence with natural emotional emphasis',
  'Didático e pausado': 'Calm, instructional, well-paced educational narrator',
};

export function splitTextForTts(text: string, maxChars = 750): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const sentences: string[] = [];

  for (const para of paragraphs) {
    const parts = para.split(/(?<=[.!?…;])\s+/).map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (part.length <= maxChars) {
        sentences.push(part);
      } else {
        // Divide sentenças muito longas em vírgulas ou palavras sem cortar no meio da palavra
        const words = part.split(/\s+/);
        let current = '';
        for (const word of words) {
          const candidate = current ? `${current} ${word}` : word;
          if (candidate.length <= maxChars) {
            current = candidate;
          } else {
            if (current) sentences.push(current);
            current = word;
          }
        }
        if (current) sentences.push(current);
      }
    }
  }

  const chunks: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    const candidate = buffer ? `${buffer} ${sentence}` : sentence;
    if (candidate.length <= maxChars) {
      buffer = candidate;
    } else {
      if (buffer) chunks.push(buffer);
      buffer = sentence;
    }
  }
  if (buffer) chunks.push(buffer);

  return chunks;
}

export interface GeneratedTtsResult {
  buffer: Buffer;
  durationSec: number;
  chunksCount: number;
  voiceName: string;
  voiceGender: 'Feminina' | 'Masculina';
  language: string;
  style: string;
  speed: number;
  validated: boolean;
}

export async function generateFreeTtsWav(params: {
  text: string;
  voiceName?: string;
  language?: string;
  style?: string;
  speed?: number;
}): Promise<GeneratedTtsResult> {
  const ttsClient = getGeminiClient('v1beta');
  if (!ttsClient) {
    throw Object.assign(
      new Error(
        'Chave GEMINI_API_KEY não configurada no servidor. Configure a integração gratuita em Settings > Secrets para gerar narração real.'
      ),
      { statusCode: 503 }
    );
  }

  const cleanText = params.text
    .replace(/\*\*|__|`/g, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .trim()
    .slice(0, 16000);
  if (cleanText.length < 3) {
    throw Object.assign(
      new Error('Texto insuficiente para gerar narração.'),
      { statusCode: 400 }
    );
  }

  const voiceName = params.voiceName && VOICE_GENDER_MAP[params.voiceName] ? params.voiceName : 'Kore';
  const voiceGender = VOICE_GENDER_MAP[voiceName];
  const language = params.language || 'Português (BR)';
  const style = params.style || 'Natural e claro';
  const speed = Math.max(0.75, Math.min(1.5, Number(params.speed) || 1.0));

  const langCue = language.toLowerCase().includes('ingl')
    ? 'Fluent American English accent'
    : language.toLowerCase().includes('esp')
    ? 'Natural Latin American Spanish accent'
    : 'Authentic Brazilian Portuguese (pt-BR) accent and natural intonation';

  const styleCue = STYLE_INSTRUCTIONS[style] || STYLE_INSTRUCTIONS['Natural e claro'];
  const speechStylePrompt = `${langCue}. ${styleCue}.`;

  const textChunks = splitTextForTts(cleanText, 750);
  const wavChunks: Buffer[] = [];

  for (let i = 0; i < textChunks.length; i++) {
    const chunkText = textChunks[i];
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 120));
    }

    let response: Awaited<ReturnType<typeof ttsClient.models.generateContent>> | null = null;
    for (let attempt = 0; attempt <= 2; attempt++) {
      try {
        response = await ttsClient.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: chunkText,
                  speechMetadata: {
                    style: speechStylePrompt,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName,
                },
              },
            },
          },
        });
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE');
        if (!isTransient || attempt === 2) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 700 * Math.pow(2, attempt)));
      }
    }

    const candidate = response?.candidates?.[0];
    const audioPart = candidate?.content?.parts?.find((p) =>
      p.inlineData?.mimeType?.startsWith('audio/')
    );

    if (!audioPart?.inlineData?.data) {
      const reason = candidate?.finishReason || response?.promptFeedback?.blockReason || 'sem dados';
      throw new Error(
        `O serviço Gemini TTS não retornou dados de áudio válidos no bloco ${i + 1} (${reason}).`
      );
    }

    wavChunks.push(Buffer.from(audioPart.inlineData.data, 'base64'));
  }

  const stitched = await stitchAndProcessWavChunks(wavChunks, speed);

  return {
    buffer: stitched.buffer,
    durationSec: stitched.durationSec,
    chunksCount: textChunks.length,
    voiceName,
    voiceGender,
    language,
    style,
    speed,
    validated: true,
  };
}

function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )},${String(ms).padStart(3, '0')}`;
}

export async function generateFreeSubtitlesSrt(params: {
  scriptText: string;
  totalDurationSec: number;
  language: string;
}): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('Chave GEMINI_API_KEY não configurada no servidor.');
  }

  const duration = Math.max(10, Math.min(1800, Number(params.totalDurationSec) || 60));

  const result = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      `Divida o texto de narração abaixo em legendas curtas e legíveis (máximo 2 linhas e até 42 caracteres por linha) distribuídas ao longo de exatamente ${duration} segundos em ${params.language}.`,
      `ROTEIRO:\n${params.scriptText}`,
    ].join('\n\n'),
    config: {
      systemInstruction:
        'Você é um legendador profissional para YouTube e TikTok. Retorne exclusivamente JSON válido com tempos crescentes em segundos sem sobreposição.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          cues: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                startSec: { type: Type.NUMBER },
                endSec: { type: Type.NUMBER },
                text: { type: Type.STRING },
              },
              required: ['startSec', 'endSec', 'text'],
            },
          },
        },
        required: ['cues'],
      },
    },
  });

  const parsed = JSON.parse((result.text ?? '{}').trim()) as {
    cues?: Array<{ startSec: number; endSec: number; text: string }>;
  };

  const cues = Array.isArray(parsed.cues) ? parsed.cues : [];
  if (cues.length === 0) {
    throw new Error('O modelo não retornou blocos de legenda válidos.');
  }

  return cues
    .map((cue, idx) => {
      const start = Math.max(0, Number(cue.startSec) || idx * 3);
      const end = Math.max(start + 1.2, Number(cue.endSec) || start + 3);
      return `${idx + 1}\n${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}\n${String(
        cue.text || ''
      ).trim()}`;
    })
    .join('\n\n');
}

export async function generatePaidThumbnailImage(params: {
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  confirmPaidCost: boolean;
}): Promise<{ buffer: Buffer; mimeType: string }> {
  if (!isPaidGeminiEnabled()) {
    throw Object.assign(
      new Error(
        'Geração paga de imagem por IA não está habilitada. Configure ENABLE_PAID_GEMINI=true com uma chave GEMINI_API_KEY faturada ou use a renderização local gratuita + upload de imagem.'
      ),
      { statusCode: 402 }
    );
  }
  if (!params.confirmPaidCost) {
    throw Object.assign(
      new Error('Confirmação de custo (~R$ 0,22 por imagem) obrigatória antes da geração paga.'),
      { statusCode: 400 }
    );
  }

  const ai = getGeminiClient()!;
  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite-image',
    contents: params.prompt,
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: params.aspectRatio,
        imageSize: '1K',
      },
    },
  });

  const imagePart = response.candidates?.[0]?.content?.parts?.find((p) =>
    p.inlineData?.mimeType?.startsWith('image/')
  );
  if (!imagePart?.inlineData?.data) {
    throw new Error('O provedor de imagem não retornou arquivo válido.');
  }
  return {
    buffer: Buffer.from(imagePart.inlineData.data, 'base64'),
    mimeType: imagePart.inlineData.mimeType || 'image/png',
  };
}

export async function generatePaidSceneVideo(params: {
  provider: 'gemini-omni' | 'runway' | 'kling' | 'luma';
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  durationSec: number;
  confirmPaidCost: boolean;
}): Promise<{ buffer: Buffer; mimeType: string }> {
  if (params.provider === 'runway') {
    if (!process.env.RUNWAY_API_KEY?.trim()) {
      throw Object.assign(
        new Error(
          'Conector Runway não configurado: adicione RUNWAY_API_KEY nas variáveis de ambiente do servidor para gerar clipes reais pelo Runway.'
        ),
        { statusCode: 402 }
      );
    }
    throw Object.assign(
      new Error('Integração Runway requer webhook/polling específico de conta corporativa ativa.'),
      { statusCode: 501 }
    );
  }

  if (params.provider === 'kling') {
    if (!process.env.KLING_API_KEY?.trim()) {
      throw Object.assign(
        new Error(
          'Conector Kling AI não configurado: adicione KLING_API_KEY nas variáveis de ambiente do servidor para gerar clipes reais pelo Kling.'
        ),
        { statusCode: 402 }
      );
    }
    throw Object.assign(
      new Error('Integração Kling requer endpoint comercial ativo.'),
      { statusCode: 501 }
    );
  }

  if (params.provider === 'luma') {
    if (!process.env.LUMA_API_KEY?.trim()) {
      throw Object.assign(
        new Error(
          'Conector Luma Dream Machine não configurado: adicione LUMA_API_KEY nas variáveis de ambiente do servidor para gerar clipes reais pela Luma.'
        ),
        { statusCode: 402 }
      );
    }
    throw Object.assign(
      new Error('Integração Luma requer chave comercial ativa.'),
      { statusCode: 501 }
    );
  }

  if (!isPaidGeminiEnabled()) {
    throw Object.assign(
      new Error(
        'Geração paga de vídeo (Gemini Omni / Veo) desativada porque o faturamento pago não foi autorizado (ENABLE_PAID_GEMINI=true ausente). Envie um clipe real MP4/WebM por cena ou ative uma chave paga.'
      ),
      { statusCode: 402 }
    );
  }

  if (!params.confirmPaidCost) {
    throw Object.assign(
      new Error('Confirmação de custo (~R$ 2,40 por clipe) obrigatória antes da geração paga.'),
      { statusCode: 400 }
    );
  }

  const ai = getGeminiClient()!;
  const interaction = (await ai.interactions.create({
    model: 'gemini-omni-1.2-flash',
    input: `${params.prompt}\n\nAspect ratio: ${params.aspectRatio}. Target duration: ${params.durationSec}s.`,
    response_modalities: ['video'],
  })) as unknown as {
    outputs?: Array<{ type?: string; data?: string; mime_type?: string }>;
  };

  const videoOutput = interaction.outputs?.find((o) => o.type === 'video' && Boolean(o.data));
  if (!videoOutput?.data) {
    throw new Error('O provedor de vídeo não retornou arquivo MP4 válido.');
  }

  return {
    buffer: Buffer.from(videoOutput.data, 'base64'),
    mimeType: videoOutput.mime_type || 'video/mp4',
  };
}
