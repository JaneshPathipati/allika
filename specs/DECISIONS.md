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
