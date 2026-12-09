import { useCallback, useEffect, useState, type SetStateAction } from "react";

export function readUrlValue<T>(
  url: URL,
  key: string,
  fallback: T,
  valid: (value: unknown) => value is T,
): T {
  try {
    const raw = url.searchParams.get(key);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function writeUrlValue<T>(current: URL, key: string, value: T, fallback: T): URL {
  const url = new URL(current);
  if (JSON.stringify(value) === JSON.stringify(fallback)) url.searchParams.delete(key);
  else url.searchParams.set(key, JSON.stringify(value));
  return url;
}

/** Keep view controls shareable without adding an entry for every click or pan. */
export function useUrlState<T>(key: string, fallback: T, valid: (value: unknown) => value is T) {
  const read = () => readUrlValue(new URL(window.location.href), key, fallback, valid);
  const [value, setValue] = useState<T>(read);
  useEffect(() => {
    const restore = () => setValue(read());
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [key]);
  useEffect(() => {
    const url = writeUrlValue(new URL(window.location.href), key, value, fallback);
    if (url.href !== window.location.href)
      window.history.replaceState(window.history.state, "", url);
  }, [key, value]);
  const update = useCallback((next: SetStateAction<T>) => setValue(next), []);
  return [value, update] as const;
}

export const isText = (value: unknown): value is string => typeof value === "string";
export const isOptionalText = (value: unknown): value is string | null =>
  value === null || isText(value);
export const isFlag = (value: unknown): value is boolean => typeof value === "boolean";
export const isNames = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isText);
export const isDepth = (value: unknown): value is number => value === 1 || value === 2;
export type Camera = { scope: string; x: number; y: number; zoom: number };
export const isCamera = (value: unknown): value is Camera | null => {
  if (value === null) return true;
  if (typeof value !== "object") return false;
  const camera = value as Camera;
  return (
    typeof camera.scope === "string" &&
    Number.isFinite(camera.x) &&
    Number.isFinite(camera.y) &&
    Number.isFinite(camera.zoom) &&
    camera.zoom >= 0.015 &&
    camera.zoom <= 2
  );
};
export const isExpansion = (value: unknown): value is Record<string, boolean> =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.values(value).every(isFlag);
