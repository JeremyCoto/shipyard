/** Why a queued job has not started, from the factory's settings. */
export interface QueueNotice {
  title: string
  detail: string
}

export function queueNotice(settings: { paused: boolean; concurrency: number }): QueueNotice {
  if (settings.paused) {
    return {
      title: "The factory is paused",
      detail: "This job starts on its own when an operator resumes the factory.",
    }
  }
  const jobs =
    settings.concurrency === 1 ? "1 job runs" : `${String(settings.concurrency)} jobs run`
  return {
    title: "Waiting for a free slot",
    detail: `Up to ${jobs} at once, within a daily spend cap. This one starts as soon as a slot frees up.`,
  }
}
