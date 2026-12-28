# Decisions

Decisions made while building, newest first: date, phase, question, choice, why.

## 2026-12-17 · Phase 1 · Which setting means "Google client ID is configured"?

Google login uses the same OAuth client as YouTube (`YOUTUBE_CLIENT_ID` and
`YOUTUBE_CLIENT_SECRET` in `apps/backend/src/services/auth/providers/google.provider.ts`).
The "Continue with Google" button and its "or" divider show only when both
are set. Why: that is the client the login actually uses; a separate variable
would let the button show while login fails.

## 2026-12-17 · Phase 1 · The digest email subject says "[Postiz]" inside a workflow on main

Workflows on `main` must not change, so `digestEmailWorkflowV3` is a copy
with "[Allika]" in the subject, and the notification service now starts V3
(new workflow id prefix `digest_email_workflow_v3_`). V2 stays registered
so any running V2 workflow finishes. Why: CLAUDE.md's Temporal rules.

## 2026-12-17 · Phase 1 · Where does "Upload & Schedule" in the sidebar go before phase 2?

It opens the calendar with `?upload=1`, which opens the existing Upload &
Schedule flow once the channels are loaded. Phase 2 turns it into its own
page. Why: the phase 0 flow needs the calendar's channels.

## 2026-12-17 · Phase 1 · Settings in the sidebar

Settings and logout moved into a menu on the avatar at the bottom of the
sidebar (initials of the user's name, else email). The settings page itself
keeps its logout link. Postiz's unused testimonial components and Postiz
logo/favicon files were deleted; the favicon is `allika.svg`.

## 2026-12-17 · Phase 2 · One piece of content per post, picked from the media box

Upload & Schedule takes one video or image. Uploading and picking use the
existing media box (it already uploads, lists earlier uploads and handles
large files), so the page has no drag-and-drop area of its own. Why: the
simplest option that covers "upload once" without a second uploader.

## 2026-12-17 · Phase 2 · When the transcript appears

The video is transcribed when "Generate" is pressed (the caption engine
already does it then); step 1 says so, step 2 shows the result. Why:
transcribing on pick would call Deepgram for videos the user then replaces.

## 2026-12-17 · Phase 2 · Save as Draft before any text exists

"Save as Draft" in step 1 creates a draft post per selected channel, with
the brief as its text and the media attached, at the next free slot, then
opens the calendar on that week. Why: a draft in the calendar is where the
user finishes posts today; no new draft store needed.

## 2026-12-17 · Phase 2 · "Each platform at its best time" before there is data

Until phase 6/7 learn the user's own best times, each provider gives its
usual peak hours (`captionGuidelines().postingTimes`, in the user's time
zone) and the next of those times is proposed, editable per channel. The
page says where the times come from. Why: no fake numbers, but a useful
default.

## 2026-12-17 · Phase 2 · Removing a rule chip

The × on a rule chip turns the rule off (status `off`), it does not delete
it; Settings → AI rules (phase 4) can turn it back on or delete it. Why: a
mis-click should not lose a learned rule.

## 2026-12-17 · Phase 2 · Linking AI text to the scheduled post

When posts are scheduled, each caption draft stores the id of the post it
became (`CaptionDraft.postId`), and the generation stores the posting mode
and whether it needs approval. A post group was not used: groups change
when a post is edited. Why: phases 4–6 compare results with what the AI
wrote, per post.

## 2026-12-17 · Phase 2 · "Use my brand voice" tone

The tone chip "Use my brand voice" asks the AI for the creator's own voice;
until phase 4 adds the brand profile, that comes from the saved rules and
the brief only.

## 2026-12-17 · Phase 2 · Step 3 preview

Step 3 shows each channel's post (media, text, first comment) in a plain
card. Phase 3 replaces it with platform-styled previews.

## 2026-12-17 · Phase 3 · Where the platform previews live

The existing previews in `new-launch/providers/*/…preview.tsx` read the
post editor's store, so they cannot draw a post from Upload & Schedule.
Each provider folder gets a `*.feed.preview.tsx` with its web look, phone
look and checks; `providers/feed-preview/` holds the shared frames, media
box and checks, and `feed.previews.ts` maps provider identifiers to them,
like `show.all.providers.tsx` does. The preview pages only use that map.

## 2026-12-17 · Phase 3 · Feed colours

Inside the browser and phone frames the previews use the platforms' own
light and dark feed colours (white, near-black, greys), not the app's
tokens: they imitate those apps. Everything around the frames uses tokens.

## 2026-12-17 · Phase 3 · Which checks run where

Hook before "more" uses the provider's `visibleCharacters` (Instagram and
Facebook 125, LinkedIn 140, Google 80 when not set). "Vertical video gets
side bars" runs on web feeds that show video wide (LinkedIn); "caption
covers the bottom" runs on full-screen phone players (Reels, Shorts). X
warns when fewer than 24 characters are left (no room for a link). Phone
frames are approximate; the page says so.

