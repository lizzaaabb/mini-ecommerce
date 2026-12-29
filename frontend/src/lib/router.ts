import { useEffect, useState } from "react";

/** Tiny hash router: #/  #/checkout  #/orders/<id>. Keeps the static build deployable anywhere. */
export type Route = { name: "shop" } | { name: "checkout" } | { name: "order"; id: string };

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, "") || "/";
  if (path === "/checkout") return { name: "checkout" };
  const m = path.match(/^\/orders\/([\w-]+)$/);
  if (m) return { name: "order", id: m[1]! };
  return { name: "shop" };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const on = () => { setRoute(parseRoute(window.location.hash)); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export const go = (path: string) => { window.location.hash = path; };
