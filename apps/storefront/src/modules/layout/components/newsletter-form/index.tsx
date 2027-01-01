"use client"

import { CART_EASE, CART_EASE_OUT } from "@lib/util/cart-events"
import { Check } from "@medusajs/icons"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { useState } from "react"
import { toast } from "sonner"

export default function NewsletterForm({ storeName }: { storeName: string }) {
  const prefersReducedMotion = useReducedMotion()
  const [email, setEmail] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setSubmitted(true)
    setEmail("")
    toast.success(`Subscrição confirmada na ${storeName}`)
  }

  return (
    <div className="w-full small:max-w-sm">
      <AnimatePresence mode="wait" initial={false}>
        {submitted ? (
          <motion.div
            key="newsletter-success"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: 6, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, y: -6, scale: 0.98 }
            }
            transition={{ duration: 0.2, ease: CART_EASE_OUT }}
            data-testid="footer-newsletter-success"
            className="rounded-full border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] px-4 py-2.5 text-xs font-medium text-[var(--ms-fg-primary)] flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <motion.span
                initial={
                  prefersReducedMotion
                    ? false
                    : { scale: 0.4, rotate: -18, opacity: 0 }
                }
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.24, ease: CART_EASE }}
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--ms-accent)] text-[var(--ms-accent-fg)]"
              >
                <Check className="w-2.5 h-2.5" />
              </motion.span>
              <span className="truncate">
                Subscrição confirmada para novidades da {storeName}.
              </span>
            </span>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="text-[var(--ms-accent)] hover:underline shrink-0 transition-opacity active:opacity-75"
            >
              Alterar
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="newsletter-form"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: CART_EASE_OUT }}
            onSubmit={handleSubmit}
            data-testid="footer-newsletter-form"
            className="flex items-center rounded-full border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors focus-within:border-[var(--ms-accent)]"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="O seu email"
              aria-label="O seu email"
              className="flex-1 min-w-0 bg-transparent px-4 py-1.5 text-xs text-[var(--ms-fg-primary)] placeholder:text-[var(--ms-fg-muted)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-[var(--ms-accent)] hover:bg-[var(--ms-accent-hover)] text-[var(--ms-accent-fg)] px-4 py-1.5 text-xs font-semibold transition-[background-color,transform] duration-150 active:scale-[0.96] shrink-0"
            >
              Subscrever
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  )
}
