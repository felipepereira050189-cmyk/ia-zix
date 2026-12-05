import { ThumbnailStyle, VisualStyle } from '../types/studio';

export interface RenderThumbnailParams {
  titleText: string;
  subtitleText: string;
  style: ThumbnailStyle;
  aspectRatio: '16:9' | '9:16';
  backgroundUrl?: string;
  variantSeed: number;
  channelName?: string;
}

export interface RenderFreeSceneImageParams {
  sceneOrder: number;
  title: string;
  visualDescription?: string;
  scriptExcerpt?: string;
  framing?: string;
  visualStyle: VisualStyle;
  aspectRatio: '16:9' | '9:16' | '1:1';
  projectTitle?: string;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem de fundo selecionada.'));
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

const STYLE_PALETTES: Record<
  ThumbnailStyle,
  Array<{ bgA: string; bgB: string; accent: string; badge: string; overlayAlpha: number }>
> = {
  Cinematográfico: [
    { bgA: '#090D16', bgB: '#16243D', accent: '#2563EB', badge: '#60A5FA', overlayAlpha: 0.56 },
    { bgA: '#0E0A16', bgB: '#26183D', accent: '#3B82F6', badge: '#93C5FD', overlayAlpha: 0.58 },
    { bgA: '#0B1117', bgB: '#1E293B', accent: '#0EA5E9', badge: '#38BDF8', overlayAlpha: 0.54 },
  ],
  Documental: [
    { bgA: '#0D0E12', bgB: '#22262E', accent: '#F59E0B', badge: '#FCD34D', overlayAlpha: 0.62 },
    { bgA: '#111315', bgB: '#2A2520', accent: '#EA580C', badge: '#FDBA74', overlayAlpha: 0.6 },
    { bgA: '#0B1014', bgB: '#1B282E', accent: '#10B981', badge: '#6EE7B7', overlayAlpha: 0.58 },
  ],
  Realista: [
    { bgA: '#0A0B0E', bgB: '#171C24', accent: '#FFFFFF', badge: '#93C5FD', overlayAlpha: 0.45 },
    { bgA: '#0D1014', bgB: '#1E242E', accent: '#38BDF8', badge: '#E0F2FE', overlayAlpha: 0.48 },
    { bgA: '#0A0D10', bgB: '#1B2220', accent: '#34D399', badge: '#A7F3D0', overlayAlpha: 0.46 },
  ],
};

export async function renderThumbnailPngBlob(params: RenderThumbnailParams): Promise<Blob> {
  const width = params.aspectRatio === '9:16' ? 1080 : 1280;
  const height = params.aspectRatio === '9:16' ? 1920 : 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexto 2D do navegador indisponível para renderizar thumbnail.');
  }

  const palettes = STYLE_PALETTES[params.style];
  const palette = palettes[Math.abs(params.variantSeed) % palettes.length];

