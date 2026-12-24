"use client"

export type GuideRect = {
  top: number
  left: number
  width: number
  height: number
}

export type GuideGeometry = {
  element: GuideRect
  section: GuideRect
}

const TOLERANCE = 8

export function describeAlignment(geometry: GuideGeometry): string | null {
  const el = geometry.element
  const sec = geometry.section
  const elCenter = el.left + el.width / 2
  const secCenter = sec.left + sec.width / 2

  if (Math.abs(elCenter - secCenter) <= TOLERANCE) return "Centrado na secção"
  if (Math.abs(el.left - sec.left) <= TOLERANCE) return "Alinhado à esquerda"
  if (Math.abs(el.left + el.width - (sec.left + sec.width)) <= TOLERANCE) {
    return "Alinhado à direita"
  }
  return null
}

export default function AlignmentGuides({
  geometry,
}: {
  geometry: GuideGeometry
}) {
  const { element, section } = geometry
  const el = element
  const sec = section
  const elCenter = el.left + el.width / 2
  const secCenter = sec.left + sec.width / 2
  const elCenterY = el.top + el.height / 2

  const alignedLeft = Math.abs(el.left - sec.left) <= TOLERANCE
  const alignedRight =
    Math.abs(el.left + el.width - (sec.left + sec.width)) <= TOLERANCE
  const alignedCenter = Math.abs(elCenter - secCenter) <= TOLERANCE

  const verticalLine = (x: number, active: boolean, key: string) => (
    <span
      key={key}
      aria-hidden="true"
      className={`shop-guide-line shop-guide-line--v ${
        active ? "is-snapped" : ""
      }`}
      style={{
        left: x,
        top: Math.max(0, sec.top - 8),
        height: sec.height + 16,
      }}
    />
  )

  return (
    <div className="shop-guide-layer" aria-hidden="true">
      {verticalLine(sec.left, alignedLeft, "left")}
      {verticalLine(secCenter, alignedCenter, "center")}
      {verticalLine(sec.left + sec.width, alignedRight, "right")}
      <span
        className="shop-guide-line shop-guide-line--h"
        style={{
          top: elCenterY,
          left: Math.max(0, sec.left - 8),
          width: sec.width + 16,
        }}
      />
    </div>
  )
}
