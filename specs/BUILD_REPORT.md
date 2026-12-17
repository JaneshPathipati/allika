# Build report: phases 1–9

Branch `build-all-phases`, one commit per phase, all pushed. Not merged to
`main` (the owner merges). Each phase passed the three TypeScript checks
(backend 3 and orchestrator 3 pre-existing errors, frontend 0) and was
walked through in the browser at http://localhost:4200. Spec choices are in
`specs/DECISIONS.md`.

| Phase | Commit | What it adds |
| --- | --- | --- |
| 1 | `307bf4ec` | Allika branding, auth pages, sidebar, avatar menu, digest emails (V3 workflow) |
| 2 | `5d97e69e` | Upload & Schedule as its own 4-step page at `/upload` |
| 3 | `97d51ac6` | Platform previews: laptop, phone, side by side, full screen, with checks |
| 4 | `73ebbae6` | AI rules, brand profile, past-post examples, learning from edits |
| 5 | `c2e154d9` | Compare: per-platform numbers for one piece of content, hourly metric reads |
| 6 | `aa17e7db` | Insights: findings, best-time heatmap, caption memory, channels tab |
| 7 | `5d644478` | Smart calendar: weekly goals, gap/crowding warnings, best-time slots, categories, status chips |
| 8 | `84f7342f` | Research agent: web (and optional YouTube) research before writing, hashtag scoring |
| 9 | `37867f5c` | Approvals: review board, request changes, approve, held-post notifications |

## Setup needed to run it

- `.env` needs `UPLOAD_DIRECTORY` (e.g. `C:/Users/JaneshP/Downloads/allika-uploads`) or uploaded media won't load.
- `RUN_CRON=true` starts the long-running workflows: missed posts, post metrics, nightly learning, held approvals.
- Optional: `YOUTUBE_API_KEY` (YouTube research), `DEEPGRAM_API_KEY` (transcription), Google OAuth client ("Continue with Google" shows only when it's set).
- Schema changes are applied with `pnpm run prisma-db-push`. Every change only adds tables or columns; nothing was dropped.

## What is real but not yet proven with live data

- **Metrics, Compare, Insights, best times.** The code reads real platform analytics. Only one Instagram channel is connected locally, and it has no published posts, so these pages show their empty states. They were checked with local test data that was deleted afterwards. The app has no sample numbers.
- **Hashtag stats (Phase 8).** These fill from 7-day results, so they are still empty. The web research itself ran for real.
- **Approvals across a team.** Assigning a reviewer was tested with a single-user workspace.

## Costs to know about

Each new caption generation runs a few Claude calls plus up to 4 web searches, on the existing Anthropic key. Research is cached for 12 hours per query. Insight and Compare summaries are cached per set of numbers.

## Leftovers in the local database

There are two caption generations from the Phase 8 test and two in-app notifications from the Phase 9 test. All test posts and fixtures were deleted.

## Test steps per phase

1. **Branding:** Log out. The login and register pages show the Allika logo and copy, and there's no Postiz text. Once in, the sidebar has the Allika logo, and the avatar menu at the bottom holds Settings and Logout.
2. **Upload & Schedule:** In the sidebar, open Upload & Schedule.
   - Step 1: upload a video or image, pick channels, write a brief.
   - Step 2: check the per-channel text and counters. Use "Tell AI" on one card, then Regenerate.
   - Then schedule a date far in the future. The posts appear in the calendar.
   - Clicking an empty calendar slot opens the page with that time filled in.
3. **Previews:** In Step 3, switch between Laptop, Phone, Side by side and Full screen. In Full screen, edit the text with "Fix it right here" and watch the checks update.
4. **AI rules:** Go to Settings → AI rules and add a rule. In Upload & Schedule, edit some AI text and schedule it. Then press "Learn from my edits now": a suggested rule appears; Accept it. Fill in Settings → Brand profile and generate again; the text respects it.
5. **Compare:** Open Compare. It needs content published to 2+ channels; without that it shows an empty state. With published content, the table, chart and "What this tells you" fill in over 1h, 24h and 7d.
6. **Insights:** Open Insights. With fewer than 15 published posts it shows "No results to learn from yet". With data, switch a finding on and an "insight" rule appears in AI rules. Opening `/analytics` lands on the Channels tab.
7. **Smart calendar:** Open the week view.
   - Under "This week's goals", press Add and set 3 posts per week for a channel; the counter shows progress.
   - Put 3 posts within 2 hours to see the "crowded" warning.
   - Leave 5+ days empty to see the gap warning.
   - "Show best times" switches on once a channel has enough results.
   - Posts with a tag get a coloured edge, and the categories legend appears.
8. **Research:** Generate text in Upload & Schedule. In Step 2, open "What the AI researched" to see hashtags with scores, hooks, angles and what to avoid. The caption uses them.
9. **Approvals:**
   - In Upload & Schedule Step 2, tick "Send for approval before posting" and schedule. The toast says "Sent N posts for approval", and the calendar chip says "In review".
   - Open Approvals and click the card. The panel shows the preview, comments and "Assign to".
   - Request changes with a note: the card moves to the "Changes requested" column and a notification arrives.
   - Approve: the card moves to "Approved → scheduled" and the posts are scheduled.
   - Edit an approved post in the calendar: it goes back to "In review".
   - If a post is still unapproved when its time passes, it is held: the card says "Held" and you get one notification.
