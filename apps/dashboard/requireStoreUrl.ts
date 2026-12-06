/**
 * "Voir la boutique" opens the store. Without its address the link would quietly lead
 * nowhere, so the dashboard refuses to build without VITE_STORE_URL.
 */
export function requireStoreUrl(env: Record<string, string | undefined>): string {
  const url = env.VITE_STORE_URL?.trim()
  if (!url) {
    throw new Error(
      'VITE_STORE_URL is missing: set the store address (for example https://tuni-vibe.com/fr/) in apps/dashboard/.env',
    )
  }
  return url
}
