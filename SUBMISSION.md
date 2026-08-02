# SUBMISSION.md

<!-- Isi bahagian-bahagian bawah dengan ayat sendiri. Saya dah tinggalkan
     panduan ringkas (dalam comment macam ni) untuk setiap bahagian -
     buang comment tu lepas awak isi. -->

## Architecture (10 lines is fine)

<!-- Terangkan: request masuk -> auth -> validate -> job dicipta -> masuk
     queue (concurrency 4) -> diff diparse -> dichunk ikut 64KiB file
     boundary -> setiap chunk hantar ke provider (mock/llm) -> findings
     digabung + dedupe by id + sort by path/line/ruleId -> job status
     jadi done -> SSE events dihantar sepanjang proses & disimpan untuk
     replay. -->

## Provider design

<!-- Terangkan `ReviewProvider` interface (satu method: review(files) ->
     findings) dan macam mana mock/llm provider dua-dua implement dia,
     supaya boleh swap ikut options.provider. Sebut juga macam mana
     llm provider fail gracefully (LlmUnavailableError -> job status
     "failed" dengan error code, bukan crash). -->

## How I verified cross-cutting behaviors

<!-- Chunking: macam mana awak test file besar >64KiB dipecah betul,
     tiada finding hilang/duplicate.
     Caching: submit diff sama byte-for-byte dua kali, confirm cacheHit:true.
     Idempotency: same key+body -> same jobId; same key+different body -> 409.
     SSE replay: connect ke job yang dah "done", confirm semua event
     (status/finding/done) direplay dari awal.
     Boleh rujuk curl commands yang kita run sepanjang testing tadi. -->

## AI tools used

<!-- Sebut Claude (chat) digunakan untuk scaffold struktur project,
     implement rules table, dan debug type errors semasa build. -->

## An AI suggestion I rejected, and why

<!-- Contoh: awak boleh sebut yang draf pertama letak semua logic terus
     dalam route handler (POST /v1/reviews) tanpa asingkan
     jobQueue/provider/streamManager sebagai module berasingan - awak
     reject sebab payah nak unit test provider secara isolated dan payah
     explain masa interview. Tulis ikut pengalaman sebenar awak bila
     sambung kerja pada code ni. -->

## What I'd do next with more time

<!-- Contoh idea (edit ikut apa yang awak rasa betul): persistent job
     store (Redis/Postgres) supaya job tak hilang bila server restart,
     proper per-token rate limiting (bukan global), automated test
     suite untuk semua 9 mock rules + edge cases (multi-line empty
     catch, chunk boundary tepat 64KiB), retry/backoff untuk llm
     provider. -->
