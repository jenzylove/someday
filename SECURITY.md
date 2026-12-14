# Security

## What Someday holds

- **X sign in.** OAuth 2.0 with PKCE. Scopes: `tweet.read users.read bookmark.read bookmark.write offline.access`. `bookmark.write` is used for one thing only: removing a bookmark when you tap **Let go**.
- **Your X tokens** are encrypted with AES-256-GCM before they reach the database (`netlify/lib/crypto.ts`). The key is derived from a server secret that never leaves Netlify.
- **Your session** is a signed, HttpOnly, SameSite=Lax cookie that holds only your X user id and an expiry.
- **Your Netlify token**, when you use "Put it on my own Netlify site", is used once to create the site and then dropped. It is never stored.
- **Delete my data** removes your user row and everything tied to it: your pile, your story, your page and your spend record (`netlify/functions/delete-me.ts`).

## What is public

- Nothing, until you tap **Publish** on your page. Your story is never public.
- The one exception is the owner's own story at `/real`, shared on purpose and served only while the owner's page is published.
- The board shows nothing until five people have read their year, and never shows a row fewer than three people share.

## Spending

Every paid call to X, Apify or the AI is checked first against a daily budget for the whole app and a smaller daily budget per person (`netlify/lib/spend.ts`). Over the limit, the call is not made and you see one plain sentence; nothing is lost.

## AI

The AI writes words only: persona names, the notes under each number, the roast, card summaries and your bio. Every number is read from X or counted by code, and every persona must point at three or more real saves or it is dropped.

## Reporting a problem

Please report security issues privately by direct message to [@Dollar782](https://x.com/Dollar782) on X, not in a public issue. Include the page or endpoint and the steps to reproduce. You will get a reply within a few days.
