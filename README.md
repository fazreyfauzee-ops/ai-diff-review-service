# AI Diff Review Service

Async HTTP service that reviews unified diffs and returns structured findings,
per the Xsolla take-home contract.

## Setup

```bash
npm install
cp .env.example .env


## Run locally (dev, auto-restart on change)

```bash
npm run dev
```

## Run locally (production build)

```bash
npm run build
npm start
```

Server listens on `PORT` from `.env` (default 3000).

## Try it

```bash
# Public routes, no auth needed
curl http://localhost:3000/health
curl http://localhost:3000/spec

# Submit a review (replace token with your BEARER_TOKEN)
curl -X POST http://localhost:3000/v1/reviews \
  -H "Authorization: Bearer mytoken123" \
  -H "Content-Type: application/json" \
  -d '{"diff": "diff --git a/x.ts b/x.ts\n--- a/x.ts\n+++ b/x.ts\n@@ -1,1 +1,1 @@\n+console.log(1)"}'

# Poll the job (replace JOB_ID with the jobId returned above)
curl http://localhost:3000/v1/reviews/JOB_ID -H "Authorization: Bearer mytoken123"

# Stream events
curl -N http://localhost:3000/v1/reviews/JOB_ID/stream -H "Authorization: Bearer mytoken123"
```

## Environment variables

| Variable       | Required | Description                                  |
|----------------|----------|-----------------------------------------------|
| `PORT`         | no       | Server port (default 3000)                    |
| `BEARER_TOKEN` | yes      | Token required on all `/v1/*` requests         |
| `LLM_API_KEY`  | no       | Only needed if using `provider: "llm"`         |
| `LLM_MODEL`    | no       | Model name for the llm provider                |

## Deploying

using Render

URL : https://ai-diff-review-service-ru0j.onrender.com

## Project structure

See `src/` — `routes/` (HTTP handlers), `middleware/` (auth, rate limit,
errors), `core/` (diff parsing, chunking, job queue, cache, idempotency),
`providers/` (mock + llm review engines), `sse/` (stream manager with replay).
