# Instagram channel with Meta Unified Login

## Why

Allika must connect an Instagram **professional** account (Creator or Business)
and post to it **even when it is not linked to a Facebook Page**.

- The existing `instagram` provider (Facebook Login) only finds Instagram
  accounts through a linked Facebook Page.
- The existing `instagram-standalone` provider (Instagram Login,
  `INSTAGRAM_APP_ID`) cannot be used: Meta says "API setup with Instagram login
  is not available for newer apps. Your app uses API setup with Unified login
  instead." Allika's Meta app is a newer app.
- Meta's **Instagram API with Unified Login** lets a person log in with
  Instagram *or* Facebook, pick a business portfolio, then pick the Instagram
  account to share. No Facebook Page is needed.

## What Meta gives us (from Meta's Unified Login docs)

| | Value |
|---|---|
| Credentials | The existing Meta app: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| Configuration | `config_id` = `2162844337933379` ("Instagram API (unified login)", Instagram Login Compatible). Not a secret. |
| Permissions in the configuration | `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_insights` |
| Login URL | `https://www.facebook.com/dialog/oauth?client_id=<FACEBOOK_APP_ID>&config_id=<CONFIG_ID>&redirect_uri=<REDIRECT>&response_type=code&state=<STATE>` — add `prompt=login` so both the Instagram and Facebook login options show even if the person is already logged in to Facebook |
| Redirect (registered in Meta) | `https://allika.centralindia.cloudapp.azure.com/integrations/social/instagram-unified` |
| Code → token | `GET https://graph.facebook.com/v26.0/oauth/access_token?client_id=…&client_secret=<FACEBOOK_APP_SECRET>&redirect_uri=<same redirect>&code=…` (server side only) |
| Token | Business Integration System User Access Token (SUAT). Belongs to the client's business portfolio, not the person. The configuration says **it never expires**. |
| Client business | `GET https://graph.facebook.com/v26.0/me?fields=client_business_id&access_token=…` |
| Shared Instagram accounts | `GET https://graph.facebook.com/v26.0/me/assigned_instagram_accounts?fields=id,username&access_token=…` → `data[]` of `{id, username}`, with `paging` |
| API host | `graph.facebook.com` (same as the Facebook-login Instagram provider) |
| Errors to expect | `(#10)` account is not Business/Creator; token invalid after the client moves the account to another portfolio or removes the app → reconnect |

## Build

A new provider, `InstagramUnifiedProvider`, identifier **`instagram-unified`**,
in `libraries/nestjs-libraries/src/integrations/social/instagram.unified.provider.ts`.

Model it on `instagram.standalone.provider.ts`: it reuses `InstagramProvider`
for everything after login and only changes how login works.

1. **Login** (`generateAuthUrl`): the URL above, using
   `process.env.FACEBOOK_APP_ID`, `process.env.INSTAGRAM_UNIFIED_CONFIG_ID`, and
   the redirect `${FRONTEND_URL}/integrations/social/instagram-unified` (keep the
   same `redirectmeto.com` rule other providers use for non-https dev URLs).
2. **authenticate**: exchange the code (same redirect, plus `?refresh=` when
   reconnecting, as `InstagramProvider.authenticate` does). Read granted
   permissions with `me/permissions` if Meta returns them for this token, and
   call `checkScopes`. If `me/permissions` does not work for this token type,
   skip the check and log it. Do not fail the login over it.
3. **Choosing the account**: one SUAT can cover several Instagram accounts.
   Reuse the existing between-steps flow (`isBetweenSteps = true`,
   `pages()` and `fetchPageInformation()`):
   - `pages(token)` lists `me/assigned_instagram_accounts` (follow `paging.next`),
     with each account's `name`, `username` and `profile_picture_url` read from
     `graph.facebook.com/v26.0/<ig-id>`.
   - `fetchPageInformation(token, { id })` returns that account: `id` = the
     Instagram account ID (this becomes `internalId`, which the posting code
     uses), `access_token` = the SUAT, `username`, `name`, `picture`.
   - Set `multiAdd = true` so several shared accounts can be added at once, as
     the Facebook-login provider does.