## 2026-12-17 · Phase 3 · Testing channels that are not connected

Only Instagram is connected on the build machine. The other nine previews
were checked by rendering the Instagram draft through every provider's
preview with a temporary local change that was not committed.

## 2026-12-17 · Phase 4 · How learned rules are scoped and promoted

Claude explains each edit (a "final" text that differs from the draft, or a
"Tell AI" instruction) as 0–3 rules, each scoped to one platform or all, and
to one field or any. It then compares each rule with the existing rules of
the same scope and picks add, strengthen (evidence +1), rewrite (a learned
rule only; typed rules keep the user's words) or retire. A learned rule
starts as "suggested" and appears in Settings → AI rules with Accept and
Dismiss. It becomes active on Accept, or by itself when it has been seen in 3
posts (evidence 3), as caption-engine.md's open questions answer ("yes, or 3
repeats"). So the third similar edit turns a suggestion into an active rule.
Dismiss deletes the rule (soft delete).

## 2026-12-17 · Phase 4 · Decay through contradiction

When Claude says a new rule contradicts a learned rule ("retire"), the old
rule loses 0.4 confidence and the new one is added as suggested. At under
0.5 the old rule is switched off and points to its replacement
(`supersededById`). Typed rules are never weakened by the learning job.

## 2026-12-17 · Phase 4 · Examples before metrics exist

PostExample rows are made from published posts written with Upload &
Schedule (linked through CaptionDraft.postId), with the text as published.
The writer gets up to 3: same niche first, then the best 7-day engagement
(`metrics7d.engagementRate`, filled in Phase 5), then the newest. Until
Phase 5 they are ranked by niche and date.

## 2026-12-17 · Phase 4 · When the learning job runs

After every schedule (signal-with-start on `captionLearningWorkflow`, one
per workspace, so edits that arrive during a run get another round) and
nightly at 02:00 IST (`captionLearningNightlyWorkflow`, started with the
other infinite workflows when RUN_CRON is set). Settings → AI rules also
has "Learn from my edits now". Both are new workflows; no existing workflow
or activity changed.

## 2026-12-17 · Phase 4 · Edit distance

Every scheduled draft logs a "final" signal with a word-level edit distance
(0 = untouched, 1 = all new) over title, text and hashtags, even when nothing
changed. `GET /captions/edit-distance` returns the weekly average per
platform. The chart for it belongs to Insights (Phase 6); this phase only
records and serves it.

## 2026-12-17 · Phase 5 · What "a post group" is

In this fork each channel's post gets its own `Post.group`; posts created
together for several channels share `Post.batchId`. Compare groups posts by
`batchId` (falling back to `group` for posts made one at a time) and lists a
batch when it was published to 2+ different channels.

## 2026-12-17 · Phase 5 · When numbers are read

A new hourly Temporal workflow (`postMetricsWorkflow`, started with the other
infinite workflows when RUN_CRON is set) reads every published post of the
last 30 days that is due, at most 200 reads per run, one after another:

- at 1–3 h, 24–36 h and 7–8 days after publishing, the first reading in each
  window is kept as that age's numbers (`PostMetricSnapshot.ageBucket`);
- otherwise "latest" is refreshed every hour while the post is under 2 days
  old, every 6 h until 8 days, then daily.

A provider that charges per read sets `metricsCheckpointsOnly`: it is read
only in the three age windows (plus once for a post older than 8 days that
has no numbers at all), never refreshed in between. X sets it, so an X post
costs about 3 reads ($0.015) instead of about 33. An empty answer from such
a provider is still stored, so a deleted or private post is not paid for
again every hour. Opening content in Compare reads the posts that
have no numbers at all yet, once, so the page works without the job. If an
age window was missed, the table shows the latest numbers and says so
("Latest numbers, …"), and Claude is told the same.

## 2026-12-17 · Phase 5 · Which platform numbers count as what

Each provider maps its own `postAnalytics` labels to views, likes, comments,
shares, saves and follows (`postMetricLabels`). Facebook views are its
"Impressions" (unique media views) and likes its "Reactions"; LinkedIn Page
and Pinterest views are impressions; Threads and X replies count as comments.
Google Business Profile and the LinkedIn profile report no post numbers and
show "This platform does not report post numbers". Engagement rate is
(likes + comments + shares + saves) / views over the metrics the platform
reports.

## 2026-12-17 · Phase 5 · "vs your average" and "New followers"

"vs your average" compares a post with the same channel's posts at the same
age over the last 90 days, other content only, once there are 3 of them;
before that it shows "—" and "Your average shows after 3 posts". "New
followers" sums the follows a platform attributes to the post; only Instagram
reports this today, so the tile says how many platforms it covers, or "Not
reported per post by these platforms". No account-level follower deltas are
guessed.

## 2026-12-17 · Phase 5 · The summary

"What this tells you" is written by Claude from the table only (no other
data), in 2–3 sentences, and cached for 7 days per set of numbers so
reloading the page does not call Claude again. It is not shown until at least
one platform has numbers.

## 2026-12-17 · Phase 5 · Testing without published posts

The build account has one channel (Instagram) and no published posts, and
nothing was published to it. The real empty state was checked; the table,
tiles, averages, windows and summary were checked with temporary published
posts and snapshots inserted into the local database and deleted afterwards.
The platform reads themselves (`checkPostAnalytics` + label mapping) run
for real once a post is published.

## 2026-12-17 · Phase 6 · Early signals before 15 posts

phases.md says a platform's findings show only at 15+ posts; the Insights
mockup shows an "early signal" card with 6 posts and a switch reading "Not
used by AI yet (needs 15 posts)". I followed the mockup: findings appear from
5 posts with numbers, marked "Early signal: only N posts so far", and their
switch stays locked until 15. Only then can a finding reach the AI.

## 2026-12-17 · Phase 6 · Which findings are computed

Three kinds, from the user's own latest numbers over the last 180 days, per
platform: a question in the first line vs comments; hashtags used on 2+ posts
vs the platform's average engagement rate; text length (under 100, 100–300,
over 300 characters) vs engagement rate. A finding shows only when both sides
have 3+ posts and the difference is at least 20%. Rates need 10+ views.
Switching a finding on creates an active AI rule (source "insight", linked by
`AiRule.insightKey`, shown as "From Insights" in Settings → AI rules);
switching it off turns that rule off. Sentences are built on the page from
the numbers, so they go through translation.

