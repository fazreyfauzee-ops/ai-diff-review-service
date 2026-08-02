
## Architecture 

Client hits an endpoint → authMiddleware checks the bearer token → for POST /v1/reviews, the body is validated (diff present, parseable as a unified diff) → a Job is created (queued) and handed to jobQueue, which runs at most 4 jobs concurrently, queuing the rest. 

Processing: the diff is parsed into per-file blocks with new-file line numbers resolved from the @@ hunk headers (diffParser.ts), then split into ≤64KiB chunks on file boundaries (chunker.ts, never splitting one file across chunks). Each chunk goes through a ReviewProvider (mock or llm), findings are merged, deduped by id, and sorted by path → line → ruleId. Throughout processing, status, finding, and done events are pushed to streamManager, which keeps a per-job event history so a client connecting after completion gets a full replay instead of nothing.

## Provider design

Both providers implement one shared interface, ReviewProvider.review(files) -> Finding[], so jobQueue can swap between them purely based on options.provider without knowing which one it's calling. MockProvider wraps the deterministic rule table (MOCK-001–MOCK-008, MOCK-INJ) as a pure function over parsed added-lines, which made it straightforward to unit test against the rules table directly. LlmProvider calls a real model with credentials read from server-side environment variables (never from the client) — if the API key is missing, the request times out, or the response isn't reachable/parseable, it throws LlmUnavailableError, which jobQueue catches and turns into a failed job with a clear error code/message instead of crashing the process.

## How I verified cross-cutting behaviors

Caching: submitted the exact same {diff, options} twice with no Idempotency-Key — the second job came back with usage.cacheHit: true and identical findings to the first.
Idempotency: sent the same Idempotency-Key with the same body twice — got the same jobId back both times. Sent the same key with a different body — got 409 idempotency_conflict.
SSE replay: submitted a job, waited for it to finish, then connected to /stream afterward — got the full status → finding → finding → done sequence replayed from the start, not just the final state.
Auth: confirmed every /v1/* route (including GET) returns 401 with a missing/wrong bearer token, while /health and /spec stay public.
Error codes: manually triggered 422 (empty diff), 400 (malformed JSON), and 404 (unknown jobId) and confirmed each returns the error envelope shape.
Rate limiting: fired 32 rapid POST /v1/reviews requests in a loop — the first 30 succeeded (202), the remaining 2 came back 429 with a Retry-After header.
Ran the same checks again against the deployed URL on Render (not just localhost) before submitting, to make sure nothing behaved differently in production.

## AI tools used

I used Antigravity, ChatGpt, Gemini to understand the task before initiate the project.
I used Claude (chat) throughout — to scaffold the initial project structure, implement the mock provider rules table, and debug issues as I set things up locally on Windows (a nested-folder mixup from extracting the zip, a PowerShell execution-policy block on npm, and a missing .env file that caused a 500 on /v1/reviews until I traced it back to BEARER_TOKEN never being loaded).

## An AI suggestion I rejected, and why

While setting up environment variables for the Render deployment, Claude suggested using a different BEARER_TOKEN value for the deployed instance than the one used locally, as an extra layer of separation between environments. I rejected this and kept the same token value in both places. For a single-developer take-home project with a short-lived scoring window, having one token to remember made local testing and deployment setup faster and less error-prone, and the added separation wasn't worth the extra complexity at this scale.

## What I'd do next with more time

Persistent job store (Redis/Postgres) instead of in-memory, so jobs and cache entries survive a server restart.
Per-token rate limiting instead of one global counter, so multiple clients don't share the same 30/minute budget.
A proper automated test suite (tests/) covering all 9 mock rules plus edge cases like chunk boundaries landing exactly at 64KiB and multi-line empty catch blocks that span a chunk boundary.
Retry/backoff for the llm provider instead of failing on the first timeout, and a way to partially return mock findings if the llm path fails mid-job.