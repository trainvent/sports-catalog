# Operations

## Request intake

The contribute form posts to `/api/requests`. One Durable Object per
idempotency key verifies hCaptcha, stores the request and creates an issue in the
private triage repository through the GitHub App. Email addresses never reach
GitHub; they are deleted after 30 days with the rest of the request state.

States: `verified` → `delivery-in-progress` → `delivered`. When GitHub's answer
is uncertain the state becomes `outcome-unknown`: the Worker never creates the
issue again, and instead searches for the issue's marker on a backoff schedule. A
definite rejection becomes `delivery-failed`, with retries. The maintainer is
emailed when reconciliation or retries run out.

## Daily check

Open `https://trnvnt.com/api/admin` (Cloudflare Access sign-in).

| State | Action |
|---|---|
| `outcome-unknown` | Search the triage repository for the reference. If the issue exists, **Attach** its number. Otherwise run **Reconcile**. Use **Requeue** only once you are sure no issue exists. |
| `delivery-failed` | Check the GitHub App installation and `TRIAGE_REPO`, then **Reconcile** or **Requeue**. |
| Spam or duplicate | **Cancel**. |

Every action checks the expected state and is recorded with your email in the
request's audit trail.

## Issue cleanup

Triage issues carry the marker `<!-- sports-catalog-request:REF -->`. Close an
issue once it has been accepted into `data/` or declined. A requester's email
is never in the issue; a reply goes through the admin page's request details,
within 30 days.
