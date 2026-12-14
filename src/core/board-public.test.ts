import { describe, expect, it } from 'vitest';
import { publicBoard } from './board';

const author = (handle: string, people: number) => ({ handle, name: null, avatar: null, people });
const personas = (name: string, users: number) => Array.from({ length: users }, (_, i) => ({ userId: `${name}-${i}`, name }));

describe('publicBoard', () => {
  it('shows nothing until five people have a story', () => {
    const b = publicBoard({ people: 4, authors: [author('a', 4)], personas: personas('The Builder', 4) });
    expect(b).toEqual({ open: false, people: null, authors: [], personas: [] });
  });

  it('drops any row fewer than three people share', () => {
    const b = publicBoard({
      people: 6,
      authors: [author('big', 5), author('small', 2)],
      personas: [...personas('The Builder', 3), ...personas('The Loner', 1)],
    });
    expect(b.open).toBe(true);
    expect(b.people).toBe(6);
    expect(b.authors.map((a) => a.handle)).toEqual(['big']);
    expect(b.personas.map((p) => p.label)).toEqual(['The Builder']);
  });
});
