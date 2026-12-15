/**
 * Resolves the active user identifier for API routes.
 * Auth.js session integration is wired in Milestone 4; falls back to "local-dev"
 * when no OAuth session is configured for local testing.
 */
export async function getActiveUserId(): Promise<string> {
  return "local-dev";
}
