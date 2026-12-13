# Someday

Your bookmarks know who you wanted to become in 2026.

Sign in with X. Someday reads the posts you saved and shows you the people you were trying to become, then shows what you actually made this year and turns it into a portfolio page you can send anywhere. Then it helps you clear the pile, one save at a time.

Built for Netlify Unwrapped 2026, Track 2 (year in review).

## Try it

1. Open the site and tap **Sign in with X**.
2. Watch it read your bookmarks and posts (about a minute).
3. Tap through your story: who you were trying to become (with the saves that prove it), your pile, the accounts you kept saving, the save you forgot, your reading debt, then what you made: your year month by month, your biggest post, this year against last year, what you post about, the roast, and a live preview of the page we built you. After every number, one line that names something real from your year.
4. **Clear your pile**: Got it, Keep for 2027, or Let go (removes the bookmark on X).
5. **Your portfolio** at `/u/your-handle`: edit the words, pick a look, publish, and put it on your own Netlify site if you like.
6. **The board** at `/board`: the accounts and personas saved most by everyone so far.

## What is real

- Every number is read from X or counted by code. The AI never decides a fact.
- Every persona points at at least three real posts you saved.
- X gives the date a post was written, not when you saved it, so the app never claims a save date.
- Reading time is labelled an estimate. Links that refuse a check are shown as "could not check", never as dead.
- The only made up content is on the landing page, labelled Example.

## Netlify inside

| Netlify | What it powers |
|---|---|
| AI Gateway | Personas from your bookmarks, lanes from your posts, the roast phrasing, the two line summary on every card you clear, your bio and intro, the look of your page |
| Netlify Database | Your pile and swipe progress, your kept list, your portfolio page (served from the database), one shared summary per post reused for everyone, the board, the daily spend cap |
| Functions | X sign in, the background read with live progress, link checks |
| Sites API | "Put it on my own Netlify site" deploys your page into your own Netlify account |

## Run it

```
npm install
npm test
netlify dev
```

Copy `.env.example` to `.env` and fill in the values. Database migrations are in `netlify/database/migrations`.

## Layout

- `src/core`: pure logic with tests (X and Apify mappers, stats, roast facts, story builder, board)
- `netlify/lib`: server code (database store, X API, AI calls, spend guard, sessions)
- `netlify/functions`: routes
- `src/pages`, `src/story`, `src/components`: the screens

## Scope and limits

- Reads your most recent saves (200 by default), because X returns bookmarks newest first and each read costs money. The first card says how many.
- A daily spend cap keeps the app free. When it is reached, new sign ins see "full for today".
- Personas need at least 15 saves. Smaller piles still get a story and a portfolio.
