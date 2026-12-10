// Draws the share card in the browser. Sized for X (1200 x 675).

export interface CardText {
  kicker: string;
  big: string;
  lines: string[];
  footer: string;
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

export async function drawCard(card: CardText): Promise<Blob | null> {
  try {
    await Promise.all([
      document.fonts.load('800 120px "Bricolage Grotesque"'),
      document.fonts.load('italic 48px "Instrument Serif"'),
    ]);
  } catch {
    // fall back to system fonts
  }
  const W = 1200;
  const H = 675;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#16130f';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 900);
  g.addColorStop(0, 'rgba(255,77,46,0.85)');
  g.addColorStop(1, 'rgba(255,77,46,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // the mark
  ctx.fillStyle = '#d6ff3d';
  ctx.beginPath();
  ctx.roundRect(W - 120, 56, 52, 64, 6);
  ctx.fill();

  ctx.fillStyle = 'rgba(244,238,226,0.8)';
  ctx.font = '500 34px "Bricolage Grotesque", sans-serif';
  ctx.fillText(card.kicker, 72, 110);

  ctx.fillStyle = '#f4eee2';
  ctx.font = '800 150px "Bricolage Grotesque", sans-serif';
  ctx.fillText(card.big, 66, 265);

  ctx.font = '700 44px "Bricolage Grotesque", sans-serif';
  let y = 345;
  for (const l of card.lines.slice(0, 3)) {
    for (const part of wrap(ctx, l, W - 160).slice(0, 2)) {
      if (y > H - 110) break;
      ctx.fillText(part, 72, y);
      y += 54;
    }
    y += 10;
  }

  ctx.fillStyle = '#d6ff3d';
  ctx.font = 'italic 40px "Instrument Serif", serif';
  ctx.fillText(card.footer, 72, H - 56);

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