4. **Token lifetime**: the SUAT never expires. `refreshToken` must not call any
   Instagram refresh endpoint; it re-reads the profile and returns the same
   token. Use `refreshCron = false` / `noRefreshBeforeCall = true` like the
   other Meta providers where that applies. Pick an `expiresIn` that the rest of
   the code treats as "does not expire" — check how existing providers with
   non-expiring tokens do it (do not invent a new rule).
5. **Posting, comments, analytics, post metrics, checkPostStatus,
   finalizePost**: delegate to `InstagramProvider` with
   `type = 'graph.facebook.com'`, exactly as the standalone provider delegates
   with `'graph.instagram.com'`. `InstagramProvider` already falls back to the
   single token when there is no `___` part, so the SUAT works as is.
6. Copy `captionGuidelines` (including `postTypes`: Post or Story),
   `postMetricLabels`, `checkValidity`, `handleErrors`, `maxLength`, `dto`,
   `editor` and `maxConcurrentJob` from the standalone provider, so AI captions,
   post types, previews, Compare and Insights treat it like the other Instagram
   channels.
7. `isConfigured()` (the generic hook already on main) returns true only when
   `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` and `INSTAGRAM_UNIFIED_CONFIG_ID`
   are all set.
8. Name shown in "Add channel": `Instagram\n(Instagram login)`. Tooltip:
   "Log in with Instagram or Facebook. Works with Creator and Business
   accounts; no Facebook Page needed." The existing Meta tile stays "Instagram"
   (accounts linked to a Facebook Page).

## Wire it in (everywhere `instagram-standalone` is listed)

- `integration.manager.ts` → add `new InstagramUnifiedProvider()`.
- `dtos/posts/providers-settings/all.providers.settings.ts` → `ProviderExtension<'instagram-unified', InstagramDto>` and the discriminator entry.
- `apps/frontend/src/components/new-launch/providers/show.all.providers.tsx` → same settings component as Instagram.
- `apps/frontend/src/components/new-launch/providers/feed-preview/feed.previews.ts` → `instagramFeedPreview`.
- `apps/frontend/public/icons/platforms/instagram-unified.png` → copy `instagram.png`.
- `instagram.collaborators.tsx` has `isFacebookLogin = integration?.identifier === 'instagram'`. That check decides the options that only work on `graph.facebook.com` (paid partnership, audio). Unified Login also uses `graph.facebook.com`, so those options apply to it too. Do **not** add a second identifier check: follow the project rule that shared code must be generic (a provider property the frontend already receives, or the nearest existing pattern).
- Grep the whole repo (backend, frontend, orchestrator, Allika caption / insights / compare code, docs) for every other place that lists Instagram identifiers and add `instagram-unified` where the others are.

## Config

- New env var `INSTAGRAM_UNIFIED_CONFIG_ID` (not a secret). Add it to
  `.env.example` and `deploy/azure/.env.example` (already added there with the
  real ID).
- `instagram-standalone` already hides itself while `INSTAGRAM_APP_ID` is
  empty (`isConfigured()`, on main). Nothing to do.

## Rules

- Work on `build-all-phases`. Do not edit any workflow file that is on
  `origin/main`, and do not change activity parameters.
- No database change is needed; if one seems needed, stop and ask.
- Never print or commit secrets.
- Typecheck backend, orchestrator and frontend; compare with the baseline
  (3 / 3 / 0 known errors).
- After finishing, run a second agent to compare the new provider with
  `instagram.standalone.provider.ts` and the other providers for odd patterns.

## Test (needs the person, in development mode)

1. In the Meta app → App roles → Roles → add the Creator account as an
   **Instagram Tester**; accept the invite in Instagram (Settings → Website
   permissions / Apps and websites → Tester invites).
2. The account must be a Professional account (Creator or Business). It does
   not need a Facebook Page.
3. Allika → Add channel → Instagram (Professional account) → choose "Log in
   with Instagram" → pick the business portfolio and the account → it appears
   in Allika.
4. Schedule an image post and a Reel 2 minutes ahead → both publish → the
   links open the posts.
5. Insights / Compare show numbers for those posts after the first metrics run.

Until Meta's App Review grants Advanced Access to these four permissions and the
app goes Live, only people with a role on the app can connect.
