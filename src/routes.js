const ROUTE_SCREENS = {
  1: "wordsearch",
  2: "map",
  3: "pacman",
  4: "final",
};

const SCREEN_ROUTES = {
  wordsearch: "1",
  map: "2",
  pacman: "3",
  final: "4",
};

const REDIRECT_KEY = "cap30-redirect";

function pathSegments(pathname = location.pathname) {
  return pathname.split("/").filter(Boolean);
}

export function currentRouteId(pathname = location.pathname) {
  const last = pathSegments(pathname).at(-1);
  return ROUTE_SCREENS[last] ? last : null;
}

export function screenFromPath(pathname = location.pathname) {
  const routeId = currentRouteId(pathname);
  return routeId ? ROUTE_SCREENS[routeId] : "start";
}

export function appBasePath(pathname = location.pathname) {
  const parts = pathSegments(pathname);
  if (currentRouteId(pathname)) parts.pop();
  return parts.length ? `/${parts.join("/")}` : "";
}

export function pathForScreen(screen) {
  const base = appBasePath();
  const routeId = SCREEN_ROUTES[screen];
  if (!routeId) return `${base}/` || "/";
  return `${base}/${routeId}`;
}

export function assetUrl(name) {
  return `${appBasePath()}/${name}`;
}

export function restoreRedirect() {
  const redirect = sessionStorage.getItem(REDIRECT_KEY);
  if (!redirect) return;
  sessionStorage.removeItem(REDIRECT_KEY);
  const url = new URL(redirect, location.origin);
  history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

export function syncUrl(screen, { replace = false } = {}) {
  const nextPath = pathForScreen(screen);
  if (location.pathname === nextPath) return;
  const method = replace ? "replaceState" : "pushState";
  history[method]({ screen }, "", nextPath);
}
