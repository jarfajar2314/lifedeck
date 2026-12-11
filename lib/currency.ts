const CURRENCY_SYMBOLS: Record<string, string> = {
  IDR: "Rp",
  USD: "$",
  EUR: "€",
  SGD: "S$",
  MYR: "RM",
  THB: "฿",
  JPY: "¥",
  KRW: "₩",
}

const CURRENCY_LOCALES: Record<string, string> = {
  IDR: "id-ID",
  USD: "en-US",
  EUR: "de-DE",
  SGD: "en-SG",
  MYR: "ms-MY",
  THB: "th-TH",
  JPY: "ja-JP",
  KRW: "ko-KR",
}

const ZERO_DECIMAL_CURRENCIES = new Set(["IDR", "JPY", "KRW"])

export function getCurrencySymbol(currency = "IDR"): string {
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? `${currency.toUpperCase()} `
}

export function isZeroDecimalCurrency(currency = "IDR"): boolean {
  return ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase())
}

export function formatKeypadDisplay(raw: string, currency = "IDR"): string {
  if (!raw) return "0"
  const code = currency.toUpperCase()
  const locale = CURRENCY_LOCALES[code] ?? "en-US"
  const [intPart, decPart] = raw.split(".")
  const n = Number(intPart || "0")
  const formattedInt = Number.isFinite(n) ? n.toLocaleString(locale) : "0"
  if (raw.includes(".")) {
    return `${formattedInt}.${decPart ?? ""}`
  }
  return formattedInt
}

export function formatCurrency(
  amount: number,
  currency = "IDR",
  opts?: { signed?: boolean; compact?: boolean }
): string {
  const code = currency.toUpperCase()
  const symbol = getCurrencySymbol(code)
  const locale = CURRENCY_LOCALES[code] ?? "en-US"
  const abs = Math.abs(amount)
  const sign = amount < 0 ? "-" : opts?.signed && amount > 0 ? "+" : ""

  if (opts?.compact) {
    if (abs >= 1_000_000_000) return `${sign}${symbol}${(abs / 1_000_000_000).toFixed(1)}B`
    if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`
    if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(0)}k`
  }

  const maxFraction = ZERO_DECIMAL_CURRENCIES.has(code) ? 0 : 2
  const formatted = abs.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFraction,
  })
  return `${sign}${symbol}${formatted}`
}
