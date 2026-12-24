import type { TryFormState } from "@/app/try/actions"

type TryError = NonNullable<TryFormState["error"]>

const MESSAGES: Record<TryError, string> = {
  signed_out: "Your session ended. Sign in with GitHub again.",
  unknown_template: "Pick one of the requests above.",
  unavailable: "Try it only runs on the production deployment.",
  paused: "The factory is paused, so it is not taking new requests right now.",
  spend_cap: "The factory has used its spending cap, so it is not taking new requests.",
  budget: "Today's budget is used up. New requests open again after midnight UTC.",
  daily_limit: "Today's requests are all taken. Come back tomorrow.",
  account_limit: "You already have a request from the last 24 hours.",
  github_failed: "GitHub did not accept the issue. Nothing was used up; try again in a moment.",
}

/** One sentence for why a request did not go through; when to ask again is added beside it. */
export function tryErrorMessage(error: TryError): string {
  return MESSAGES[error]
}
