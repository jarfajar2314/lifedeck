"use client"

import { motion } from "framer-motion"
import { cn } from "@/lib/utils"

interface PeriodToggleProps {
  value: "month" | "week"
  onValueChange: (value: "month" | "week") => void
}

const OPTIONS: Array<{ value: "month" | "week"; label: string }> = [
  { value: "month", label: "Monthly" },
  { value: "week", label: "Weekly" },
]

export function PeriodToggle({ value, onValueChange }: PeriodToggleProps) {
  return (
    <div
      role="tablist"
      aria-label="Report period"
      className="grid grid-cols-2 rounded-full glass-surface p-1"
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              "relative min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors",
              active ? "text-accent-color-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {active && (
              <motion.span
                layoutId="period-toggle-lens"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full bg-accent-color shadow-sm"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}