## 2026-12-17 · Phase 6 · Best time heatmap

Days × morning (6–11), noon (11–14), afternoon (14–17), evening (17–21) and
night (21–6, counted with the day before), in the viewer's browser timezone
(IST by default), coloured by average views. A platform shows from 3 posts
with views. The two strongest cells with 2+ posts are named with their usual
time; from 15 posts they become the calendar's suggested slots (Phase 7).

## 2026-12-17 · Phase 6 · AI caption memory and Channels

Caption memory lists the PostExamples of Phase 4 (published Upload &
Schedule captions), best engagement first, top 6, each with a switch
(`PostExample.disabled`); a switched-off caption is never given to the
writer. The Channels tab holds Postiz's per-channel analytics unchanged;
the sidebar's Analytics item became Insights and /analytics redirects to
/insights?tab=channels.

## 2026-12-17 · Phase 6 · Testing

Checked with temporary posts and snapshots in the local database (18
Instagram posts), deleted afterwards; the real account shows the empty state.

## 2026-12-17 · Phase 7 · Calendar grid

The mockup groups each day into morning / afternoon / evening; the existing
calendar (drag and drop, "Date passed", now line, click an empty slot to
open Upload & Schedule) is hourly. I kept the hourly grid and added the
mockup's parts on top of it, so nothing that already works is lost.

