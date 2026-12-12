"use client"

import { useEffect, useRef, useState } from "react"
import { motion, useMotionValueEvent, useSpring } from "framer-motion"
import { formatCurrency, isZeroDecimalCurrency } from "@/lib/currency"
import { cn } from "@/lib/utils"

type AnimatedCurrencyProps = {
  value: number
  currency: string
  signed?: boolean
  variant?: "spring" | "rolling"
  className?: string
}

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const

function formatNormalizedCurrency(
  raw: number,
  currency: string,
  signed?: boolean
): string {
  const zeroDecimal = isZeroDecimalCurrency(currency)
  const rounded = zeroDecimal ? Math.round(raw) : Math.round(raw * 100) / 100
  const normalized = Object.is(rounded, -0) ? 0 : rounded
  return formatCurrency(normalized, currency, { signed })
}

function RollingDigit({ digit, delay }: { digit: number; delay: number }) {
  return (
    <span className="relative inline-block h-[1.15em] overflow-hidden align-bottom leading-[1.15]">
      <motion.span
        className="flex flex-col"
        initial={{ y: "0%" }}
        animate={{ y: `${-digit * 10}%` }}
        transition={{
          type: "spring",
          stiffness: 200,
          damping: 24,
          mass: 0.85,
          delay,
        }}
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex h-[1.15em] shrink-0 items-center justify-center leading-[1.15]"
          >
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  )
}

function RollingCurrency({
  value,
  currency,
  signed,
  className,
}: Omit<AnimatedCurrencyProps, "variant">) {
  const [hasMounted, setHasMounted] = useState(false)

  useEffect(() => {
    setHasMounted(true)
  }, [])

  const formatted = formatNormalizedCurrency(value, currency, signed)
  const chars = Array.from(formatted)

  return (
    <span aria-label={formatted} className={cn("inline-flex items-baseline", className)}>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {chars.map((char, idx) => {
          const rightKey = chars.length - 1 - idx
          if (char >= "0" && char <= "9") {
            const delay = hasMounted ? 0 : Math.min(idx, 10) * 0.025
            return (
              <RollingDigit
                key={`d-${rightKey}`}
                digit={Number(char)}
                delay={delay}
              />
            )
          }
          return (
            <span
              key={`s-${rightKey}-${char}`}
              className="inline-flex h-[1.15em] items-center leading-[1.15]"
            >
              {char}
            </span>
          )
        })}
      </span>
      <span className="sr-only">{formatted}</span>
    </span>
  )
}

function SpringCurrency({
  value,
  currency,
  signed,
  className,
}: Omit<AnimatedCurrencyProps, "variant">) {
  const spanRef = useRef<HTMLSpanElement>(null)
  const spring = useSpring(value, { stiffness: 180, damping: 26, mass: 0.8 })

  useMotionValueEvent(spring, "change", (latest) => {
    if (spanRef.current) {
      spanRef.current.textContent = formatNormalizedCurrency(latest, currency, signed)
    }
  })

  useEffect(() => {
    spring.set(value)
  }, [spring, value])

  useEffect(() => {
    if (spanRef.current) {
      spanRef.current.textContent = formatNormalizedCurrency(
        spring.get(),
        currency,
        signed
      )
    }
  }, [currency, signed, spring])

  return (
    <span ref={spanRef} className={className}>
      {formatNormalizedCurrency(value, currency, signed)}
    </span>
  )
}

/** Smoothly animates displayed currency values via spring counting or per-digit vertical rolling. */
export function AnimatedCurrency({
  variant = "spring",
  ...props
}: AnimatedCurrencyProps) {
  if (variant === "rolling") {
    return <RollingCurrency {...props} />
  }
  return <SpringCurrency {...props} />
}
