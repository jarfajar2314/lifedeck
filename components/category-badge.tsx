"use client"

import { PhosphorIcon } from "@/components/phosphor-icon"
import type { Category } from "@/lib/db"

type CategoryBadgeProps = {
  category: Category
  size?: "sm" | "md"
}

export function CategoryBadge({ category, size = "sm" }: CategoryBadgeProps) {
  const iconEl = <PhosphorIcon name={category.icon || "tag"} className={size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5"} />

  if (size === "sm") {
    return (
      <span
        className="inline-flex items-center justify-center rounded-full text-foreground"
        style={{ backgroundColor: category.color || "#6B7280", width: 20, height: 20 }}
        aria-hidden="true"
      >
        {iconEl}
      </span>
    )
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-foreground"
      style={{ backgroundColor: `${category.color || "#6B7280"}20` }}
    >
      {iconEl}
      {category.name}
    </span>
  )
}
