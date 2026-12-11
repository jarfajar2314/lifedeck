"use client"

import { Check, CreditCard, Sparkles } from "lucide-react"
import {
  ACCOUNT_CARD_PRESETS,
  detectCardPresetFromName,
} from "@/lib/account-cards"
import { cn } from "@/lib/utils"

type AccountCardPickerProps = {
  value: string
  onChange: (value: string) => void
  accountName?: string
}

export function AccountCardPicker({
  value,
  onChange,
  accountName = "",
}: AccountCardPickerProps) {
  const autoPreset = detectCardPresetFromName(accountName)

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-medium text-muted-foreground">Digital Card</p>
      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
        role="radiogroup"
        aria-label="Digital card design"
      >
        <button
          type="button"
          onClick={() => onChange("")}
          aria-pressed={value === ""}
          className={cn(
            "relative flex min-h-12 flex-col items-start justify-between overflow-hidden rounded-xl border p-2 text-left transition-all",
            value === ""
              ? "border-foreground ring-2 ring-foreground/20"
              : "border-border hover:border-foreground/40"
          )}
        >
          {autoPreset && (
            <>
              <img
                src={autoPreset.image}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/90 via-background/60 to-background/40"
                aria-hidden="true"
              />
            </>
          )}
          <div className="relative z-10 flex w-full items-center justify-between gap-1">
            <Sparkles className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            {value === "" && (
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-foreground text-background">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
            )}
          </div>
          <div className="relative z-10 mt-1">
            <p className="text-xs font-semibold text-foreground">Auto</p>
            <p className="truncate text-[10px] text-muted-foreground">
              {autoPreset ? autoPreset.label : "Match by name"}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChange("none")}
          aria-pressed={value === "none"}
          className={cn(
            "relative flex min-h-12 flex-col items-start justify-between rounded-xl border border-dashed p-2 text-left transition-all",
            value === "none"
              ? "border-foreground bg-secondary/50 ring-2 ring-foreground/20"
              : "border-border hover:border-foreground/40"
          )}
        >
          <div className="flex w-full items-center justify-between gap-1">
            <CreditCard className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            {value === "none" && (
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-foreground text-background">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
            )}
          </div>
          <div className="mt-1">
            <p className="text-xs font-semibold text-foreground">Plain</p>
            <p className="text-[10px] text-muted-foreground">Color &amp; icon only</p>
          </div>
        </button>

        {ACCOUNT_CARD_PRESETS.map((preset) => {
          const selected = value === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.id)}
              aria-pressed={selected}
              className={cn(
                "group relative flex min-h-12 aspect-[1.586/1] flex-col justify-between overflow-hidden rounded-xl border p-2 text-left transition-all",
                selected
                  ? "border-foreground ring-2 ring-foreground/30"
                  : "border-border/70 hover:border-foreground/50"
              )}
            >
              <img
                src={preset.image}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/35"
                aria-hidden="true"
              />
              <div className="relative z-10 flex w-full items-center justify-end">
                {selected && (
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white text-black shadow-sm">
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="relative z-10">
                <p className="truncate text-[11px] font-semibold leading-tight text-white drop-shadow-sm">
                  {preset.label}
                </p>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
