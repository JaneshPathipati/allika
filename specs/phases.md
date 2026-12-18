# Build phases

Build all phases in order, in one run, on the `build-all-phases` branch. Each
phase must be complete before the next starts: checks pass, it works in the
browser, it is committed and pushed. Don't stop between phases; record any
decision you had to make in `specs/DECISIONS.md`. At the very end, write
`specs/BUILD_REPORT.md`: per phase, what was built, what was tested, what
needs platform keys or approvals to test for real, and known gaps.

Some features need real platform data or keys that may not exist yet
(analytics, best times, research). Build them fully against the real APIs and
existing data; where there is no data, show a clear empty state, never fake
numbers.

Every phase:

- Matches the mockup in `screens/img/` for the screens it touches.
- Passes the type checks in `CLAUDE.md` with no new errors.
- Works end to end in the browser on `localhost:4200` (say what you tested).
- Changes the database only by editing `schema.prisma` (Prisma only, applied
  with `pnpm run prisma-db-push`).

## Phase 0: done

Already on `main`:

- Postiz trimmed to the decided features and the 10 channels.
- Upload & Schedule, first version: brief form → AI text per channel (edit,
  "tell AI", regenerate, save as rule) → opens Postiz's post editor prefilled
  for preview and scheduling. Code map in `UPLOAD_AND_SCHEDULE.md`.
- AI runs on Claude (`claude.service.ts`), transcripts on Deepgram (optional).
- Tables: `CaptionGeneration`, `CaptionDraft`, `CaptionSignal`, `AiRule`.
- Rules API (`/captions/rules`), no UI yet.

## Phase 1: Allika branding and cleanup

- Replace Postiz's name and logo with Allika everywhere a user sees them:
  page titles, sidebar logo, auth pages, emails, favicon. A simple text logo
  is fine until there is a real one.
- Auth pages: replace the right-hand panel ("20,000+ entrepreneurs" and the
  testimonials) with a short description of Allika. Point the Terms and
  Privacy links to `https://janeshpathipati.github.io/allika/terms.html` and
  `/privacy.html`.
