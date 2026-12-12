"use client"

import { useEffect, useRef } from "react"
import { useMotionValueEvent, useSpring } from "framer-motion"
import { formatCurrency, isZeroDecimalCurrency } from "@/lib/currency"

type AnimatedCurrencyProps = {
  value: number
  currency: string
  signed?: boolean
  className?: string
}

/** Smoothly rolls displayed currency values using a Framer Motion spring without per-frame React re-renders. */
export function AnimatedCurrency({ value, currency, signed, className }: AnimatedCurrencyProps) {
  const spanRef = useRef<HTMLSpanElement>(null)
  const zeroDecimal = isZeroDecimalCurrency(currency)

  const formatNormalized = (raw: number) => {
    const rounded = zeroDecimal ? Math.round(raw) : Math.round(raw * 100) / 100
    const normalized = Object.is(rounded, -0) ? 0 : rounded
    return formatCurrency(normalized, currency, { signed })
  }

  const spring = useSpring(value, { stiffness: 180, damping: 26, mass: 0.8 })

  useMotionValueEvent(spring, "change", (latest) => {
    if (spanRef.current) {
      spanRef.current.textContent = formatNormalized(latest)
    }
  })

  useEffect(() => {
    spring.set(value)
  }, [spring, value])

  useEffect(() => {
    if (spanRef.current) {
      spanRef.current.textContent = formatNormalized(spring.get())
    }
  }, [currency, signed])

  return (
    <span ref={spanRef} className={className}>
      {formatNormalized(value)}
    </span>
  )
}