  // Fundo base
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgA);
  grad.addColorStop(1, palette.bgB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Imagem real de fundo (se selecionada pelo usuário ou cena do projeto)
  if (params.backgroundUrl) {
    try {
      const img = await loadImage(params.backgroundUrl);
      const scale = Math.max(width / img.width, height / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = (width - drawW) / 2;
      const offsetY = (height - drawH) / 2;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    } catch {
      // Mantém fundo gradiente de estúdio caso imagem externa falhe
    }
  } else {
    // Iluminação geométrica sutil de estúdio
    const glow = ctx.createRadialGradient(
      width * (params.variantSeed % 2 === 0 ? 0.75 : 0.25),
      height * 0.35,
      40,
      width * 0.5,
      height * 0.5,
      width * 0.75
    );
    glow.addColorStop(0, `${palette.accent}55`);
    glow.addColorStop(1, 'rgba(10, 11, 14, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // Vinheta / contraste para garantir legibilidade editorial da capa
  const scrim = ctx.createLinearGradient(0, 0, params.aspectRatio === '16:9' ? width * 0.85 : 0, params.aspectRatio === '9:16' ? height : height * 0.4);
  scrim.addColorStop(0, `rgba(7, 9, 13, ${Math.min(0.86, palette.overlayAlpha + 0.22)})`);
  scrim.addColorStop(1, `rgba(7, 9, 13, ${palette.overlayAlpha * 0.65})`);
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // Moldura sutil editorial
  const padX = params.aspectRatio === '9:16' ? 76 : 72;
  const maxTextWidth = params.aspectRatio === '9:16' ? width - padX * 2 : width * 0.68;

  // Barra de acento vertical discreta
  const layoutRight = params.aspectRatio === '16:9' && params.variantSeed % 2 === 1;
  const textX = layoutRight ? width - padX : padX;
  ctx.textAlign = layoutRight ? 'right' : 'left';

  // Eyebrow do estilo/canal
  const eyebrow = (params.channelName || `VISION LAB · ${params.style}`).toUpperCase();
  ctx.font = '700 22px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = palette.badge;
  const eyebrowY = params.aspectRatio === '9:16' ? height * 0.38 : 132;
  ctx.fillText(eyebrow, textX, eyebrowY);

  // Linha de destaque
  ctx.fillStyle = palette.accent;
  if (layoutRight) {
    ctx.fillRect(textX - 96, eyebrowY + 20, 96, 5);
  } else {
    ctx.fillRect(textX, eyebrowY + 20, 96, 5);
  }

  // Título principal da capa
  const titleFontSize = params.aspectRatio === '9:16' ? 86 : 78;
  ctx.font = `800 ${titleFontSize}px "Plus Jakarta Sans", Inter, sans-serif`;
  const titleLines = wrapLines(
    ctx,
    (params.titleText || 'TÍTULO DA CAPA').toUpperCase(),
    maxTextWidth,
    params.aspectRatio === '9:16' ? 5 : 4
  );

  let cursorY = eyebrowY + 115;
  const lineHeight = titleFontSize * 1.1;

  for (const line of titleLines) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(line, textX, cursorY);
    cursorY += lineHeight;
  }

  // Texto complementar / gancho na capa
  if (params.subtitleText?.trim()) {
    ctx.shadowBlur = 10;
    ctx.font = '600 34px "DM Sans", Inter, sans-serif';
    ctx.fillStyle = '#E5E7EB';
    const subLines = wrapLines(ctx, params.subtitleText.trim(), maxTextWidth, 2);
    cursorY += 16;
    for (const sLine of subLines) {
      ctx.fillText(sLine, textX, cursorY);
      cursorY += 44;
    }
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Falha ao codificar arquivo PNG da thumbnail.'));
          return;
        }
        resolve(blob);
      },
      'image/png',
      0.95
    );
  });
}

const VISUAL_STYLE_THEMES: Record<
  VisualStyle,
  { bgA: string; bgB: string; accent: string; secondary: string; glow: string }
> = {
  'Cinematográfico Realista': {
    bgA: '#080D17',
    bgB: '#16233B',
    accent: '#3B82F6',
    secondary: '#93C5FD',
    glow: 'rgba(37, 99, 235, 0.34)',
  },
  'Documentário Editorial': {
    bgA: '#0C0F14',
    bgB: '#1E242D',
    accent: '#F59E0B',
    secondary: '#FDE68A',
    glow: 'rgba(245, 158, 11, 0.25)',
  },
  'Animação 3D Estilizada': {
    bgA: '#0E0B1C',
    bgB: '#231942',
    accent: '#8B5CF6',
    secondary: '#C4B5FD',
    glow: 'rgba(139, 92, 246, 0.32)',
  },
  'Minimalista Corporativo': {
    bgA: '#090D12',
    bgB: '#16212C',
    accent: '#0EA5E9',
    secondary: '#BAE6FD',
    glow: 'rgba(14, 165, 233, 0.26)',
  },
  'Dark Storytelling': {
    bgA: '#07080B',
    bgB: '#171923',
    accent: '#EF4444',
    secondary: '#FCA5A5',
    glow: 'rgba(239, 68, 68, 0.24)',
  },
};

