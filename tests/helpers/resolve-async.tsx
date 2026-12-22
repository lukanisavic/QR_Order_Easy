import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/** Razvija samo async server komponente (klijentske ostavlja za React) (jsdom ih ne može renderovati) u običan React stablo. */
export async function resolveAsync(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveAsync));
  if (!isValidElement(node)) return node;
  const el = node as ReactElement<{ children?: ReactNode }>;
  if (typeof el.type === "function" && el.type.constructor.name === "AsyncFunction") {
    const out = await (el.type as (p: unknown) => unknown)(el.props);
    return resolveAsync(out as ReactNode);
  }
  const kids = Children.toArray(el.props.children);
  if (!kids.length) return el;
  return cloneElement(el, undefined, ...(await Promise.all(kids.map(resolveAsync))));
}
