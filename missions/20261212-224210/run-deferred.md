# Deferred features

## F230 — deferred after 5 attempts
_Assertion roots: AS-119_ _Last handoff: F228-handoff.md_

Attempts on AS-119 after F089: F198, F201, F203, F209, F228. What is left: the first guest on a freshly started server can exceed 3000 ms (one production sample of 3656 ms right after a deploy; the first database call took over 1 s). All 15 other warmed cold samples on DPR 3 were 2440-2672 ms. Not started; the user can ask for it.

**F230 reopened 2026-12-26:** M9 scrutiny pass 4 made AS-119 a must-fix. The five earlier attempts were about image weight; this one is about server waiting, a new cause, so it gets its own attempt. If it does not get a cold start under 3 s, the choice goes to the user instead of another attempt.

## M9 scrutiny pass 4, optional follow-ups (not opened as features)
FU-3 (AS-167 leftovers), FU-4 (staff panel failure paths, AS-122/AS-133), FU-5 (database guards and Sentry cleaning), FU-6 (DPR 3.5 and 4 images). Reported to the user at the end of the run.
