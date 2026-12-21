import { parse } from 'tldts';

// The auth cookie belongs to the app's own host only. It used to go on the
// registrable domain (".example.com"), which on a shared host such as
// "<name>.centralindia.cloudapp.azure.com" became ".azure.com": every
// azure.com site would have received the login cookie. The frontend and the
// API are served from the same host (or localhost), so the host is enough.
export function getCookieUrlFromDomain(domain: string) {
  return parse(domain).hostname!;
}

// The parent domain the cookie was set on before the change above, when it
// differs from the host; logout clears it too so no old session lingers
export function getLegacyCookieDomain(domain: string) {
  const url = parse(domain);
  return url.domain && url.domain !== url.hostname
    ? '.' + url.domain
    : undefined;
}
