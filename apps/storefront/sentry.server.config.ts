import * as Sentry from "@sentry/nextjs"
import { parseSampleRate, scrubSentryEvent } from "./src/lib/sentry-scrub"

const dsn =
  process.env.SENTRY_DSN?.trim() ||
  process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() ||
  undefined

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.SENTRY_ENVIRONMENT?.trim() || process.env.NODE_ENV,
  tracesSampleRate: parseSampleRate(
    process.env.SENTRY_TRACES_SAMPLE_RATE,
    process.env.NODE_ENV === "production" ? 0.2 : 1.0
  ),
  beforeSend: scrubSentryEvent,
})
