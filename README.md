# Allika

Upload a finished video, reel or image once, write a short brief, and Allika
schedules it to every channel with text written for each platform.

Allika is built on [Postiz](https://github.com/gitroomhq/postiz-app)
(AGPL-3.0). Only the parts Allika uses are kept: everything else from Postiz
has been removed from this repository.

## What it does

- **Upload & Schedule**: pick the content, describe it, choose the channels.
  The AI writes the text, hashtags and (for YouTube) title and tags for each
  channel, within that platform's limits. Edit any of it directly, or tell
  the AI how to change one channel and save that as a rule for next time.
- **Calendar**: every scheduled post, by day, week or month. Clicking an empty
  slot opens Upload & Schedule on that time.
- **Analytics**: per-channel analytics from each platform.
- **Teams**: several people, each with their own login, in one workspace,
  with admin and user roles.

## Channels

Instagram (Business and standalone), Facebook Pages, YouTube, LinkedIn
(profile and page), X, Threads, Google Business Profile and Pinterest.

## What was removed from Postiz

Billing and plans, the public API and MCP server, webhooks, AI agents and the
copilot, automations and comment replies, RSS auto-post, video clipping, AI
image and video generation, the design editor, the media library page, sets,
signatures, the marketplace, the browser extension and SDK, ad tracking
pixels, and login with GitHub, Apple, Farcaster, wallets and generic OAuth.
Every other channel (TikTok, Reddit, Discord, Telegram, Bluesky, Mastodon and
the rest) was removed too.

## Running it

Requirements: Node 22, pnpm 10, PostgreSQL, Redis and Temporal
(`docker-compose.dev.yaml` starts Postgres, Redis and Temporal for you).

```bash
cp .env.example .env          # fill in the keys of the channels you use
pnpm install
pnpm run prisma-db-push       # creates the database tables
pnpm run dev                  # backend, orchestrator and frontend
```

- `ANTHROPIC_API_KEY` (Claude API) is required for the AI text. The model
  is `claude-sonnet-5-5` unless you set `CLAUDE_MODEL`.
- `DEEPGRAM_API_KEY` is optional: it transcribes the video's speech
  (Hindi, English and mixed) so the AI knows what the video says.
- Sign in with email and password, or with Google (uses the YouTube OAuth
  client).

More detail on the AI captions: [UPLOAD_AND_SCHEDULE.md](UPLOAD_AND_SCHEDULE.md).

## License

AGPL-3.0, like Postiz. See [LICENSE](LICENSE).
