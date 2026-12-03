# Launch

`npm run check:launch` lists the blockers it can see in the repository. Each
needs a decision or credentials from the maintainer:

1. Real public repository URL (`PUBLIC_REPOSITORY_URL` in `lib/config.ts`).
2. Operator details for the imprint (`OPERATOR`) and reviewed privacy text.
3. Production hCaptcha sitekey in `lib/config.ts` and `wrangler.jsonc`, and the
   secret via `wrangler secret put HCAPTCHA_SECRET`.
4. GitHub App ID, installation ID and private triage repository (`vars`), plus
   `wrangler secret put GITHUB_APP_PRIVATE_KEY` (PKCS#8).
5. Cloudflare Access application for `trnvnt.com/api/admin*`; `ACCESS_TEAM_DOMAIN`,
   `ACCESS_AUD` and `ADMIN_EMAILS`.
6. Alert email: `ALERT_FROM`, `ALERT_TO`, with `destination_address` on the
   `send_email` binding.
7. German review: every core-set name and the interface text (`ui` batch with the
   current digest) approved in `data/translations/review.json`.
8. `npm run release:cut` for `DATA_RELEASE`, committed before deploying.

Deploying (`wrangler deploy`) and DNS changes are done by the maintainer on request.
