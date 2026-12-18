# Screens

Each screen has a picture in `screens/img/` and its mockup source in
`screens/source/`. The picture is the target; the text below says what each
part does. Sample data in the mockups (brands, numbers, captions) is only an
example. Phase numbers refer to [phases.md](phases.md).

## 00 · Sidebar (all screens)

![sidebar](screens/img/00-sidebar.png) · source: `Nav.dc.html`

Logo at the top, then Calendar, Upload & Schedule, Approvals, Compare,
Insights. The user's avatar sits at the bottom and opens Settings and logout.
The active item is highlighted. Phase 1.

## 01 · Smart calendar (home)

![calendar](screens/img/01-calendar.png) · source: `Main.dc.html`

- Header: page title, workspace name, timezone (IST).
- Left panel: **Upload & Schedule** button, connected channels with their
  platform icons, **This week's goals** (posts per platform with progress
  bars), **Content categories** (colour legend).
- Toolbar: Day / Week / Month, date range, Today, **Show best times** toggle,
  status filter, customer filter.
- Warning strips above the grid: gaps ("No LinkedIn post since 9 Dec (5
  days). Schedule one") and crowding ("3 Instagram posts within 2 hours on
  Thu. Spread them out?").
- Grid: days × morning / afternoon / evening. Each post card shows platform
  icons, time, title, and a status chip (Published, Scheduled, In review,
  Approved, Changes requested, Draft). Dashed pink boxes are suggested slots
  ("Best time · IG 7:30 PM, Reach +38%"). Coloured left edge = content
  category. Clicking an empty slot opens Upload & Schedule at that time
  (already built).

Phase 7 (the existing calendar stays until then).

## 02 · Upload & Schedule, step 1: upload and brief

![upload and brief](screens/img/02-upload-brief.png) · source: `QuickSchedule.dc.html`

- Step bar at the top right: 1 Upload & brief · 2 AI text · 3 Preview · 4 Schedule.
- Left, **Your ready-made content**: media preview with file name, length,
  size, resolution, aspect ratio; "Audio transcribed (Hinglish, 112 words)";
  Replace; Pick cover frame. Hint: "Drop a video, reel, image or carousel here,
  or choose from Media library".
- **Format check per platform**: green ticks for platforms the format fits,
  a warning where it doesn't (e.g. vertical video shows smaller in LinkedIn
  and X feeds), and length versus each platform's limit.
- Right, **Tell the AI about it**: "What is this post about?" (free text),
  Niche, Audience, Language, Call to action, Tone (Friendly, Professional,
  Funny, Bold, Use my brand voice), Must include (optional).
- **Post to**: channel avatars to select; "Put Instagram hashtags in the first
  comment" checkbox.
- Footer: "AI uses: your brief + video transcript + each platform's limits",
  **Save as Draft**, **Generate for N platforms**.

Phase 2.

## 03 · Upload & Schedule, step 2: AI text per platform

![ai text](screens/img/03-ai-text.png) · source: `AiCaptions.dc.html`

