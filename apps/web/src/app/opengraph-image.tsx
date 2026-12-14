import { ImageResponse } from "next/og"
import { OG_SIZE, OgCard } from "@/lib/og/card"

export const alt = "Shipyard — AI Software Factory"
export const size = OG_SIZE
export const contentType = "image/png"

export default function Image() {
  return new ImageResponse(
    <OgCard
      eyebrow="Shipyard · AI software factory"
      title="Issues in. Reviewed pull requests out. Humans on the judgment calls."
      footer="Multi-agent pipeline · deterministic gate · live dashboard"
    />,
    size,
  )
}