## 2026-12-17 · Phase 7 · Suggested slots

From Insights' strongest slots per platform (same rules as Phase 6: a cell
needs 2+ posts, the platform 15+ posts with views), in the user's timezone.
A dashed box sits in the hour of the slot's usual time on that weekday,
future cells only: "Best time · <channel> 19:30 · reach +34%", where reach
is the slot's average views against the platform's average. "Show best
times" is remembered in a cookie and greyed out, with a tooltip, until there
is data. Shown in the week view only.

## 2026-12-17 · Phase 7 · Warnings and goals

Gap: a channel whose latest post (scheduled ones included) is 5+ days old;
a channel that never had a post is new, not quiet, so it gets no warning.
Crowded: 3+ posts on one channel within 2 hours in the shown period. Goals
are posts per week per channel (PostingGoal), counted Monday–Sunday in the
user's timezone; drafts and scheduled posts count, failed ones don't, since
a goal is about planning the week.

## 2026-12-17 · Phase 7 · Status chips and categories

Each card shows a status chip from the post's state (Draft, Scheduled,
Published, Failed); In review / Changes requested / Approved arrive with
Approvals in Phase 9 through the same chip. Content categories are the
existing post tags: the left panel lists them with their colour, and a
tagged post gets a coloured left edge.

## 2026-12-17 · Phase 8 · How research runs

