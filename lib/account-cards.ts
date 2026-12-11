import type { Account } from "@/lib/db"

export interface AccountCardPreset {
  id: string
  label: string
  bank: string
  image: string
  accent: string
  keywords: string[]
}

export const ACCOUNT_CARD_PRESETS: AccountCardPreset[] = [
  {
    id: "permata-debit",
    label: "PermataDebit",
    bank: "Bank Permata",
    image: "/cards/permata-debit.jpg",
    accent: "#00875A",
    keywords: ["permatame", "permata"],
  },
  {
    id: "mandiri-platinum",
    label: "Mandiri Debit Gold",
    bank: "Bank Mandiri",
    image: "/cards/mandiri-platinum.webp",
    accent: "#003D79",
    keywords: ["mandiri"],
  },
  {
    id: "mandiri-livin",
    label: "Mandiri Livin'",
    bank: "Bank Mandiri",
    image: "/cards/mandiri-livin.webp",
    accent: "#00529C",
    keywords: ["livin"],
  },
  {
    id: "bjb-debit",
    label: "bjb Tandamata",
    bank: "Bank BJB",
    image: "/cards/bjb-debit.jpg",
    accent: "#005BAA",
    keywords: ["tandamata", "bjb"],
  },
  {
    id: "bca-platinum",
    label: "Paspor BCA Platinum",
    bank: "Bank BCA",
    image: "/cards/bca-platinum.webp",
    accent: "#00529C",
    keywords: ["bca"],
  },
  {
    id: "bca-gold",
    label: "Paspor BCA Gold",
    bank: "Bank BCA",
    image: "/cards/bca-gold.webp",
    accent: "#C89B3C",
    keywords: ["bca gold"],
  },
  {
    id: "bca-xpresi",
    label: "BCA Xpresi",
    bank: "Bank BCA",
    image: "/cards/bca-xpresi.webp",
    accent: "#1E88E5",
    keywords: ["xpresi", "expresi"],
  },
  {
    id: "jago-visa",
    label: "Jago Visa Debit",
    bank: "Bank Jago",
    image: "/cards/jago-visa.webp",
    accent: "#F5A623",
    keywords: ["jago"],
  },
]

const PRESET_MAP = new Map<string, AccountCardPreset>(
  ACCOUNT_CARD_PRESETS.map((preset) => [preset.id, preset])
)

// Match specific product variants before generic bank names.
const DETECTION_RULES: Array<{ keyword: string; presetId: string }> = [
  { keyword: "bca gold", presetId: "bca-gold" },
  { keyword: "xpresi", presetId: "bca-xpresi" },
  { keyword: "expresi", presetId: "bca-xpresi" },
  { keyword: "livin", presetId: "mandiri-livin" },
  { keyword: "permatame", presetId: "permata-debit" },
  { keyword: "tandamata", presetId: "bjb-debit" },
  { keyword: "permata", presetId: "permata-debit" },
  { keyword: "mandiri", presetId: "mandiri-platinum" },
  { keyword: "bjb", presetId: "bjb-debit" },
  { keyword: "bca", presetId: "bca-platinum" },
  { keyword: "jago", presetId: "jago-visa" },
]

export function getCardPresetById(cardDesign?: string | null): AccountCardPreset | null {
  if (!cardDesign || cardDesign === "none") return null
  return PRESET_MAP.get(cardDesign) ?? null
}

export function detectCardPresetFromName(name: string): AccountCardPreset | null {
  const normalized = name.trim().toLowerCase()
  if (!normalized) return null

  for (const rule of DETECTION_RULES) {
    if (normalized.includes(rule.keyword)) {
      return PRESET_MAP.get(rule.presetId) ?? null
    }
  }
  return null
}

export function resolveAccountCard(
  account: Pick<Account, "name" | "cardDesign">
): AccountCardPreset | null {
  if (account.cardDesign === "none") return null
  if (account.cardDesign) return getCardPresetById(account.cardDesign)
  return detectCardPresetFromName(account.name)
}
