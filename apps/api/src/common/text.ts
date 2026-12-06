/** A text without capitals, accents or double spaces, to compare and search what people type. */
export function searchable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The end of a hoodie's address on the store: "Été à La Marsa" → "ete-a-la-marsa". */
export function slugify(name: string): string {
  const slug = searchable(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  // A name without Latin letters still needs an address
  return slug || 'hoodie';
}
