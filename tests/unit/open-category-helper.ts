import { fireEvent, screen } from "@testing-library/react";

/** F149: gostov meni počinje karticama kategorija; otvori prvu ako je prikazana lista kartica. */
export function openFirstCategory() {
  const cards = screen.queryAllByTestId("guest-category");
  if (cards.length > 0) fireEvent.click(cards[0]);
}
