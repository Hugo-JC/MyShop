import { describe, expect, it } from "bun:test"
import { classifyVideoUrl } from "../../admin/components/shared/video-preview"
import { validateExternalVideoUrl } from "../media-validation"
import {
  formatSseMessage,
  publishStoreEvent,
  resetRealtimeEventsForTests,
  subscribeStoreEvents,
  type StoreInvalidationEvent,
} from "../realtime-events"

describe("video url validation and Vidstack classification", () => {
  it("accepts YouTube, Vimeo, TikTok, Instagram, and direct HTTPS video links", () => {
    const yt = validateExternalVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")
    expect(yt.ok && yt.platform).toBe("youtube")

    const vimeo = validateExternalVideoUrl("https://vimeo.com/640499893")
    expect(vimeo.ok && vimeo.platform).toBe("vimeo")

    const tiktok = validateExternalVideoUrl("https://www.tiktok.com/@loja/video/7123456789012345678")
    expect(tiktok.ok && tiktok.platform).toBe("tiktok")

    const ig = validateExternalVideoUrl("https://www.instagram.com/reel/abc123/")
    expect(ig.ok && ig.platform).toBe("instagram")

    const mp4 = validateExternalVideoUrl("https://cdn.myshop.ao/demo.mp4")
    expect(mp4.ok && mp4.platform).toBe("direct")
  })

  it("blocks insecure schemes, credentials, and private/loopback video URLs", () => {
    expect(validateExternalVideoUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ").ok).toBe(false)
    expect(validateExternalVideoUrl("javascript:alert(1)").ok).toBe(false)
    expect(validateExternalVideoUrl("https://127.0.0.1/video.mp4").ok).toBe(false)
    expect(validateExternalVideoUrl("https://169.254.169.254/latest.mp4").ok).toBe(false)
    expect(validateExternalVideoUrl("https://user:pass@cdn.example.com/v.mp4").ok).toBe(false)
    expect(validateExternalVideoUrl("https://evil.example.com/page.html").ok).toBe(false)
    expect(validateExternalVideoUrl("https://evil.example.com/video.mp4").ok).toBe(false)
    expect(validateExternalVideoUrl("https://youtube.com.evil.com/watch?v=1").ok).toBe(false)
    expect(validateExternalVideoUrl("https://[::1]/video.mp4").ok).toBe(false)
    expect(validateExternalVideoUrl("https://100.64.0.1/video.mp4").ok).toBe(false)
  })

  it("maps URLs cleanly to Vidstack sources or safe TikTok/Instagram fallbacks", () => {
    expect(classifyVideoUrl("https://youtu.be/dQw4w9WgXcQ")?.vidstackSrc).toBe(
      "youtube/dQw4w9WgXcQ"
    )
    expect(classifyVideoUrl("https://vimeo.com/640499893")?.vidstackSrc).toBe(
      "vimeo/640499893"
    )
    expect(classifyVideoUrl("https://cdn.myshop.ao/promo.webm")?.vidstackSrc).toBe(
      "https://cdn.myshop.ao/promo.webm"
    )
    expect(classifyVideoUrl("https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ")).toBeNull()
    expect(classifyVideoUrl("https://evil.example.com/video.mp4")).toBeNull()
    const tiktok = classifyVideoUrl("https://www.tiktok.com/@loja/video/7123456789012345678")
    expect(tiktok?.embedUrl).toBe(
      "https://www.tiktok.com/embed/v2/7123456789012345678"
    )
    expect(tiktok?.vidstackSrc).toBeUndefined()
  })
})

describe("tenant-isolated SSE realtime events hub", () => {
  it("isolates subscribers strictly by storeId and deduplicates event IDs", () => {
    resetRealtimeEventsForTests()
    const receivedA: StoreInvalidationEvent[] = []
    const receivedB: StoreInvalidationEvent[] = []

    const unsubA = subscribeStoreEvents("store_a", (e) => receivedA.push(e))
    const unsubB = subscribeStoreEvents("store_b", (e) => receivedB.push(e))

    try {
      publishStoreEvent({
        id: "evt_1",
        storeId: "store_a",
        type: "product.created",
        entityId: "prod_1",
      })
      // Duplicate ID must be ignored
      publishStoreEvent({
        id: "evt_1",
        storeId: "store_a",
        type: "product.created",
        entityId: "prod_1",
      })

      expect(receivedA.length).toBe(1)
      expect(receivedB.length).toBe(0)
      expect(receivedA[0]?.entityId).toBe("prod_1")

      const wire = formatSseMessage(receivedA[0]!)
      expect(wire).toContain("id: evt_1\n")
      expect(wire).toContain("event: product.created\n")
      expect(wire).toContain('"storeId":"store_a"')
      expect(wire.endsWith("\n\n")).toBe(true)
    } finally {
      unsubA()
      unsubB()
      resetRealtimeEventsForTests()
    }
  })
})
