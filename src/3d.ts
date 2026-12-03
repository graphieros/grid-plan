import { defineAsyncComponent } from "vue";
import type { GridPlanRenderer3d } from "./types";

// Separate package entry: `grid-plan` never references this module, so
// bundlers only resolve `three` for applications that import `grid-plan/3d`.
// The renderer still loads lazily, keeping three.js out of the initial chunk.
export const Grid3d: GridPlanRenderer3d = defineAsyncComponent(
  () => import("./components/Grid3d.vue"),
) as unknown as GridPlanRenderer3d;

export type { GridPlanRenderer3d } from "./types";
