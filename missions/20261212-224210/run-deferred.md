# Deferred features

## F230 — deferred after 5 attempts
_Assertion roots: AS-119_ _Last handoff: F228-handoff.md_

Attempts on AS-119 after F089: F198, F201, F203, F209, F228. What is left: the first guest on a freshly started server can exceed 3000 ms (one production sample of 3656 ms right after a deploy; the first database call took over 1 s). All 15 other warmed cold samples on DPR 3 were 2440-2672 ms. Not started; the user can ask for it.
