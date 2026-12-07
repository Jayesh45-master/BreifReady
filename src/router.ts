import { useEffect, useState } from "react";

/** Tiny client-side router: changes the URL and the view in the same tab, no reload. */
export function navigate(to: string) {
  if (window.location.pathname === to) return;
  window.history.pushState({ nav: true }, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0 });
}

export function usePath(): string {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const on = () => setPath(window.location.pathname);
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  return path;
}
