// Draws the share card in the browser. Sized for X (1200 x 675).

export interface CardText {
  kicker: string;
  big: string;
  unit?: string; // a word set in the serif next to the big number
  lines: string[];
  footer: string;
  accent?: string;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > max && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

const INK = '#0d0d0d';
const BONE = '#f2eee6';

/** Ink card, one accent, the same type as the story: grotesk, serif italic, mono. */
export async function drawCard(card: CardText): Promise<Blob | null> {
  try {
    await Promise.all([
      document.fonts.load('800 120px "Bricolage Grotesque"'),
      document.fonts.load('italic 48px "Instrument Serif"'),
      document.fonts.load('500 20px "JetBrains Mono"'),
    ]);
  } catch {
    // fall back to system fonts
  }
  const W = 1200;
  const H = 675;
  const A = card.accent ?? '#c8ff2e';
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);

  // the accent disc and a ring, off the right edge
  ctx.fillStyle = A;
  ctx.beginPath();
  ctx.arc(W - 120, 250, 280, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BONE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W - 120, 250, 330, 0, Math.PI * 2);
  ctx.stroke();

  // kicker
  ctx.fillStyle = 'rgba(242,238,230,0.65)';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText(card.kicker.toUpperCase(), 64, 82);

  // the big number, sized to fit the left side
  ctx.fillStyle = BONE;
  let size = 230;
  ctx.font = `800 ${size}px "Bricolage Grotesque", sans-serif`;
  while (ctx.measureText(card.big).width > 640 && size > 90) {
    size -= 10;
    ctx.font = `800 ${size}px "Bricolage Grotesque", sans-serif`;
  }
  const bigW = ctx.measureText(card.big).width;
  ctx.fillText(card.big, 56, 80 + size * 0.86);
  if (card.unit) {
    ctx.font = `italic ${Math.round(size * 0.42)}px "Instrument Serif", serif`;
    ctx.fillStyle = A;
    ctx.fillText(card.unit, 56 + bigW + 18, 80 + size * 0.86);
  }

  // lines
  ctx.fillStyle = BONE;
  ctx.font = '700 40px "Bricolage Grotesque", sans-serif';
  let y = 80 + size * 0.86 + 74;
  for (const l of card.lines.slice(0, 3)) {
    for (const part of wrap(ctx, l, 700).slice(0, 2)) {
      if (y > H - 120) break;
      ctx.fillText(part, 64, y);
      y += 50;
    }
  }

  // the band along the bottom
  ctx.save();
  ctx.translate(0, H - 70);
  ctx.rotate(-0.025);
  ctx.fillStyle = A;
  ctx.fillRect(-40, -34, W + 80, 68);
  ctx.fillStyle = INK;
  ctx.font = '500 22px "JetBrains Mono", monospace';
  const band = `SOMEDAY  ✦  ${card.footer.toUpperCase()}  ✦  `;
  const bw = ctx.measureText(band).width;
  for (let x = 20; x < W + 40; x += bw) ctx.fillText(band, x, 8);
  ctx.restore();

  // grain
  const img = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

export function xIntent(text: string, url: string): string {
  const u = new URL('https://x.com/intent/tweet');
  u.searchParams.set('text', text);
  u.searchParams.set('url', url);
  return u.toString();
}

export async function shareOrDownload(blob: Blob, name: string, text: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch {
      // fall through to download
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}
