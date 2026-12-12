# F057: Pomjeranje statusa i usklađivanje panela

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F056

## Assertion IDs covered
- AS-131: Status porudžbine se može pomjeriti samo na sljedeći korak redom Primljeno → U pripremi → Spremno → Posluženo, ne unazad.
- AS-132: Promjena statusa koju napravi jedan zaposleni vidi se u ostalim otvorenim panelima tog lokala u roku od 2 sekunde.

## Draft scope
- Jedno dugme za sljedeći status
- Promjene drugih zaposlenih stižu uživo

## Files (approximate)
src/components/staff/order-actions.tsx

## Notes for clarification
- MCP at run: none
