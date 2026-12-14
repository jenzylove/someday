<p align="center">
  <img src="docs/media/brand/mark.svg" width="84" alt="Someday">
</p>

<h1 align="center">Someday</h1>

<p align="center">
  <b>Your bookmarks know who you wanted to become.</b><br>
  Sign in with X and Someday plays your year back as a story: who your saves say you were trying to become, what you actually made, a pile to clear, and a portfolio page you can send anywhere.
</p>

<p align="center">
  <a href="https://someday-166.netlify.app"><img src="https://img.shields.io/badge/live-someday--166.netlify.app-c8ff2e?style=flat-square&labelColor=0d0d0d" alt="Live site"></a>
  <a href="https://youtu.be/QelZ3bgjUbg"><img src="https://img.shields.io/badge/demo-watch%20on%20YouTube-ff5b1f?style=flat-square&labelColor=0d0d0d&logo=youtube&logoColor=white" alt="Demo video"></a>
  <a href="https://someday-166.netlify.app/real"><img src="https://img.shields.io/badge/real%20story-no%20sign%20in-ff4f9a?style=flat-square&labelColor=0d0d0d" alt="Real story, no sign in"></a>
  <a href="https://github.com/jenzylove/someday/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/jenzylove/someday/ci.yml?branch=master&style=flat-square&labelColor=0d0d0d&label=CI" alt="CI"></a>
  <img src="https://img.shields.io/badge/built%20for-Netlify%20Unwrapped%202026-32e6e2?style=flat-square&labelColor=0d0d0d" alt="Built for Netlify Unwrapped 2026">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-a77bff?style=flat-square&labelColor=0d0d0d" alt="MIT license"></a>
  <a href="https://x.com/Dollar782"><img src="https://img.shields.io/badge/X-@Dollar782-f2eee6?style=flat-square&labelColor=0d0d0d&logo=x&logoColor=f2eee6" alt="@Dollar782 on X"></a>
</p>

<p align="center">
  <img src="docs/media/hero.png" width="100%" alt="Someday landing page">
</p>

## Start here

| | |
|---|---|
| **Live site** | https://someday-166.netlify.app |
| **Demo video (2 min)** | [youtu.be/QelZ3bgjUbg](https://youtu.be/QelZ3bgjUbg) |
| **A real story, no sign in** | [someday-166.netlify.app/real](https://someday-166.netlify.app/real), the owner's own 2026, shared on purpose |
| **A real portfolio page** | [someday-166.netlify.app/u/Dollar782](https://someday-166.netlify.app/u/Dollar782) |
| **The same page on its owner's own Netlify site** | [bucolic-cat-f43b7e.netlify.app](https://bucolic-cat-f43b7e.netlify.app) |
| **Your own year** | Tap **Sign in with X**. Reading takes about a minute. |

## What you get

<p align="center">
  <img src="docs/media/story.png" width="49%" alt="A persona slide in the story, backed by real saves">
  <img src="docs/media/page.png" width="49%" alt="A published portfolio page">
</p>

1. **Your story.** Who you were trying to become, each persona backed by three or more posts you really saved. Your pile, the account you saved most, your reading debt. Then the flip: what you actually posted, month by month, your biggest post, what you post about, and a roast.
2. **Your page.** One tap publishes a portfolio at `/u/your-handle`, built from your best posts ranked by real views. Edit the words, pick a look, and put a copy on your own Netlify site if you like.
3. **Your pile.** Every save becomes a card with a two line summary. **Got it**, **Keep for 2027**, or **Let go**, which removes the bookmark on X.
4. **The board.** The accounts and personas saved most by everyone, once enough people have read their year.

<p align="center">
  <img src="docs/media/pile.png" width="70%" alt="Clearing the pile one card at a time">
</p>

## What is real

- Every number is read from X or counted by code. The AI writes words, never facts.
- Every persona points at three or more real posts you saved, or it is dropped.
- X gives the date a post was written, not when you saved it, so Someday never claims a save date.
- The only sample content is on the landing page, labelled Example.

## Netlify inside

| Netlify | What it powers |
|---|---|
| **AI Gateway** | Personas from your bookmarks, the lanes you post in, the notes under every number, the roast, the two line summary on every card, your bio |
| **Netlify Database** | Your pile and progress, your kept list, your story, your portfolio page (served straight from the database), one shared summary per post reused for everyone, the board, the daily spend caps |
| **Functions** | X sign in, the background read with live progress, link checks |
| **Edge Functions** | Link previews for every published page, so a shared `/u/handle` shows the owner's own numbers |
| **Sites API** | "Put it on my own Netlify site" deploys your page into your own Netlify account |

## Privacy and limits

- Nothing is public until you tap **Publish**. Your story is never public.
- X tokens are encrypted at rest. Your Netlify token is used once and never stored.
- **Delete my data** removes everything in one tap.
- Every paid call is checked against a daily budget for the app and a smaller one per person.

Details in [SECURITY.md](SECURITY.md).

## Run it

```bash
npm install
npm test
netlify dev
```

Copy `.env.example` to `.env` and fill in the values. Database migrations live in `netlify/database/migrations`.

## Layout

| Path | What lives there |
|---|---|
| `src/core` | Pure logic with tests: X and Apify mappers, stats, roast facts, story builder, board |
| `netlify/lib` | Server code: database store, X API, AI calls, spend guard, sessions |
| `netlify/functions` | Routes |
| `netlify/edge-functions` | Link previews for published pages |
| `src/pages`, `src/story`, `src/components` | The screens |

## License

[MIT](LICENSE)
