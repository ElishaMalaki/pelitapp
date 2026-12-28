import { useEffect, useState } from "react";
import { Platform } from "react-native";

export const sitePaths = [
  "/",
  "/about",
  "/features",
  "/who-it-is-for",
  "/offline-and-languages",
  "/security",
  "/pricing",
  "/whats-next",
  "/faq",
  "/contact",
  "/coming-soon",
  "/privacy",
  "/terms",
] as const;
export type SitePath = (typeof sitePaths)[number];
export type SiteRoute = SitePath | "/app" | "/app/register" | "/not-found";

export function parseRoute(path: string): SiteRoute {
  const normalized = path.replace(/\/+$/, "") || "/";
  if (normalized === "/app" || normalized === "/app/register")
    return normalized;
  return sitePaths.includes(normalized as SitePath)
    ? (normalized as SitePath)
    : "/not-found";
}

export function useSiteRoute() {
  const [route, setRoute] = useState<SiteRoute>(() =>
    Platform.OS === "web" ? parseRoute(window.location.pathname) : "/app",
  );
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onPopState = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  function navigate(path: SiteRoute) {
    if (Platform.OS !== "web") return;
    window.history.pushState(null, "", path);
    setRoute(path);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return { route, navigate };
}
