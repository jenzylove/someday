import { useEffect, useRef, useState } from 'react';

/** Adds .in to every .reveal inside the container once it scrolls into view. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
    );
    root.querySelectorAll('.reveal, .rv').forEach((el) => io.observe(el));
    return () => io.disconnect();
  });
  return ref;
}

/** Counts up to a number once mounted. */
export function useCountUp(target: number, ms = 1100): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setN(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

export function useToast(): [string | null, (msg: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<number>(0);
  const show = (m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 3200);
  };
  return [msg, show];
}

/** The handle of the public real example, or null while it is private. */
export function useShowcase(): string | null {
  const [handle, setHandle] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/showcase?meta=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { handle?: string } | null) => setHandle(b?.handle ?? null))
      .catch(() => null);
  }, []);
  return handle;
}
