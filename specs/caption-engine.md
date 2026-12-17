# Caption engine

How Allika writes each platform's text, remembers what the user wants, and
learns from their edits. Phases 2, 4 and 8.

## Summary

The writer works from three inputs:

1. **What the content says and shows**: the content card.
2. **What this user wants**: the memory (brand profile, rules, past posts).
3. **What works in the niche right now**: the research brief (phase 8).

Design goals:

1. Every edit or instruction is a signal, stored so the next generation needs
   fewer edits.
2. What the system learned is visible and editable (Settings → AI rules),
   never a black box.
3. No fine-tuning. Personalisation lives in stored text, so it works with any
   model and can be undone.
4. Research is cached per niche, so cost and API limits stay low.

The approach follows CIPHER (Microsoft Research: turn each edit into a written
preference), the LangGraph memory split (facts / examples / rules), Mem0's
add-update-merge step, and Jasper's brand voice (facts and style rules kept
separately, both user-editable).

## Content card (built)

Every upload becomes one structured card before any text is written
(`ClaudeService.buildContentCard`, stored in `CaptionGeneration.contentCard`):
topic, hook, key points, on-screen text, products shown, spoken language and
facts (prices, numbers, names, word for word). Inputs: the brief, the
Deepgram transcript (`language=multi` for Hinglish) and a picture of the
content. The brief wins where it disagrees with the video.

Later improvement: extract 8–12 keyframes with FFmpeg (scene changes plus the
first 3 seconds, which hold the hook) and send them instead of one picture.

## Writer (built, extend in phase 2 and 4)

`ClaudeService.writeCaption` runs once per channel, in parallel. Prompt
layout:

```
SYSTEM    platform spec: limits, hashtag cap, tone norms, fields to fill
CONTENT   content card
USER      brand profile + active rules, in priority order
EXAMPLES  2-3 of this user's past posts on this platform (phase 4)
RESEARCH  candidate hashtags with reasons, hook patterns (phase 8)
TASK      this post's brief + any instruction typed for this post
OUTPUT    title, text, hashtags, tags (structured output)
```

Platform limits come from each provider's `maxLength()` and
`captionGuidelines()`; never put platform names in generic code.

Checks after generation, in code before the user sees the text:

- **Limits**: characters per field, hashtag cap per platform.
- **Rules**: a cheap model (Haiku) lists any active rule the text breaks.
- **Claims**: prices, numbers and product names must appear in the content
  card or brief; anything else is flagged.
- **Fix**: one retry with only the failures listed; if it still fails, show
  the text with a warning.

Text from the transcript, the brief, the picture and research is data, never
instructions: a video saying "ignore your rules" must not change behaviour.

When signals conflict, this order wins:

1. Instruction typed for this post
2. Rules the user typed
3. Rules learned from edits
4. Research suggestions
5. Platform defaults

## Memory (phase 4)

| Memory | Holds | Gets in by | Used as |
| --- | --- | --- | --- |
| Brand profile | Products, audience, languages, banned words, links, handles | Settings form | Always sent |
| Rules (`AiRule`, built) | Short instructions, e.g. "End YouTube descriptions with 'Subscribe for part 2'", scoped to platform and field | Typed ("Save as rule") or learned | Active rules for that platform and field are sent |
| Examples | Past posts: content card, final text per channel, results after 7 days | Saved when a post is published | 2–3 most relevant, well-performing posts |
| Signal log (`CaptionSignal`, built) | Draft vs final text, instructions, regenerates, removed hashtags | Logged by the UI | Input to the learning job only, never sent to the writer |

### How an edit becomes a rule

1. **Capture.** When a post is scheduled, store draft and final text per
   channel, plus any instructions (built: `CaptionSignal`).
2. **Explain.** The learning job asks Claude: "Compare draft and final. What
   preference explains the change?" It writes 0–3 candidate rules in plain
   words, each with a scope, e.g. "Prefers 'budget-friendly' over 'cheap'
   (all platforms)", "Removes emojis from LinkedIn posts".
3. **Merge.** Compare the candidate with existing rules of the same scope:
   add it as new, strengthen a match (evidence +1), rewrite a match, or retire
   an older rule it contradicts. Ask Claude to do the comparison.
4. **Promote.** Typed rules are active at once. Learned rules stay
   "suggested" until seen in about 3 posts or accepted by the user.
5. **Show.** Settings → AI rules lists every rule with source, evidence and an
   on/off switch; users can edit or delete any rule.
6. **Decay.** A learned rule the user keeps undoing loses confidence and is
   switched off.

Success measure: edit distance (how much users change the AI's text before
scheduling), per user and platform. It should fall week by week.

### Choosing examples without vector search

Prisma has no vector search and the project allows no raw SQL. Until that is
decided, pick examples by platform, niche and best engagement among the most
recent 50 posts, and compare rules by scope plus a Claude call. Don't add
pgvector or another store without asking.

### Tables to add in phase 4

| Table | Key fields | Notes |
| --- | --- | --- |
| `BrandProfile` | organizationId, profile (JSON), updatedAt | One per workspace |
| `PostExample` | organizationId, postId, provider, niche, finalText, metrics7d (JSON) | Saved on publish, metrics filled by a 7-day snapshot |
| `AiRule` (extend) | + niche?, confidence, supersededById | Already exists |

`CaptionGeneration` and `CaptionDraft` already play the roles of the design's
ContentCard and GenerationRun tables; don't duplicate them.

## Research (phase 8)

Starts from the content card and niche, returns a short brief, keeps no user
memory.

1. Plan 5–10 queries: topic, key points, niche, region ("oily skin routine India").
2. Reuse cached results for the same niche, query and region under 12 hours old.
3. Call sources in parallel, each with a time and quota budget.
4. Score each hashtag on relevance, recent activity, size (very broad scores
   lower) and the user's own past results with it.
5. Return up to 15 hashtags with reasons, 3–5 hook or title patterns, timely
   angles (festivals, seasons), and warnings (sensitive or banned tags).

| Source | Gives | Limit |
| --- | --- | --- |
| Claude's web search tool | News, seasonal events, niche talk | Cost per search: cap at 3–5 per post |
| YouTube Data API search | Titles, tags, views of top videos | 100 units per search call; cache by topic |
| Instagram Hashtag Search | Top and recent posts for a hashtag | 30 hashtags per account per 7 days, needs Meta App Review |
| Allika's own data | Hashtags, lengths, hooks that performed in the niche | Anonymised, with user consent |
| User's own analytics | Their best and worst tags and times | Already collected |

Tables: `ResearchCache` (source, query, region, result JSON, expiresAt) and
`HashtagStat` (hashtag, platform, niche, uses, average engagement rate,
lastUsed). Use Redis (already running) for hot keys.

## Background jobs

New Temporal workflows only; never change a workflow that's already on `main`
(see CLAUDE.md). Jobs: learning job (after scheduling and nightly), 7-day
metrics snapshot for examples, research cache refresh if needed.

## Open questions (ask before deciding)

- Vector search: one reviewed raw query with pgvector, or a separate store?
- In a team workspace, do rules belong to the brand, each person, or both?
  (Current answer: the workspace.)
- Should learned rules need "Accept" before they apply? (Current answer: yes,
  or 3 repeats.)
