# AI Diff Review Service

Async HTTP service that reviews unified diffs and returns structured findings,
per the Xsolla take-home contract.

## Setup

```bash
npm install
cp .env.example .env
# edit .env: set BEARER_TOKEN to a secret of your choice
# (leave LLM_API_KEY empty unless you're wiring the llm provider)
```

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
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"diff": "diff --git a/x.ts b/x.ts\n--- a/x.ts\n+++ b/x.ts\n@@ -1,1 +1,1 @@\n+console.log(1)"}'

# Poll the job (replace JOB_ID with the jobId returned above)
curl http://localhost:3000/v1/reviews/JOB_ID -H "Authorization: Bearer YOUR_TOKEN"

# Stream events
curl -N http://localhost:3000/v1/reviews/JOB_ID/stream -H "Authorization: Bearer YOUR_TOKEN"
```

## Environment variables

| Variable       | Required | Description                                  |
|----------------|----------|-----------------------------------------------|
| `PORT`         | no       | Server port (default 3000)                    |
| `BEARER_TOKEN` | yes      | Token required on all `/v1/*` requests         |
| `LLM_API_KEY`  | no       | Only needed if using `provider: "llm"`         |
| `LLM_MODEL`    | no       | Model name for the llm provider                |

## Deploying

Any Node-capable host works (Render, Railway, Fly.io, a VPS, or a tunnel like
ngrok/cloudflared to your own machine). Steps for Render (free tier):

1. Push this repo to GitHub.
2. On Render: New > Web Service > connect the repo.
3. Build command: `npm install && npm run build`
4. Start command: `npm start`
5. Add environment variables `BEARER_TOKEN` (and `LLM_API_KEY` if used).
6. Deploy, then verify `https://your-app.onrender.com/health` responds.

## Project structure

See `src/` — `routes/` (HTTP handlers), `middleware/` (auth, rate limit,
errors), `core/` (diff parsing, chunking, job queue, cache, idempotency),
`providers/` (mock + llm review engines), `sse/` (stream manager with replay).
