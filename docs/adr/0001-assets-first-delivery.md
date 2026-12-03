# 1. Assets-first delivery with platform method handling

Date: 2026-12-03 · Status: accepted

## Context

One Worker serves the Astro site, the static JSON API and request intake. Static
reads should not invoke the Worker. The asset layer serves a matching asset for
any method: it answers a non-GET request to an existing asset with its own 405
before the Worker runs. (Verified in the Miniflare asset worker, whose
`canFetch` ignores the method.)

## Decision

Use Static Assets with `not_found_handling: "none"` and assets-first routing.
Unmatched paths reach the Worker, which returns a JSON 404 under `/api/`, the
HTML 404 elsewhere, and handles `/api/requests` and `/api/admin`. Unsupported
methods on existing assets keep the platform 405. Headers for static files come
from `_headers`, with non-overlapping single-segment rules.

## Consequences

- Static reads cost no Worker invocations, and cache headers stay in one generated file.
- The platform's 405 on an asset has no `Allow` header; the routing matrix
  (`check:routing`) accepts it and checks that the Worker was not invoked.
- Worker routes must never share a path with a built asset.
