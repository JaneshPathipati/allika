# Allika

Allika schedules finished videos, reels and images to 10 social channels. The
user uploads content once, writes a short brief, and Claude writes the text for
each platform; Allika publishes it at the chosen time and shows how each
platform performed.

Allika is a trimmed, modified fork of Postiz (AGPL-3.0). Keep the license and
its notices. Code still says "postiz" and `@gitroom/...` in many names; that's
fine, don't rename internals.

## Read first

- `specs/README.md`, then the spec for what you're building. The specs are the
  source of truth for features and screens; `specs/screens/img/` holds the
  target look of every screen.
- `specs/phases.md` is the build plan. Build **all phases, in order, in one
  run**, on one branch (`build-all-phases`). Finish each phase completely
  (checks below pass, feature works in the browser), commit it as its own
  commit (`Phase N: ...`), push, and go straight on to the next. Don't stop
  between phases.
- `UPLOAD_AND_SCHEDULE.md` maps the caption code that already exists.

If a spec is unclear or needs a decision, don't stop: take the default the
specs give (or the simplest option that fits them), write it in
`specs/DECISIONS.md` (date, phase, question, what you chose, why), and carry
on. Stop and ask only before something destructive or irreversible: deleting
data, dropping tables, rewriting git history, or spending money.

## Project facts

- No live users yet. Still, once something is on `main`, treat its data and
  workflows as if it were in production (see Temporal below).
- Channels: Instagram (two logins), Facebook Pages, Threads, YouTube, LinkedIn
  profile and Page, X, Google Business Profile, Pinterest. Nothing else.
- Deliberately removed (don't bring back): billing and plans, public API, MCP,
  webhooks, AI agents and copilot, automations, RSS auto-post, clipping, AI
  image and video generation, design editor, media library page, sets,
  signatures, marketplace, browser extension, SDK, impersonation, ad pixels,
  other logins than email and Google, every other channel.
- AI: Claude via `libraries/nestjs-libraries/src/claude/claude.service.ts`
  (`ANTHROPIC_API_KEY`, model `claude-sonnet-5-5` unless `CLAUDE_MODEL` is set).
  Transcription: Deepgram (optional). Don't add other AI providers without asking.
- Users write English, Hindi and Hinglish; the default timezone is IST.

## Monorepo

pnpm only (never npm or yarn). One root `package.json` for dependencies.

- `apps/backend`: NestJS API. Controllers here; logic lives in `libraries/`.
- `apps/orchestrator`: Temporal workflows and activities (background jobs).
- `apps/frontend`: **Next.js** (app router, `src/app`) with Tailwind 3. Read
  `apps/frontend/AGENTS.md`: this Next.js version differs from what you know.
- `libraries/nestjs-libraries`: services, repositories, providers, Prisma schema.
- `libraries/helpers`, `libraries/react-shared-libraries`: shared code.
- `docs/`: public pages (privacy, terms, data deletion) served by GitHub
  Pages. Don't change them without asking.
- `specs/`: product specs and mockups.

## Backend rules

- Layers: DTO → Controller → Service → Repository, no shortcuts (sometimes
  DTO → Controller → Manager → Service → Repository).
- Prisma only, never raw SQL. Schema: `libraries/nestjs-libraries/src/database/prisma/schema.prisma`;
  apply with `pnpm run prisma-db-push`, then `pnpm run prisma-generate`.
- Never return a raw Prisma row from a model that holds credentials
  (`Integration`, `User`, ...) in a controller response; select only the
  fields needed.
- Before changing a shared repository `select` or a shared method's return
  shape, find every caller (frontend, orchestrator) and check each.
- Code stays generic: no `if (provider === 'instagram')` in shared code. Add a
  method to the provider interface (`social.integrations.interface.ts`),
  implement it in each provider, and call it generically. Platform limits and
  writing guidance already work this way (`maxLength()`, `captionGuidelines()`).

## Temporal rules

- A workflow file that is on `main` must never change: running workflows would
  break. Create a new versioned workflow and switch its callers to it.
- Never change an activity's parameters; add a new activity (and a new
  workflow version that uses it).

## Frontend rules

- Before writing a component, read `apps/frontend/src/app/colors.scss`,
  `global.scss` and `apps/frontend/tailwind.config.cjs`, and look at similar
  components. UI building blocks: `apps/frontend/src/components/ui`.
  `--color-custom*` variables are deprecated.
- Never install UI components from npm; write native components.
- Fetch with SWR through `useFetch` (`libraries/helpers/src/utils/custom.fetch.tsx`).
  Each `useSWR` lives in its own hook and follows react-hooks rules; never use
  `eslint-disable` for it.
- Text the user sees goes through `useT()` with a default string.
- Match the mockups in `specs/screens/img/`, using the app's existing tokens
  and components rather than the mockup's inline colours.

## Checks at the end of every phase

Linting is broken repo-wide (ESLint config issue, pre-existing); use the
TypeScript checks instead, and add no new errors:

```bash
npx tsc --noEmit -p apps/backend/tsconfig.json
npx tsc --noEmit -p apps/orchestrator/tsconfig.json
npx tsc --noEmit -p apps/frontend/tsconfig.json
```

Today backend and orchestrator each report the same 3 pre-existing errors
(`media.repository.ts`, `emails/empty.provider.ts`,
`short-linking/providers/empty.ts`); frontend reports 0. Add no new ones.

Then run the app (`pnpm run dev`, frontend on http://localhost:4200) and walk
through the feature in the browser.

## Git

- Never commit `.env`, keys, or the local change in `docker-compose.dev.yaml`
  (Postgres port 5433 on this machine).
- If `pnpm install` rewrites `pnpm-lock.yaml` without a dependency change,
  don't commit that.
- Work on the `build-all-phases` branch, one commit per phase (more is fine),
  push after each phase. The owner merges to `main`.
- Write commit messages that say what changed and why.

Ignore `.github/agents/` and `.github/copilot-instructions.md`: they're
Postiz's and describe features Allika removed.
