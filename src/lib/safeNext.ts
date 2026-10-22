/** Where to go after login: the ?next= path if it is a same-site path, else the dashboard. */
export function safeNextPath(): string {
  const next = new URLSearchParams(window.location.search).get("next");
  // Only relative app paths — never "//evil.com" or "https://…" (open-redirect protection).
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/";
}
