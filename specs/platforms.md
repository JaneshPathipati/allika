# Platforms

Allika supports exactly these 10 channels. Each is a provider under
`libraries/nestjs-libraries/src/integrations/social/`; its text limit is in
`maxLength()` and its writing guidance in `captionGuidelines()`.

| Channel | Identifier | Text limit | Notes |
| --- | --- | --- | --- |
| Instagram (via Facebook login) | `instagram` | 2,200 | Business/creator accounts linked to a Page; 5 hashtags max in Allika |
| Instagram (Instagram login) | `instagram-unified` | 2,200 | Creator/Business accounts without a Page, through Meta's Unified Login (`INSTAGRAM_UNIFIED_CONFIG_ID`) |
| Instagram (Instagram app login) | `instagram-standalone` | 2,200 | Older Instagram Login; only for apps that still have it (`INSTAGRAM_APP_ID`), hidden otherwise |
| Facebook Page | `facebook` | 63,206 | Pages only, not personal profiles |
| Threads | `threads` | 500 | 250 API posts per profile per 24 h |
| YouTube | `youtube` | 5,000 (description) | Title 100; tags; Shorts are vertical videos up to 3 min |
| LinkedIn profile | `linkedin` | 3,000 | No analytics for personal profiles |
| LinkedIn Page | `linkedin-page` | 3,000 | Needs its own LinkedIn app with the Community Management API (`LINKEDIN_PAGE_CLIENT_ID/SECRET`); hidden until set |
| X | `x` | 280 (articles longer) | Paid per post and per read; `STRIP_LINKS_FROM_X_POSTS` avoids the link surcharge |
| Google Business Profile | `gmb` | 1,500 | |
| Pinterest | `pinterest` | 500 | Needs a board |

Media must be at a public URL for Instagram, Threads and Facebook to fetch
it: uploads on `localhost` won't publish there. Use cloud storage
(`STORAGE_PROVIDER=cloudflare`, R2) for real posting.

## API access

Each platform needs a developer app and, for people outside the owner's team,
an approval. The step-by-step setup guide is kept outside the repo; the
summary:

| Platform | Cost | Before other people can connect |
| --- | --- | --- |
| Meta (Facebook, Instagram, Threads) | Free | Business Verification, Tech Provider access verification, App Review per permission. App admins and testers work in Development mode without review. |
| YouTube | Free (quota) | Google OAuth verification, YouTube API audit |
| Google Business Profile | Free | API access request |
| LinkedIn | Free | Community Management API (Development, then Standard tier) |
| X | Pay per use | None |
| Pinterest | Free | Standard access |

Status today: Meta app "Allika" created (Facebook Login for Business,
Development mode); the other platforms are not set up yet. Keys go in `.env`
(never committed); `.env.example` lists them.
