# Upload & Schedule (Allika)

Upload finished content once, describe it in a short brief, and the AI writes
text for every selected channel, within each platform's limits. The text then
opens in Postiz's normal editor for preview and scheduling.

## What is in this version

- **Upload & Schedule button** replaces "Create Post" (and the AI post
  generator) in the Channels panel.
- **Step 1, upload and brief:** pick or upload a video or image from the media
  library, write what it is about, niche, language, call to action and tone,
  and pick the channels.
- **Step 2, AI text per channel:** a card per channel with:
  - the text, editable directly, with a live character count against the
    platform's limit
  - hashtags you can remove or add, capped per platform (Instagram 5)
  - title and tags for platforms that have them (YouTube)
  - "Tell AI how to change this": rewrites only that channel as asked
  - "Save as a rule": keeps the instruction for future posts on that platform
  - Regenerate for a fresh take
- **Step 3, preview and schedule:** opens Postiz's editor with every channel
  already filled with its own text, media and settings, using Postiz's
  existing previews, date picker and publishing.
- **Learning data:** every AI draft, instruction, regeneration and final
  hand edit is stored (`CaptionDraft`, `CaptionSignal`), ready for the
  learning job in phase 3.
- **Calendar slots:** clicking an empty time in the calendar opens Upload &
  Schedule with that time already chosen (`useOpenUploadSchedule(date)`).
  Without a date it picks the next free slot.
- **Sidebar:** Calendar, Analytics and Settings (team members). The Postiz
  features Allika doesn't use were deleted, see the README.

## Setup

1. Environment variables (in `.env`):
   - `ANTHROPIC_API_KEY`: required, Claude writes the content card and
     captions (`claude-sonnet-5-5` unless `CLAUDE_MODEL` is set).
   - `DEEPGRAM_API_KEY`: optional, transcribes the video's speech
     (`language=multi`, which handles Hinglish and other mixed speech).
     Without it, captions are written from the brief and the picture only.
2. Database: run `pnpm run prisma-db-push` to add the new tables
   (`CaptionGeneration`, `CaptionDraft`, `CaptionSignal`, `AiRule`).
3. Media must be reachable by a public URL (Postiz's normal upload setup) for
   transcription and the picture to be used.

## Where the code is

| Part | File |
| --- | --- |
| API | `apps/backend/src/api/routes/captions.controller.ts` |
| Logic | `libraries/nestjs-libraries/src/database/prisma/captions/caption.service.ts` |
| Database access | `libraries/nestjs-libraries/src/database/prisma/captions/caption.repository.ts` |
| AI prompts | `libraries/nestjs-libraries/src/claude/claude.service.ts` (`buildContentCard`, `writeCaption`) |
| Transcription | `libraries/nestjs-libraries/src/deepgram/deepgram.service.ts` (`transcribeMixedLanguageUrl`) |
| Platform rules | `captionGuidelines()` in each provider under `libraries/nestjs-libraries/src/integrations/social/` |
| Screens | `apps/frontend/src/components/upload-schedule/upload.schedule.tsx` |
| Editor prefill | `channelValues` prop in `apps/frontend/src/components/new-launch/add.edit.modal.tsx` |

## API

| Method | Path | Does |
| --- | --- | --- |
| POST | `/captions/generate` | Content card + text for each channel |
| POST | `/captions/drafts/:id/refine` | Rewrite one channel by instruction, optionally save it as a rule |
| POST | `/captions/drafts/:id/regenerate` | Fresh text for one channel |
| POST | `/captions/drafts/:id/final` | Store the user's final text for learning |
| GET / POST | `/captions/rules` | List or add writing rules |
| PUT | `/captions/rules/:id/status` | Turn a rule on or off |
| DELETE | `/captions/rules/:id` | Delete a rule |

## Next phases

1. AI rules page in Settings (the API is ready).
2. Learning job: turn stored edits into suggested rules (a new Temporal workflow).
3. Laptop / phone / side-by-side / full-screen previews for every platform.
4. Research agent (hashtags and trends), compare page, insights, approvals.
