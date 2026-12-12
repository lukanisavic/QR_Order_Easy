# F037: PDF svih QR kodova za štampu

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F035

## Assertion IDs covered
- AS-090: Vlasnik može preuzeti PDF sa QR kodovima svih aktivnih stolova; svaka kartica ima naziv stola, tekst „Skeniraj i poruči“ i QR kod.
- AS-091: Vlasnik može izmijeniti tekst kartice (podrazumijevano „Skeniraj i poruči“) prije preuzimanja PDF-a.

## Draft scope
- pdf-lib: kartice (naziv stola, tekst, QR) u mreži na A4
- Polje za izmjenu teksta kartice (podrazumijevano „Skeniraj i poruči“)
- Samo aktivni stolovi
- Ugrađen font sa našim slovima (č, ć, š, ž, đ)

## Files (approximate)
src/lib/qr/pdf.ts, src/app/panel/stolovi/pdf/*

## Notes for clarification
- MCP at run: none
