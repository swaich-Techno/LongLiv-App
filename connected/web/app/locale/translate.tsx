import { cloneElement, isValidElement, type ReactNode } from "react";
import catalog from "./pa.json";
const words: Record<string, string> = catalog;
const pattern = new RegExp(
  "(?<![A-Za-z0-9_])(?:" +
    Object.keys(words)
      .sort((a, b) => b.length - a.length)
      .map((k) => k.replace(/[.*+?^$|[\]\\]/g, "\\$&"))
      .join("|") +
    ")(?![A-Za-z0-9_])",
  "gi",
);
export function punjabi(text: string) {
  return text.replace(pattern, (k) => words[k.toLowerCase()]);
}
// Only presentational nodes are localized. Keep identifiers, user content and form values intact.
function localize(node: ReactNode): ReactNode {
  if (typeof node === "string") return punjabi(node);
  if (Array.isArray(node)) return node.map(localize);
  if (
    !isValidElement<Record<string, any>>(node) ||
    (node.props as Record<string,any>).translate === "no"
  )
    return node;
  const props: Record<string, any> = {};
  if (node.type === "option" && (node.props as Record<string,any>).value == null)
    props.value = (node.props as Record<string,any>).children;
  for (const attr of ["aria-label", "title", "alt", "placeholder"])
    if (typeof (node.props as Record<string,any>)[attr] === "string")
      props[attr] = punjabi((node.props as Record<string,any>)[attr]);
  if ((node.props as Record<string,any>).children != null)
    props.children = localize((node.props as Record<string,any>).children);
  return cloneElement(node, props);
}
export function Localized({
  pa,
  children,
}: {
  pa: boolean;
  children: ReactNode;
}) {
  return pa ? localize(children) : children;
}
