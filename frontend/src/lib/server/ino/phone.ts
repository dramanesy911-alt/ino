// Senegalese mobile numbers only for the Dakar launch. This also keeps SMS
// spending from being abused with foreign premium numbers.
const SENEGAL_MOBILE = /^7\d{8}$/;

/** Returns the number as `+221XXXXXXXXX`, or null if it is not a Senegalese mobile. */
export function normalizePhone(input: string): string | null {
  const compact = input.replace(/[\s.()-]/g, '');
  const national = compact.replace(/^(\+221|00221)/, '');
  return SENEGAL_MOBILE.test(national) ? `+221${national}` : null;
}