- Show "Continue with Google" only when the Google client ID is configured.
- Sidebar as in `screens/img/00-sidebar.png`: Calendar, Upload & Schedule,
  Approvals, Compare, Insights. Add each item when its phase lands; Upload &
  Schedule opens the flow. Settings opens from the avatar at the bottom.
  Per-channel analytics (Postiz's existing page) moves under Insights as a
  "Channels" tab in phase 6; until then keep its current sidebar link.
- Remove remaining Postiz links (docs, Discord, GitHub stars, "powered by").

Done when: no screen a user can reach shows the word Postiz or its logo, and
sign-up, login and logout still work.

## Phase 2: Upload & Schedule as Allika's own flow

Screens 02 and 03. One page (not a small modal) with a 4-step bar:
Upload & brief → AI text → Preview → Schedule.

- Step 1 (02-upload-brief): upload area with file details, "Pick cover frame"
  for videos, audio transcription status, a format check per platform (e.g.
  9:16 fits Reels/Shorts; LinkedIn and X show vertical video small, offer a
  1:1 copy as a later improvement, just warn for now), length check per
  platform. Brief fields as in the mockup. Channel picker. "Put Instagram
  hashtags in the first comment" option.
- Step 2 (03-ai-text): "Instructions for all platforms" box with Regenerate
  all, and the saved rules as removable chips. A card per channel: count
  against the limit, the editable fields (YouTube: title and description;
  others: caption), hashtags as removable chips with the cap shown, "Tell AI
  how to change this" + Apply, "Save as a rule" checkbox, and the rules that
  apply to that channel. "When to post": same time for all, or each platform
  at its best time (use the calendar's existing best-time data if any, else a
  sensible default per platform), and "Send for approval before posting"
  (stored now, used in phase 9).
- Step 3 links to phase 3's previews; until then, show Postiz's existing
  per-provider previews.
- Step 4 schedules through the existing posts service: one post group, one
  post per channel with its own text and settings, the same way Postiz's
  editor saves. Then go to the calendar showing the new posts.
- Keep logging every draft, instruction, regenerate and final text
  (`CaptionSignal`).

Done when: a video uploaded with a brief ends up as scheduled posts with
different text per channel, created without opening Postiz's old editor,
and edits are logged.

## Phase 3: Previews

Screens 04, 05a, 05b, 05c.

- Laptop view: each channel's web feed look. Phone view: each channel's app
  look. Side by side: web and phone per channel. One platform full screen:
  pick a channel, switch Phone/Web, edit its text on the right with "Tell AI"
  and see checks update live.
- Light/dark feed toggle.
- Checks per channel, shown under each preview: hook visible before "more",
  character count vs limit, title fits, vertical video shown with side bars on
  web feeds, caption covering the bottom of a reel on phones, hashtags count.
- Platform-specific look and checks belong to each provider's own preview
  code (Postiz already has per-provider preview components under
  `apps/frontend/src/components/new-launch/providers/`); the preview pages
  stay generic.

Done when: all four views render for all 10 channels, with real text and
media, and editing in the full-screen view updates the post.

## Phase 4: AI rules and memory

See [caption-engine.md](caption-engine.md), "Memory".

- Settings → AI rules: list every rule with source (typed / learned),
  platform, field, evidence, on/off switch, edit and delete.
- Settings → Brand profile: products, audience, languages, banned words,
  links, handles. Always sent to the writer.
- Past posts as examples: when a post is published, keep its final text per
  channel; give the writer the 2 or 3 most recent well-performing ones for
  that channel and niche (no vector search yet).
- Learning job: a new Temporal workflow that runs after a post is scheduled
  and nightly. It reads unprocessed `CaptionSignal`s, asks Claude what
  preference explains each edit, and adds or strengthens rules as
  "suggested". Suggested rules show in Settings with Accept / Dismiss;
  a rule seen in 3 posts can become active.
- Edit-distance metric per user and channel (how much they changed the AI's
  text), shown in Insights later.

Done when: an instruction saved as a rule changes the next generation; three
similar hand edits produce a suggested rule.

## Phase 5: Compare

Screen 06. One piece of content posted to several platforms, compared:

- Left: list of content (post groups) posted to 2+ platforms.
- Top: total views, platform with most views, best engagement rate, new
  followers. Time range: after 1h, 24h, 7 days; last 30 days filter.
- Table per platform: views, likes, comments, shares, saves, engagement rate,
  vs your average. Bar chart of engagement rate. A short "What this tells you"
  summary written by Claude from the numbers.
- Uses Postiz's per-post analytics (`postAnalytics` in each provider) and the
  post group link. Store snapshots so numbers can be compared over time;
  X charges per read, so read X only at the 1 h, 24 h and 7 days checkpoints.

Done when: a post group published to 3 channels shows real numbers per channel.

## Phase 6: Insights

Screen 07.

- "What's working": findings from the user's own posts (e.g. "a question in
  the first line gets 1.8x more comments"), each with the evidence count and a
  switch "AI uses this when writing captions" (switching it on adds a rule).
  Only show a platform's findings once it has 15+ posts.
- Best time to post heatmap per platform (day × time of day).
- "AI caption memory": the user's top captions used as examples, each with an
  on/off switch.
- A "Channels" tab holding Postiz's existing per-channel analytics.

## Phase 7: Smart calendar

Screen 01.

- Suggested slots from past results (dashed boxes: "Best time · IG 7:30 PM,
  reach +38%"), toggle "Show best times".
- Warnings above the week: gaps ("no LinkedIn post since 9 Dec"), crowding
  ("3 Instagram posts within 2 hours").
- Status chip on each post (draft, in review, changes requested, approved,
  scheduled, published) and a coloured edge for content category.
- Left panel: weekly goals per platform with progress, content categories.

## Phase 8: Research agent

See [caption-engine.md](caption-engine.md), "Research". Web search and YouTube
search first, cached per niche for 12 hours; hashtag scores; a short research
brief passed to the writer. Instagram hashtag search only after Meta approval.

## Phase 9: Approvals (build last)

Screen 08. Board with Draft, In review, Changes requested, Approved →
scheduled. Review panel with per-platform preview, comments (reuse Postiz's
preview comments), Request changes / Approve. Posts needing approval are held
until approved; editing an approved post sends it back to review; notify when a
post misses its time because it wasn't approved.
