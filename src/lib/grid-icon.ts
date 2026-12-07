import type { GridPlanIcon } from "../types";
import { iconPaths } from "../icons";

/** Name of a built-in icon. */
export type GridPlanIconName = keyof typeof iconPaths;

/** An icon with every drawing setting filled in, as the plan renders it. */
export interface GridPlanResolvedIcon {
  paths: string[];
  viewBox: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

/** The built-in icons, by name. Each is drawn in a 24×24 viewBox. */
export const icons: Readonly<
  Record<GridPlanIconName, { readonly paths: readonly string[] }>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(iconPaths).map(([name, paths]) => [
      name,
      Object.freeze({ paths: Object.freeze([...paths]) }),
    ]),
  ) as Record<GridPlanIconName, { readonly paths: readonly string[] }>,
);

/**
 * Resolve an item's `icon` (a built-in name, path data or an icon object) to
 * what the plan draws: paths, viewBox, fill, stroke and stroke width. Returns
 * null when it has nothing to draw.
 */
export function getIcon(
  icon: GridPlanIcon | GridPlanIconName | null | undefined,
): GridPlanResolvedIcon | null {
  return resolveGridIcon(icon);
}

export function resolveGridIcon(icon: unknown): GridPlanResolvedIcon | null {
  if (!icon) return null;
  let definition: Exclude<GridPlanIcon, string | string[]>;
  if (typeof icon === "string" && Object.hasOwn(iconPaths, icon)) {
    definition = { paths: iconPaths[icon as keyof typeof iconPaths] };
  } else if (typeof icon === "string" || Array.isArray(icon)) {
    definition = { paths: icon };
  } else if (typeof icon === "object") {
    definition = icon as Exclude<GridPlanIcon, string | string[]>;
  } else return null;

  const paths = (
    Array.isArray(definition.paths) ? definition.paths : [definition.paths]
  ).filter(
    (path) => typeof path === "string" && /^\s*[Mm]\s*[-+.\d]/.test(path),
  );
  if (!paths.length) return null;
  return {
    paths,
    viewBox: definition.viewBox ?? "0 0 24 24",
    fill: definition.fill ?? "none",
    stroke: definition.stroke ?? "currentColor",
    strokeWidth: definition.strokeWidth ?? 1.44,
  };
}
