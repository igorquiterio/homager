/** Normaliza e valida EAN-8, UPC-A, EAN-13 e GTIN-14 pelo dígito verificador. */
export function normalizeBarcode(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(digits.length)) return null;
  const sum = [...digits.slice(0, -1)].reverse()
    .reduce((total, digit, i) => total + Number(digit) * (i % 2 === 0 ? 3 : 1), 0);
  if ((10 - (sum % 10)) % 10 !== Number(digits.at(-1))) return null;
  // UPC-A é um EAN-13 sem o zero inicial; guardar um só formato evita códigos duplicados.
  return digits.length === 12 ? `0${digits}` : digits;
}
