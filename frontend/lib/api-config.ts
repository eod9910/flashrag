export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getBackendUrl(): string {
  const configuredUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL;

  if (configuredUrl) {
    return configuredUrl.replace(/\/$/, "");
  }

  const host = process.env.BACKEND_HOST || "localhost";
  const port = process.env.BACKEND_PORT || "3001";
  return `http://${host}:${port}`;
}
