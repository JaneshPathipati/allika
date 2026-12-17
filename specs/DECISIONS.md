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
