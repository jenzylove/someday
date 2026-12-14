/** Group persona names that differ only in article, case or punctuation. */
export function personaKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/^(a|an|the)\s+/, '')
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface BoardRow {
  label: string;
  people: number; // distinct users, never saves, so one heavy saver cannot top the board
}

/** Count distinct people per persona, keeping the most common spelling as the label. */
export function personaBoard(rows: { userId: string; name: string }[], n = 10): BoardRow[] {
  const groups = new Map<string, { users: Set<string>; spellings: Map<string, number> }>();
  for (const r of rows) {
    const key = personaKey(r.name);
    if (!key) continue;
    const g = groups.get(key) ?? { users: new Set(), spellings: new Map() };
    g.users.add(r.userId);
    g.spellings.set(r.name, (g.spellings.get(r.name) ?? 0) + 1);
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({
      label: [...g.spellings.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0],
      people: g.users.size,
    }))
    .sort((a, b) => b.people - a.people || a.label.localeCompare(b.label))
    .slice(0, n);
}

export interface PublicBoard {
  open: boolean;
  people: number | null;
  authors: { handle: string; name: string | null; avatar: string | null; people: number }[];
  personas: BoardRow[];
}

/**
 * The board shows nothing until enough people have used the app, and never a row so small it could point at one person.
 * Below the floor it says only that it is not open yet.
 */
export function publicBoard(
  data: { people: number; authors: PublicBoard['authors']; personas: { userId: string; name: string }[] },
  minPeople = 5,
  minRow = 3,
): PublicBoard {
  if (data.people < minPeople) return { open: false, people: null, authors: [], personas: [] };
  return {
    open: true,
    people: data.people,
    authors: data.authors.filter((a) => a.people >= minRow).slice(0, 10),
    personas: personaBoard(data.personas, 50)
      .filter((p) => p.people >= minRow)
      .slice(0, 10),
  };
}
