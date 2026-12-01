/** Limpia espacios duplicados y extremos en textos introducidos por usuarios. */
export function cleanWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

/** Normaliza texto sin tildes, en minúsculas y sin espacios extras para buscar o detectar duplicados. */
export function normalizeText(value: string): string {
  return cleanWhitespace(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}
