export function normalizeRegisterNumber(value: string): string {
  return value.trim().replace(/\s+/g, '').toUpperCase();
}

export function isValidRegisterNumber(value: string): boolean {
  return /^[A-Z0-9][A-Z0-9/-]{3,19}$/.test(normalizeRegisterNumber(value));
}
