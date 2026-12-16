/** Why a queued job has not started, from the factory's settings. */
export interface QueueNotice {
  title: string
  detail: string
}

export interface QueueState {
  paused: boolean
  concurrency: number
  /** Real jobs have spent the lifetime cap. */
  spendCapReached: boolean
}

export function queueNotice(settings: QueueState): QueueNotice {
  if (settings.paused) {
    return {
      title: "The factory is paused",
      detail: "This job starts on its own when an operator resumes the factory.",
    }
  }
  if (settings.spendCapReached) {
    return {
      title: "The spending cap is reached",
      detail:
        "Real jobs have used the factory's total budget. This job starts once an operator raises it.",
    }
  }
  const jobs =
    settings.concurrency === 1 ? "1 job runs" : `${String(settings.concurrency)} jobs run`
  return {
    title: "Waiting for a free slot",
    detail: `Up to ${jobs} at once, within the spending caps. This one starts as soon as a slot frees up.`,
  }
}
