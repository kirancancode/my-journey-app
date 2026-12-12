export function currencyExponent(currencyCode: string): 0 | 2 | 3 {
  if (/^(BIF|CLP|DJF|GNF|ISK|JPY|KMF|KRW|PYG|RWF|UGX|UYI|VND|VUV|XAF|XOF|XPF)$/.test(currencyCode)) return 0;
  if (/^(BHD|IQD|JOD|KWD|LYD|OMR|TND)$/.test(currencyCode)) return 3;
  return 2;
}

export function parseMajorAmount(value: string, currencyCode: string, allowZero = false): { minor?: number; error?: string } {
  const amount = Number(value.trim());
  if (!Number.isFinite(amount) || amount < 0 || (!allowZero && amount === 0)) {
    return { error: allowZero ? 'Enter a non-negative amount.' : 'Enter an amount greater than zero.' };
  }
  if (!/^[A-Z]{3}$/.test(currencyCode)) return { error: 'Use a three-letter ISO currency code.' };
  const exponent = currencyExponent(currencyCode);
  const minor = Math.round(amount * 10 ** exponent);
  if (!Number.isSafeInteger(minor) || Math.abs(amount * 10 ** exponent - minor) > 1e-7) {
    return { error: `Enter an amount with at most ${exponent} decimal places.` };
  }
  return { minor };
}

export function formatMinorAmount(amountMinor: number, currencyCode: string): string {
  const exponent = currencyExponent(currencyCode);
  return (amountMinor / 10 ** exponent).toFixed(exponent);
}
