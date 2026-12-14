// Every setting the functions read. Secrets come from Netlify environment variables, never from code.
function num(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

export const env = {
  get siteUrl() {
    return (process.env.SITE_URL || process.env.URL || 'http://localhost:8888').replace(/\/$/, '');
  },
  get xClientId() {
    return process.env.X_CLIENT_ID ?? '';
  },
  get xClientSecret() {
    return process.env.X_CLIENT_SECRET ?? '';
  },
  get apifyToken() {
    return process.env.APIFY_TOKEN ?? '';
  },
  get apifyActor() {
    return process.env.APIFY_ACTOR || 'kaitoeasyapi~twitter-x-data-tweet-scraper-pay-per-result-cheapest';
  },
  get tokenSecret() {
    return process.env.TOKEN_SECRET ?? '';
  },
  get netlifyClientId() {
    return process.env.NETLIFY_OAUTH_CLIENT_ID ?? '';
  },
  get netlifyClientSecret() {
    return process.env.NETLIFY_OAUTH_CLIENT_SECRET ?? '';
  },
  /** The one account whose real story is public at /real, only while its page is published. Empty turns it off. */
  get showcaseHandle() {
    return process.env.SHOWCASE_HANDLE ?? 'Dollar782';
  },
  /** The board stays closed until this many people have a story. */
  get boardMinPeople() {
    return num('BOARD_MIN_PEOPLE', 5);
  },
  /** A board row needs at least this many people, so no row points at one person. */
  get boardMinRow() {
    return num('BOARD_MIN_ROW', 3);
  },
  /** Most one person can cost in a day, on top of the daily budget for everyone. */
  get userDailyBudgetUsd() {
    return num('USER_DAILY_BUDGET_USD', 1.5);
  },
  get dailyBudgetUsd() {
    return num('DAILY_BUDGET_USD', 25);
  },
  get maxOwnPosts() {
    return Math.min(num('MAX_OWN_POSTS', 1200), 3200);
  },
  get maxOwnPostsOthers() {
    return Math.min(num('MAX_OWN_POSTS_OTHERS', 150), 3200);
  },
  get maxBookmarks() {
    return Math.min(num('MAX_BOOKMARKS', 100), 800);
  },
  // Prices are settings so they can match the X developer console without a code change.
  get prices() {
    return {
      xReadPerPost: num('X_READ_USD_PER_POST', 0.005),
      // X charges $0.001 a post when the app owner reads their own posts
      xOwnerReadPerPost: num('X_OWNER_READ_USD_PER_POST', 0.001),
      xWritePerCall: num('X_WRITE_USD_PER_CALL', 0.01),
      apifyPerPost: num('APIFY_USD_PER_POST', 0.00025),
      aiInPerMTok: num('AI_USD_PER_MTOK_IN', 0.1),
      aiOutPerMTok: num('AI_USD_PER_MTOK_OUT', 0.5),
    };
  },
  get secureCookies() {
    return this.siteUrl.startsWith('https://');
  },
};

/** Model used through Netlify AI Gateway. */
export function aiModel(): string {
  return process.env.AI_MODEL || 'claude-haiku-5-5';
}
