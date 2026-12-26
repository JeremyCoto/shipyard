# Rotating keys

Rotate a secret at once if it may have leaked; otherwise once a year. Pause the factory first
(`/operator` → Kill switch), so no job is half way through while two values are in play, and
resume it at the end. Secrets live only in Vercel (Production), GitHub Secrets and Supabase:
never in the repository, a chat or a log.

After changing any Vercel variable, redeploy production (Vercel → Deployments → the latest →
**Redeploy**) so the functions read the new value, then check `curl https://<site>/api/health`.

| Secret                                            | Where it lives                          | How to rotate                                                                                                                                                                                                                                                    |
| ------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub App private key (`GITHUB_APP_PRIVATE_KEY`) | Vercel                                  | App settings → **Private keys** → _Generate a private key_; paste the whole `.pem` content into Vercel; redeploy; then delete the old key in GitHub and the downloaded file                                                                                      |
| Webhook secret (`GITHUB_WEBHOOK_SECRET`)          | GitHub App + Vercel                     | Generate one (`openssl rand -hex 32`); set it in Vercel first, redeploy, then in App settings → _Webhook secret_. Deliveries sent in between fail with 401: redeliver them                                                                                       |
| Sweep secret (`INTERNAL_SWEEP_SECRET`)            | Vercel + Supabase Vault                 | Generate one (`openssl rand -hex 32`); in the SQL editor run `select vault.update_secret((select id from vault.secrets where name = 'shipyard_sweep_secret'), '<new>');`; set it in Vercel; redeploy. It also keys the rate-limit hashes, so counters start over |
| Supabase secret key (`SUPABASE_SECRET_KEY`)       | Vercel                                  | Supabase → Project Settings → API Keys → create a new secret key, set it in Vercel, redeploy, then delete the old key                                                                                                                                            |
| Database password (`DATABASE_URL`)                | Vercel                                  | Supabase → Project Settings → Database → _Reset database password_; update the password inside `DATABASE_URL` in Vercel and `.env.local`; redeploy                                                                                                               |
| GitHub OAuth client secret                        | Supabase Auth                           | GitHub → Settings → Developer settings → OAuth Apps → the app → _Generate a new client secret_; paste it in Supabase → Authentication → Providers → GitHub; save; delete the old secret                                                                          |
| `ANTHROPIC_API_KEY`                               | GitHub Secrets of the target repository | Anthropic Console → API Keys → create; repository → Settings → Secrets and variables → Actions → update; then disable the old key in the Console                                                                                                                 |

The runners hold no long-lived secret besides `ANTHROPIC_API_KEY`: they prove who they are with
GitHub's OIDC tokens (ADR-006), and the push token is minted per run and revoked after the push
(ADR-015).
