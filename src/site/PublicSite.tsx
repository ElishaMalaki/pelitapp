import { SiteRoute } from "./routes";

export type PublicSiteProps = {
  route: SiteRoute;
  navigate: (path: SiteRoute) => void;
};

// Expo resolves PublicSite.web.tsx for the public website. Native opens the app.
export function PublicSite(_props: PublicSiteProps) {
  return null;
}
