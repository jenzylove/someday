import { describe, expect, it } from 'vitest';
import { personaBoard, personaKey } from './board';

describe('board', () => {
  it('groups persona spellings', () => {
    expect(personaKey('An AI Founder!')).toBe('ai founder');
    expect(personaKey('a  runner')).toBe('runner');
  });

  it('counts people, not rows', () => {
    const board = personaBoard([
      { userId: '1', name: 'an AI founder' },
      { userId: '1', name: 'An AI founder' },
      { userId: '2', name: 'an AI founder' },
      { userId: '3', name: 'a home cook' },
    ]);
    expect(board).toEqual([
      { label: 'an AI founder', people: 2 },
      { label: 'a home cook', people: 1 },
    ]);
  });
});
