import type { Config } from '@netlify/functions';
import { requireUser } from '../lib/auth';
import { fail, json, messages, safely } from '../lib/http';
import { getStory } from '../lib/store';

// The stored story. No paid calls happen here.
export default async (req: Request) =>
  safely(async () => {
    const id = requireUser(req);
    if (id instanceof Response) return id;
    const story = await getStory(id);
    return story ? json({ story }) : fail(messages.notReady, 404);
  });

export const config: Config = { path: '/api/story' };