Research runs on every "Generate", in parallel with loading the AI rules,
and is best-effort: if every source fails, the text is written without it.
The query plan (5–10 queries from the topic, key points, products, niche,
month, region India) is built in code, not by another Claude call. All
queries go to one Claude call with the web search tool, capped at 4 searches
(the spec's "3–5 per post"), located in India / Asia/Kolkata, with a 60 s
budget. A second Claude call turns web notes, YouTube results and the user's
own hashtag results into candidates, hooks, angles and warnings.

## 2026-12-17 · Phase 8 · Caching

ResearchCache holds each source's answer by (source, query, region) for 12
hours; expired rows are cleared when hashtag stats are rebuilt. The finished
brief is also kept in Redis for 12 hours (hot key by workspace, niche, topic,
key points and platforms), so regenerating the same content costs no searches.
The brief is stored with the generation, so refine and regenerate reuse it.

## 2026-12-17 · Phase 8 · YouTube and Instagram sources

YouTube search uses the YouTube Data API with a server key in
YOUTUBE_API_KEY (search.list for the top videos of the last 30 days in India,
then videos.list for tags and views; 2 queries a post, about 202 quota
units). Without the key the source is skipped. Instagram Hashtag Search is not
built: it needs Meta App Review (phases.md). Allika's anonymised cross-user
data is not used: there is no consent flow yet, so only the workspace's own
results are.

## 2026-12-17 · Phase 8 · Hashtag scores

score = 0.45 relevance (from Claude) + 0.2 recent activity (the tag appears in
this run's web or YouTube results) + 0.15 size (niche 1, medium 0.8, broad
0.3) + 0.2 own results (0.5 + the tag's lift over the workspace's average
engagement rate, from HashtagStat; 0.5 when unknown). Tags named under
warnings are dropped; the top 15 go to the writer with their reasons.
HashtagStat is rebuilt per workspace from the 7-day numbers of published
posts at most every 12 hours, when research runs.

## 2026-12-17 · Phase 8 · Showing it

Step 2 (AI text) gets a folded "What the AI researched" panel: hashtag ideas
with scores (the reason on hover), hooks, timely angles and what to avoid,
and the sources used. Not in the mockup; added so the user can see why the
writer chose its hashtags.

## 2026-12-17 · Phase 9 (Approvals)

- **What "Draft" means on the board.** Content sent for approval can be taken back by its author ("Move back to draft") and sent again ("Send for review"). Its posts stay drafts in both stages; only Approve schedules them. Why: simplest stage that fits the four mockup columns without a second "submit" flow.
- **How content is identified.** An approval belongs to the posts' `batchId` (shared by every channel of one upload), found from any one of its posts (`POST /approvals {postId}`), because the post `group` is not kept when posts are saved.
- **Upload & Schedule.** With "Send for approval before posting" ticked, posts are saved as drafts and sent for approval in the same step; nothing can publish before approval.
- **Edits.** Editing approved content, or content with changes requested, sends it back to "In review" and its posts back to drafts.
- **Late posts.** A post still waiting when its time passes is held (it is a draft, so nothing publishes); the team gets one in-app notification. A new hourly orchestrator workflow (`approvalsHeldWorkflow`) checks all workspaces; the board also checks when opened. Approving a post whose time already passed does not schedule it; the reviewer is told to pick a new time.
- **Reviewer.** Optional "Assign to" any team member; empty means anyone can review. The board shows "All" by default with "Assigned to me" as a filter.

## 2026-12-21 · After phase 9 (login, channels, uploads)

- **Login cookie domain.** The auth cookie is now set on the app's own host (`allika.centralindia.cloudapp.azure.com`, `localhost`) instead of the registrable domain. On the Azure address the old rule produced `.azure.com`, which would send the login cookie to every azure.com site. The frontend and API share one host in every setup Allika uses. Logout and an expired session also clear the old parent-domain cookie so no earlier session survives.
- **Forgot password without email.** When no email provider (or sender) is configured, `/auth/forgot` returns `emailNotSetUp` and the page says no email was sent, instead of claiming one was. Email is configured with the existing providers; Gmail works through `nodemailer` with an App Password (documented in `deploy/azure/.env.example`). Google sign-in already exists and shows once `YOUTUBE_CLIENT_ID`/`SECRET` are set.
- **Settings → Channels.** A new tab lists the workspace's connected accounts with their state (Connected, Needs reconnecting, Paused) and Reconnect, Pause/Turn on and Disconnect, reusing the existing integration endpoints. Disconnect warns that the channel's scheduled posts are deleted, as the calendar's delete already does.
- **Video uploads.** `.mov` (QuickTime) and `.m4v` are accepted and stored as `.mp4`: they are the same container family, every channel reads the file itself, and every provider recognises a video by its `.mp4` path. Bucket (multipart) uploads keep their earlier rule. With local storage and no `UPLOAD_DIRECTORY`, uploads now fail with a clear message instead of writing into a folder named "undefined", and the file route answers 404 instead of crashing.
- **Video preview.** The Upload & Schedule preview shows the whole frame (no crop) and loads the first frame.

## 2026-12-22 · After phase 9 (scheduling later today, one Instagram tile)

- **Scheduling later today.** Question: a post made in the morning for the
  evening of the same day could land on a passed time or not be offered.
  Chose: a month-view click on today starts at the next whole hour (not a
  random hour); the day view lists every whole hour as a slot next to the
  posting times; the time field won't go before now, and Schedule refuses a
  time that has already passed. Why: any time from now on should be
  schedulable, a passed one never.
- **One Instagram tile.** Question: Add Channel showed "Instagram (Facebook
  Business)" and "Instagram (Standalone)". Chose: providers can say they
  aren't configured (`isConfigured()`, generic); the Instagram-login one is
  hidden until `INSTAGRAM_APP_ID` and `INSTAGRAM_APP_SECRET` are set, and the
  Meta one is just "Instagram". Why: our Meta app already reaches the
  Instagram accounts linked to the Pages; the second tile only confused.

## 2026-12-22 · After phase 9 (post types, slow writing, week view)

- **Post type.** Providers can list fixed post types (`postTypes`, generic);
  Instagram and Facebook offer Post or Story in the AI text step. An
  Instagram video post goes out as a Reel; YouTube makes a Short from a
  vertical video itself, so it has no choice.
