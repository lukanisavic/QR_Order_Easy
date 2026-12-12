# F052: Aktivne porudžbine uživo

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 45 minutes
**Depends on:** F051, F046

## Assertion IDs covered
- AS-122: Nova porudžbina se pojavljuje u panelu osoblja u roku od 2 sekunde, bez osvježavanja stranice.
- AS-123: Porudžbina u panelu prikazuje naziv stola, stavke, količine, napomene i ukupnu cijenu.

## Draft scope
- Supabase Realtime pretplata na porudžbine lokala
- Kartica porudžbine: sto, stavke, količine, napomene, ukupno

## Files (approximate)
src/components/staff/order-board.tsx, src/lib/realtime/*

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
