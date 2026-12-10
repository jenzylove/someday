export function Avatar({ src, name, size = 40 }: { src: string | null | undefined; name: string; size?: number }) {
  const letter = (name.replace(/^@/, '')[0] ?? '?').toUpperCase();
  return src ? (
    <img className="avatar" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} loading="lazy" />
  ) : (
    <span className="avatar avatar-letter" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {letter}
    </span>
  );
}
