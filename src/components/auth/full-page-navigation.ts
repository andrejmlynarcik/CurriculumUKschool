/**
 * Loads a page from scratch. Used after signing in or out: the session
 * cookie has just changed, so nothing rendered for the old session should
 * be reused. A client-side replace() followed by refresh() could leave
 * the sign-in form waiting for ever on Vercel.
 */
export function loadPage(path: string): void {
  window.location.assign(path);
}
