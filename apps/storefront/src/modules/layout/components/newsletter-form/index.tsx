"use client"

import { useState } from "react"

export default function NewsletterForm({ storeName }: { storeName: string }) {
  const [email, setEmail] = useState("")
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    setSubmitted(true)
    setEmail("")
  }

  return (
    <div className="w-full small:max-w-sm">
      {submitted ? (
        <div
          data-testid="footer-newsletter-success"
          className="rounded-full border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] px-4 py-2.5 text-xs font-medium text-[var(--ms-fg-primary)] flex items-center justify-between gap-3"
        >
          <span>Subscricao confirmada para novidades da {storeName}.</span>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="text-[var(--ms-accent)] hover:underline shrink-0"
          >
            Alterar
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          data-testid="footer-newsletter-form"
          className="flex items-center rounded-full border border-[var(--ms-border-subtle)] bg-[var(--ms-bg-surface)] p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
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
            className="rounded-full bg-[var(--ms-accent)] hover:bg-[var(--ms-accent-hover)] text-[var(--ms-accent-fg)] px-4 py-1.5 text-xs font-semibold transition-colors shrink-0"
          >
            Subscrever
          </button>
        </form>
      )}
    </div>
  )
}
