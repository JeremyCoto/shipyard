# ADR-016: Public "Try it" requests and operator access

- Status: accepted
- Date: 2026-12-23
- Deciders: Jeremy Coto

## Context and problem statement

Visitors should be able to start a real job and watch it, and the operator needs a console to pause the factory, change its capacity and budgets, and retry failed effects. Both reach production: `/try` opens a public issue in the playground and spends the factory's budget, and `/operator` controls every job. The question is who may do each, and how that is enforced without trusting anything the browser sends.

## Decision

- **Sign-in is GitHub through Supabase Auth**, with the server-side PKCE flow of `@supabase/ssr` ([server-side auth](https://supabase.com/docs/guides/auth/server-side/nextjs)). The proxy only refreshes the session cookie on `/try` and `/operator`; every decision is made again on the server with `auth.getUser()`, which checks the token with Supabase, never with `getSession()`.
- **Identity comes from the GitHub identity Supabase stores**, `identities[].identity_data` (`provider_id`, the numeric GitHub id, and `user_name`), which the user cannot edit. `user_metadata` is editable by the user and is never used for a decision.
- **The callback only returns to a fixed list of paths** (`/try`, `/operator`), and the sign-in redirect is followed only when it points at the project's own Supabase origin, so neither can send a visitor to another site.
- **`/try` offers curated requests only** (ADR-011). The form sends a template id, validated against the list; no text the visitor types reaches an issue or an agent. The issue says who asked and that its text came from the template.
- **Limits are enforced in one transaction under an advisory lock:** one request per GitHub account every 24 hours, 20 requests in total every 24 hours, and none while the factory is paused or over its daily budget or total cap. Two clicks at once count once.
- **The App opens the issue and adds the `factory` label as a second call**, so GitHub sends the same `labeled` webhook a maintainer's label would. The webhook trusts that label only from a sender of type `Bot` whose login is the App's own (`<slug>[bot]`); a user named like a bot is still checked for triage permission. If GitHub fails half way, the attempt is given back and a half-made issue is closed.
- **The operator is one GitHub account**, `OPERATOR_GITHUB_LOGIN`. The server resolves it to its numeric id through the App and compares ids, so a renamed account cannot take the login over. If the lookup fails, access is refused.
- **Every server action checks again.** `updateSetting` and `retryDead` call the same access check as the page, validate their input with Zod and log the operator's login. A server action is a public endpoint, so hiding the page is not enough.
- **Only the production deployment acts** (ADR-013). Preview and local builds show the pages but refuse requests and operator changes.

## Alternatives considered

- **Free-text requests with moderation**: more engaging, but every word would become prompt-injection surface and a moderation cost.
- **Anonymous requests limited by IP**: no sign-in step, but IPs are shared and easy to rotate, and the issue would name no one.
- **An operator flag in the database**: flexible, but one more place to protect; one configured account is enough for one operator.

## Consequences

- A visitor needs a GitHub account; Shipyard keeps only the login, the id and the request picked.
- The daily total caps what the public can spend, on top of the budget and the total cap.
- `/operator` is excluded from search (robots and `noindex`), so its Lighthouse SEO score is lower on purpose.
