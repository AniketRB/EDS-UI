const routeBase = (path) => String(path ?? "").split("/:")[0];

export const isTenantNavigationPathActive = (pathname, entry) =>
  [entry?.path, ...(entry?.relatedPaths ?? [])].some((path) => {
    const base = routeBase(path);
    return Boolean(
      base && (pathname === base || pathname.startsWith(`${base}/`)),
    );
  });

export const getCurrentTenantNavigationEntry = (entries, pathname, fallback) =>
  entries.find((entry) => isTenantNavigationPathActive(pathname, entry)) ??
  fallback;