- Summary bar: media thumbnail, file name, one-line brief, **Edit brief**.
- **Instructions for all platforms**: a text box ("Tell the AI how you want
  every text written, then regenerate") with **Regenerate all**; saved rules as
  chips with × to remove.
- One card per channel (Instagram Reel, YouTube Short, LinkedIn, Facebook Reel,
  X shown):
  - name and account, character count vs limit (green when within, amber near
    it), "All fields fit" for multi-field platforms;
  - fields, edited in place: caption; for YouTube, Title (n/100) and
    Description (n/5,000);
  - hashtags as chips ("→ first comment · 5/5 max · click × to remove, + to
    add");
  - "Tell AI how to change this, e.g. 'start with a question'" + **Apply**;
  - "Save as a rule for future <platform> captions" checkbox; when saved, the
    rules for that platform and field appear as chips.
- **When to post**: "Same time for all" with the date and time, or "Each
  platform at its best time" listing a time per platform. "Send for approval
  before posting" checkbox.
- Footer: **Back**, **Preview all**, **Schedule**.

Phase 2 (the current version already does most of the card logic).

## 04 · Preview: laptop view

![laptop preview](screens/img/04-preview-laptop.png) · source: `PreviewDesktop.dc.html`

- Header: "Preview on every platform", toggle **Laptop / Phone / Side by
  side**, **Light / Dark feed**.
- A browser-window frame per channel showing the post as it looks in that
  platform's web feed (Instagram web, YouTube Shorts on desktop, LinkedIn
  feed, Facebook Page feed, X timeline), each with **Full screen**.
- Under each: a check result, green ("Hook fits before 'more' (first 125
  characters)", "Title shows in full (58 characters)", "Looks good") or amber
  ("Vertical video shows with black side bars. Use a 1:1 copy?", "268/280
  characters: no room for a link").
- **Checks before scheduling** panel summarising all channels; clicking a
  preview opens that platform's text to edit.
- Footer: **Edit text**, **Add to calendar**.

Phase 3.

## 05a · Preview: phone view

![phone preview](screens/img/05a-preview-phone.png) · source: `PreviewMobile.dc.html`

Same header with Phone selected. A phone frame per channel (Instagram Reel,
YouTube Short, LinkedIn app, Facebook Reel, X app) with the app's overlay:
account, caption cut at "more", side action buttons. Checks under each, e.g.
"Hook visible above 'more'", "Title fits in 2 lines", "Bottom 20% is covered
by caption. Keep text in the video above it." Note in the footer: phone frames
are approximate. Phase 3.

## 05b · Preview: side by side

![side by side](screens/img/05b-preview-side-by-side.png) · source: `PreviewSideBySide.dc.html`

One card per channel with the web view and the phone view next to each other,
labelled Web and Phone, one combined check under each ("Hook fits before
'more' on both", "Web: vertical video gets black side bars"). Full screen per
channel. Footer: **Edit text**, **Schedule**. Phase 3.

## 05c · Preview: one platform, full screen

![one platform](screens/img/05c-preview-one-platform.png) · source: `PreviewFocus.dc.html`

- Header: **← All platforms**, the platform and view ("Instagram Reel ·
  Phone"), **Phone / Web** toggle.
- Tabs for every selected channel.
- Centre: the large preview.
- Right, **Fix it right here**: the channel's text, editable; "Tell AI how to
  change this…" + **Apply**; **Checks** list updating as the text changes.

Phase 3.

## 06 · Compare platforms

![compare](screens/img/06-compare.png) · source: `Compare.dc.html`

- Header: time window **After 1h / 24h / 7 days**, **Last 30 days** filter.
- Left: "Content posted to many platforms", each with date and number of
  platforms; the selected one highlighted.
- Stat tiles: Total views (vs your average), Most views (platform, share of
  views), Best engagement rate (platform), New followers (across platforms).
- Table: platform, views, likes, comments, shares, saves, engagement rate,
  vs your average (green up / red down).
- "Engagement rate by platform" bar chart; "What this tells you" with two or
  three plain sentences and a link to Insights. Note: each platform counts
  views differently; X stats are read only at 1 h, 24 h and 7 days because X charges per read.

Phase 5.

## 07 · Insights (feedback loop)

![insights](screens/img/07-insights.png) · source: `Insights.dc.html`

- Header: niche filter; "Learning from 42 posts" with counts per platform;
  "Advice shows once a platform has 15+ posts".
- **What's working**: cards per finding, with platform, the finding, what it
  is based on, and a switch "AI uses this when writing captions" (or "Not used
  by AI yet (needs 15 posts)").
- **Best time to post**: heatmap, days × morning/noon/afternoon/evening/night,
  per platform; a line explaining the strongest slots, which feed the
  calendar's suggested slots.
- **AI caption memory**: the user's top captions shown to the AI as style
  examples, each with its platform and result and an on/off switch.

Phase 6.

## 08 · Approvals (optional)

![approvals](screens/img/08-approvals.png) · source: `Approvals.dc.html`

- Header note: "Optional: only if a team or clients approve posts";
  "Assigned to me" filter.
- Columns: Draft, In review, Changes requested, Approved → scheduled, each
  card with title, platforms, time, author or approver, and a due warning
  ("Needs approval within 1 day 6h").
- Rules line: only approved posts get published; if not approved by its time
  it's held and the owner is notified; editing an approved post sends it back
  to review.
- Review panel: platform tabs, the preview, the caption with comments
  highlighted, the comment thread, "Add a comment", **Request changes**,
  **Approve**.

Phase 9.
