export type MetricFormat = "count" | "percent" | "usd" | "duration"

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
})

export const METRIC_FORMATTERS: Record<MetricFormat, (value: number) => string> = {
  count: (v) => Math.round(v).toLocaleString("en-US"),
  percent: (v) => `${String(Math.round(v))}%`,
  usd: (v) => usd.format(v),
  duration: (v) => {
    const minutes = Math.round(v / 60)
    return minutes < 60
      ? `${String(minutes)}m`
      : `${String(Math.floor(minutes / 60))}h ${String(minutes % 60).padStart(2, "0")}m`
  },
}
