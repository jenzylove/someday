import type { SaveState } from '../core/types';

export interface Me {
  user: { handle: string; name: string | null; avatar: string | null } | null;
  progress?: Progress | null;
  pile?: Record<SaveState, number>;
  page?: { published: boolean; netlifySiteUrl: string | null } | null;
}

export interface Progress {
  step: string;
  done: number;
  total: number;
  error: string | null;
  updated_at: string;
}