- **Writing timed out.** The in-container nginx cut `/api/` requests at 60
  seconds while writing (content card, research with web search, one call per
  platform) took longer. Chose: 300-second proxy timeout, and research is
  skipped after 25 seconds (it was already optional).
- **Week view opens on now.** It opened at 0:00, so today's later posts were
  out of view; it now scrolls to the current hour when the week has today.

## 2026-12-22 · After phase 9 (YouTube thumbnail)

- **A rejected thumbnail doesn't fail a YouTube post.** Question: the video
  uploaded but YouTube refused the custom thumbnail (channel not
  phone-verified), and the post showed Failed. Chose: once the video exists,
  a thumbnail YouTube rejects is logged and the post is Published; YouTube
  uses a frame of its own. Token errors still retry. Why: the post is live.

## 2026-12-22 · Instagram through Meta Unified Login (`instagram-unified`)

- **Token lifetime.** The business system user token never expires: stored
  with `expiresIn` 999999999, the repository's default and the value the X
  provider uses for its non-expiring tokens. `noRefreshBeforeCall`, no
  `refreshCron`.
- **Refresh.** `refreshToken` can't know the account, so it checks the token
  still reads the business and still shares at least one account (a failed
  list doesn't count), returns the same token, and `reConnect` re-reads the
  account. A token that shares nothing fails the refresh → reconnect.
- **"Not a business account".** The Facebook-login provider maps it to a
  token refresh; for this provider a refresh can't fix it, so it fails the
  post with the message (`handleErrors` wrapper).
- **Graph version.** Uses `META_GRAPH_API_VERSION` (v25.0) like every other
  Meta provider, not the spec's example v26.0, to keep one version.
- **Paid partnership / Reels audio.** Shown by a provider flag
  (`facebookGraphFeatures`) sent with the channel list, replacing
  `identifier === 'instagram'` in the frontend. `audioSearch` is delegated;
  a refresh-type error there returns no audio instead of retrying.
- **Account picker.** Its own picker (texts for accounts shared in the login,
  not Facebook Pages); selection is `{ id }`.

## 2026-12-22 · YouTube visibility

- **Public, Unlisted or Private.** Question: a test video went out public
  with no way to choose. Chose: YouTube lists its visibility through the
  generic `postTypes` (key `type`, YouTube's `privacyStatus`), so the AI text
  step shows a "Visibility" choice; Public stays the default. The choice's
  label now comes from the provider (Instagram and Facebook still say "Post
  type").

## 2026-12-27 · LinkedIn profile channel without LinkedIn approval

- **Profile scopes.** The LinkedIn app "Allika" (Client ID 77ofvu9jw8x8bd,
  under the verified Utilitarian Labs page) has only the self-serve products
  Sign In with LinkedIn (OpenID Connect) and Share on LinkedIn. The `linkedin`
  channel now asks for `openid profile w_member_social` only; the Page scopes
  and `r_basicprofile` it asked for before can't be granted without the
  Community Management API, so the login failed. The vanity-name lookup
  (`/v2/me`, needs `r_basicprofile`) is dropped: the channel has no @handle.
  These apps get no refresh token; the 60-day token runs out and the channel
  asks to be reconnected.
- **Page channel keys.** LinkedIn grants the Community Management API only to
  an app of its own, so `linkedin-page` reads `LINKEDIN_PAGE_CLIENT_ID` /
  `LINKEDIN_PAGE_CLIENT_SECRET` and stays hidden (`isConfigured`) until they
  are set.

## 2026-12-28 · Auth · Passwords for Google accounts

- **Question:** Forgot password sent nothing to accounts made with Google, as they have no password. Should they get one?
- **Chosen:** Yes, at the owner's request. Forgot password sends any account a link; for a Google account the email is "Set a password for Allika". After it is set, the account signs in either way: Continue with Google, or email and password (login falls back to a non-email account that has a password). Sign-up still checks only email-and-password accounts.
- **Why:** The owner wants every account to have a password. Setting it ends that account's other sessions, the same as a reset.
