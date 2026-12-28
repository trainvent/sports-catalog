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

## Publish a catalogue release

Publishing a stable GitHub release deploys the tagged commit to `trnvnt.com`.
Pushes to `main`, pull requests and pre-releases run checks only. Pushing a tag
alone does not deploy. One release version keeps the site and catalogue together
without a separate website version.

1. Update `DATA_RELEASE` in `lib/config.ts`, run `npm run release:cut -- X.Y.Z`
   and commit the snapshot with the site changes on `main`.
2. Push to `main` and wait for CI. Tag that commit `vX.Y.Z` and publish the
   matching [GitHub release](https://github.com/trainvent/sports-catalog/releases).
3. Watch the release run in [Actions](https://github.com/trainvent/sports-catalog/actions/workflows/ci.yml).
   CI checks the tagged commit against `main`, validates the snapshot and tag,
   and runs the build, tests, routing and launch checks before Wrangler deploys
   the site, JSON API and Worker together.
4. Verify the [live manifest](https://trnvnt.com/api/v1/manifest.json) reports
   the new version and check the site. If deployment fails, the GitHub release
   remains published. For a transient failure, rerun the failed job. After a
   workflow fix, choose **Actions → CI → Run workflow** on `main`. This retries
   the latest stable GitHub release using the current workflow and the tagged
   code. Use a new version for changes to published data.

## One-time setup

Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the repository's
[Actions secrets](https://github.com/trainvent/sports-catalog/settings/secrets/actions).
Use a dedicated [Cloudflare token](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
with Individual Workers Editor access to `sports-catalog`. Only the deployment
step receives these credentials. The Worker secrets listed above stay in
Cloudflare. Bind `trnvnt.com` once with the regular Wrangler configuration.
CI omits routes from its temporary configuration so a release leaves the
existing domain binding intact and needs no zone permissions.
