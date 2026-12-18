import { cn } from "@/lib/utils"

interface SparklineProps {
  values: readonly number[]
  label: string
  className?: string
}

const WIDTH = 120
const HEIGHT = 28

export function Sparkline({ values, label, className }: SparklineProps) {
  if (values.length < 2) return null
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const step = WIDTH / (values.length - 1)
  const points = values.map(
    (v, i) => [i * step, HEIGHT - 2 - ((v - min) / span) * (HEIGHT - 4)] as const,
  )
  const line = points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ")
  const area = `${line} L${String(WIDTH)},${String(HEIGHT)} L0,${String(HEIGHT)} Z`
  const last = points.at(-1)

  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      className={cn("h-7 w-full overflow-visible text-text-muted", className)}
    >
      <path d={area} className="fill-current opacity-10" />
      <path
        d={line}
        className="fill-none stroke-current"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      {last && <circle cx={last[0]} cy={last[1]} r={2} className="fill-current" />}
    </svg>
  )
}
