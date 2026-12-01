/**
 * Page d'origine transmise par une garde (RequireAuth) : seulement un chemin interne, jamais une URL complète ni un
 * chemin « //hôte » (pas de redirection ouverte vers un autre site).
 */
export function safeReturnPath(state: unknown): string {
  const from = state !== null && typeof state === 'object' && 'from' in state ? (state as { from: unknown }).from : null
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'
}
