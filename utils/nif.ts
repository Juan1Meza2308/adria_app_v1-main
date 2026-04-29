/**
 * Validación básica de NIF/CIF español.
 * Portado de `Adria Web/adria-platform-v1/src/scripts/migration/utils.ts:115-123`.
 *
 * Soporta:
 * - NIF persona física: 8 dígitos + letra de control (con prefijo X/Y/Z para extranjeros).
 * - CIF empresa: letra inicial (ABCDEFGHJNPQRSUVW) + 7 dígitos + dígito/letra de control.
 */

const NIF_PERSON_REGEX = /^[0-9XYZ]\d{7}[A-Z]$/;
const CIF_COMPANY_REGEX = /^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/;

export function validateNIF(nif: string | null | undefined): boolean {
  if (!nif) return false;
  const cleaned = nif.replace(/[\s-]/g, '').toUpperCase();
  return NIF_PERSON_REGEX.test(cleaned) || CIF_COMPANY_REGEX.test(cleaned);
}

export function normalizeNIF(nif: string | null | undefined): string {
  if (!nif) return '';
  return nif.replace(/[\s-]/g, '').toUpperCase();
}
