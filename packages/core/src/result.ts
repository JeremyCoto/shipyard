/** Success or typed failure. Core never throws for expected domain errors. */
export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E }

/** Builds a successful {@link Result}. */
export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value })

/** Builds a failed {@link Result}. */
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error })
