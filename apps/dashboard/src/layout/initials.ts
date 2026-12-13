/** "Sadek Omrane" → "SO", "Sadek" → "S": the signed-in member's mark beside their name. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? [words[0]!, words.at(-1)!] : words
  return letters.map((word) => word[0]!.toLocaleUpperCase('fr')).join('')
}
