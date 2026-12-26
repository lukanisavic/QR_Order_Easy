import { gt } from "@/lib/guest/t";

/** „Sto 3“ stoji sam; naziv bez riječi „sto“ („Bašta 2“) dobija oznaku „Sto:“. */
export function tableText(name: string): string {
  return /^\s*sto(\s|\d|$)/i.test(name) ? name : gt("tableLabel").replace("{name}", name);
}
