# Launch

`npm run check:launch` lists the blockers it can see in the repository. Each
needs a decision or credentials from the maintainer:

1. Privacy text in `site/src/legal/privacy.{de,en}.md`, set to `reviewed: true` once
   the operator has approved it. The imprint uses `OPERATOR` in `lib/config.ts`;
   keep it in step with https://next.trainvent.com/de/imprint/.
2. The hCaptcha secret for the production sitekey, via
   `wrangler secret put HCAPTCHA_SECRET`.
3. GitHub App ID, installation ID and private triage repository (`vars`), plus
   `wrangler secret put GITHUB_APP_PRIVATE_KEY` (PKCS#8).
4. Cloudflare Access application for `trnvnt.com/api/admin*`; `ACCESS_TEAM_DOMAIN`
   and `ACCESS_AUD`, plus `wrangler secret put ADMIN_EMAILS` (comma-separated, kept
   out of the public repository).
5. Alert email: Email Routing enabled on `trnvnt.com` (the `ALERT_FROM` zone) and
   `it@trainvent.com` (`ALERT_TO`) verified as a destination address.
6. German review: every core-set name and the interface text (`ui` batch with the
   current digest) approved in `data/translations/review.json`.
7. `npm run release:cut` for `DATA_RELEASE`, committed before deploying.

Deploying (`wrangler deploy`) and DNS changes are done by the maintainer on request.