export async function renderFreeSceneImageBlob(params: RenderFreeSceneImageParams): Promise<Blob> {
  const width = params.aspectRatio === '9:16' ? 1080 : params.aspectRatio === '1:1' ? 1080 : 1280;
  const height = params.aspectRatio === '9:16' ? 1920 : params.aspectRatio === '1:1' ? 1080 : 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexto 2D indisponível para gerar imagem gratuita da cena.');
  }

  const theme = VISUAL_STYLE_THEMES[params.visualStyle] || VISUAL_STYLE_THEMES['Cinematográfico Realista'];
  const seed = Math.max(1, params.sceneOrder);

  // Gradiente atmosférico de profundidade
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, theme.bgA);
  bg.addColorStop(1, theme.bgB);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Luz volumétrica variando por ordem da cena para criar ritmo visual
  const lightX = width * (0.25 + ((seed * 0.23) % 0.55));
  const lightY = height * (0.25 + ((seed * 0.17) % 0.4));
  const glow = ctx.createRadialGradient(lightX, lightY, 30, lightX, lightY, width * 0.72);
  glow.addColorStop(0, theme.glow);
  glow.addColorStop(1, 'rgba(8, 10, 14, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Grade sutil arquitetônica/técnica para dar textura cinematográfica
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  const step = params.aspectRatio === '9:16' ? 72 : 64;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Elementos geométricos em camadas para dar senso de profundidade durante zoom/pan no FFmpeg
  ctx.save();
  ctx.strokeStyle = `${theme.accent}44`;
  ctx.lineWidth = 2;
  const ringRadius = Math.min(width, height) * (0.22 + ((seed % 3) * 0.05));
  ctx.beginPath();
  ctx.arc(lightX, lightY, ringRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `${theme.secondary}22`;
  ctx.beginPath();
  ctx.arc(lightX, lightY, ringRadius * 1.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Vinheta cinematográfica nas bordas
  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(4, 6, 10, 0.68)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // Área tipográfica editorial central/inferior limpa
  const padX = params.aspectRatio === '9:16' ? 84 : 88;
  const maxWidth = width - padX * 2;
  const startY = params.aspectRatio === '9:16' ? height * 0.42 : height * 0.44;

  ctx.textAlign = 'left';
  ctx.font = '700 22px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = theme.secondary;
  const sceneLabel = `CENA ${String(params.sceneOrder).padStart(2, '0')} · ${
    params.framing || params.visualStyle
  }`.toUpperCase();
  ctx.fillText(sceneLabel, padX, startY - 38);

  ctx.fillStyle = theme.accent;
  ctx.fillRect(padX, startY - 22, 88, 4);

  const titleSize = params.aspectRatio === '9:16' ? 62 : 54;
  ctx.font = `800 ${titleSize}px "Plus Jakarta Sans", Inter, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 16;

  const titleLines = wrapLines(ctx, params.title || `Cena ${params.sceneOrder}`, maxWidth, 3);
  let cursorY = startY + 46;
  for (const line of titleLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += titleSize * 1.15;
  }

  const captionSource = params.scriptExcerpt?.trim() || params.visualDescription?.trim() || '';
  if (captionSource) {
    cursorY += 14;
    ctx.shadowBlur = 8;
    ctx.font = `500 ${params.aspectRatio === '9:16' ? 30 : 25}px "DM Sans", Inter, sans-serif`;
    ctx.fillStyle = '#D1D5DB';
    const subLines = wrapLines(ctx, captionSource, maxWidth, 3);
    for (const sLine of subLines) {
      ctx.fillText(sLine, padX, cursorY);
      cursorY += params.aspectRatio === '9:16' ? 40 : 34;
    }
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Falha ao gerar arquivo PNG gratuito da cena.'));
          return;
        }
        resolve(blob);
      },
      'image/png',
      0.94
    );
  });
}
