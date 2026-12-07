<script setup lang="ts">
import {
  computed,
  onMounted,
  onBeforeUnmount,
  ref,
  watchPostEffect,
} from "vue";
import { useGridCoordinates } from "../composables/useGridCoordinates";
import { resolveConfig } from "../config";
import type {
  GridPlanPlacedItem,
  GridPlanConfig,
  GridPlanTooltipSlotProps,
  GridPlanTooltipPosition,
} from "../types";
import type { TooltipAnchor, TooltipLayout } from "../lib/tooltip-position";
import type { CSSProperties, VNodeChild } from "vue";
import { positionTooltip } from "../lib/tooltip-position";
import { containerScale } from "../lib/container-scale";
const props = withDefaults(
  defineProps<{
    item: GridPlanPlacedItem;
    config?: GridPlanConfig;
    container?: HTMLElement | null;
    getAnchor: () => TooltipAnchor | null;
    /** Client rects the tooltip must not cover, such as the delete button. */
    getObstacles?: () => TooltipAnchor[];
    isSelected?: boolean;
    coordinates?: string;
    view?: "2d" | "3d";
    preferred?: GridPlanTooltipPosition;
    color?: string;
    fontFamily?: string;
  }>(),
  {
    config: () => ({}),
    container: null,
    isSelected: false,
    coordinates: "",
    view: "2d",
    preferred: "top",
    color: "#ffffff",
    fontFamily: "Arial",
  },
);
defineSlots<{ default?: (scope: GridPlanTooltipSlotProps) => VNodeChild }>();

// Default distance between the tooltip and its item, in pixels.
const GAP = 10;
const PADDING = 8;
const element = ref<HTMLDivElement | null>(null);
const arrowElement = ref<HTMLDivElement | null>(null);
// The layout also keeps the tooltip's size and the arrow's, to draw the arrow.
const layout = ref<
  (TooltipLayout & { width: number; height: number; arrow: number }) | null
>(null);
let frame: number, observer: ResizeObserver;

const { displayCoordinates } = useGridCoordinates(() =>
  resolveConfig(props.config),
);

const slotProps = computed(() => ({
  item: props.item,
  isSelected: props.isSelected,
  coordinates: props.coordinates,
  displayCoordinates: displayCoordinates(props.item),
  view: props.view,
}));

const cssLength = (value: string | number) =>
  typeof value === "number" ? `${value}px` : value;
const resolved = computed(() => resolveConfig(props.config));
const appearance = computed(() => {
  const c = resolved.value;
  return {
    color:
      props.config.tooltipColor ??
      (props.config.theme ? c.tooltipColor : props.color),
    backgroundColor: c.tooltipBackgroundColor,
    borderRadius: cssLength(c.tooltipBorderRadius),
    lineHeight: c.tooltipLineHeight,
    padding: cssLength(c.tooltipPadding),
    border: c.tooltipBorder,
    boxShadow: c.tooltipBoxShadow,
    width: cssLength(c.tooltipWidth),
    maxWidth: cssLength(c.tooltipMaxWidth),
    maxHeight: cssLength(c.tooltipMaxHeight),
  };
});

function constrained(value: string, limit: number) {
  return value === "none" ? `${limit}px` : `min(${value}, ${limit}px)`;
}

const style = computed<CSSProperties>(() => ({
  ...appearance.value,
  position: "absolute",
  zIndex: 10,
  boxSizing: "border-box",
  pointerEvents: "none",
  left: `${layout.value?.left ?? 0}px`,
  top: `${layout.value?.top ?? 0}px`,
  maxWidth: layout.value
    ? constrained(appearance.value.maxWidth, layout.value.maxWidth)
    : appearance.value.maxWidth,
  maxHeight: layout.value
    ? constrained(appearance.value.maxHeight, layout.value.maxHeight)
    : appearance.value.maxHeight,
  visibility: layout.value ? "visible" : "hidden",
  overflow: "auto",
  overflowWrap: "anywhere",
  fontFamily: props.fontFamily,
  fontSize: "13px",
}));

// Arrow size in pixels; CSS lengths other than px are measured.
function arrowSize() {
  const c = resolved.value;
  if (c.tooltipArrow !== true) return 0;
  const value = c.tooltipArrowSize;
  const px =
    typeof value === "number"
      ? value
      : /^\s*[\d.]+(px)?\s*$/.test(String(value))
        ? parseFloat(String(value))
        : measureLength(String(value));
  return Number.isFinite(px) && px > 0 ? px : 0;
}
function measureLength(value: string) {
  const probe = arrowElement.value;
  if (!probe) return 0;
  const previous = probe.style.width;
  probe.style.width = value;
  const px = probe.offsetWidth;
  probe.style.width = previous;
  return px;
}

// Drawn outside the tooltip, which scrolls (overflow: auto) and would clip it.
// It sits in the gap, centered on the side facing the item: the tooltip is
// always centered on its item along that side.
const arrowStyle = computed<CSSProperties>(() => {
  const l = layout.value;
  const base: CSSProperties = {
    position: "absolute",
    zIndex: 10,
    pointerEvents: "none",
    backgroundColor: appearance.value.backgroundColor,
    visibility: l?.arrow ? "visible" : "hidden",
  };
  if (!l?.arrow) return { ...base, left: "0px", top: "0px" };
  const s = l.arrow;
  const px = (value: number) => `${value}px`;
  const vertical = l.side === "top" || l.side === "bottom";
  const box = vertical
    ? {
        left: px(l.left + l.width / 2 - s),
        top: px(l.side === "top" ? l.top + l.height : l.top - s),
        width: px(2 * s),
        height: px(s),
      }
    : {
        left: px(l.side === "left" ? l.left + l.width : l.left - s),
        top: px(l.top + l.height / 2 - s),
        width: px(s),
        height: px(2 * s),
      };
  const clipPath = {
    top: "polygon(0% 0%, 100% 0%, 50% 100%)",
    bottom: "polygon(50% 0%, 100% 100%, 0% 100%)",
    left: "polygon(0% 0%, 100% 50%, 0% 100%)",
    right: "polygon(100% 0%, 100% 100%, 0% 50%)",
  }[l.side];
  return { ...base, ...box, clipPath };
});

function update() {
  if (!element.value || !props.container) return;
  const bounds = props.container.getBoundingClientRect();
  if (!bounds.width || !bounds.height) {
    layout.value = null;
    return;
  }
  const anchor = props.getAnchor();
  if (
    !anchor ||
    !bounds.width ||
    !bounds.height ||
    anchor.right < bounds.left ||
    anchor.left > bounds.right ||
    anchor.bottom < bounds.top ||
    anchor.top > bounds.bottom
  ) {
    layout.value = null;
    return;
  }
  // Anchors are client rects; the tooltip is laid out in the container's own
  // pixels, which differ while an ancestor is scaled with a CSS transform.
  const k = containerScale(props.container, bounds);
  if (!k.x || !k.y) {
    layout.value = null;
    return;
  }
  const area = { width: bounds.width / k.x, height: bounds.height / k.y };
  const toLocal = (rect: TooltipAnchor) => ({
    left: (rect.left - bounds.left) / k.x,
    right: (rect.right - bounds.left) / k.x,
    top: (rect.top - bounds.top) / k.y,
    bottom: (rect.bottom - bounds.top) / k.y,
  });
  const localAnchor = toLocal(anchor);
  const obstacles = (props.getObstacles?.() ?? []).map(toLocal);
  // tooltipOffset moves the tooltip away from its item on whichever side it
  // ends up (up when on top, right when on the right, ...). Negative values
  // bring it closer, but never over the item.
  // The arrow fills part of the gap: it adds to the distance from the item.
  const offset = Number(resolved.value.tooltipOffset);
  const arrow = arrowSize();
  const gap = arrow + Math.max(0, GAP + (Number.isFinite(offset) ? offset : 0));
  // Measure the configured CSS dimensions without a previous side's limits.
  // Measure again after constraining them: wrapped custom content can be taller.
  const node = element.value;
  const previous = {
    width: node.style.width,
    maxWidth: node.style.maxWidth,
    maxHeight: node.style.maxHeight,
    left: node.style.left,
    top: node.style.top,
  };

  let next;

  try {
    Object.assign(node.style, {
      width: appearance.value.width,
      maxWidth: appearance.value.maxWidth,
      maxHeight: appearance.value.maxHeight,
      left: "0px",
      top: "0px",
    });
    const natural = { width: node.offsetWidth, height: node.offsetHeight };
    next = positionTooltip(
      localAnchor,
      area,
      natural,
      props.preferred,
      gap,
      PADDING,
      obstacles,
      arrow,
    );
    Object.assign(node.style, {
      maxWidth: constrained(appearance.value.maxWidth, next.maxWidth),
      maxHeight: constrained(appearance.value.maxHeight, next.maxHeight),
    });
    const size = { width: node.offsetWidth, height: node.offsetHeight };
    next = {
      ...positionTooltip(
        localAnchor,
        area,
        size,
        next.side,
        gap,
        PADDING,
        obstacles,
        arrow,
      ),
      ...size,
      arrow,
    };
  } finally {
    Object.assign(node.style, previous);
  }
  if (JSON.stringify(next) !== JSON.stringify(layout.value))
    layout.value = next;
}

function tick() {
  update();
  frame = requestAnimationFrame(tick);
}

watchPostEffect(() => {
  props.item;
  props.preferred;
  props.coordinates;
  resolved.value;
  update();
});

onMounted(() => {
  observer = new ResizeObserver(update);
  observer.observe(element.value!);
  if (props.container) observer.observe(props.container);
  tick();
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  observer?.disconnect();
});
</script>

<template>
  <div
    ref="element"
    class="grid-plan-tooltip"
    role="tooltip"
    :data-side="layout?.side"
    :data-position="layout?.side"
    :style="style"
  >
    <slot v-bind="slotProps">
      <strong style="display: block; margin-bottom: 4px">{{
        item.description || "Item"
      }}</strong>
      <div>{{ coordinates }}</div>
    </slot>
  </div>
  <div
    v-if="resolved.tooltipArrow === true"
    ref="arrowElement"
    class="grid-plan-tooltip-arrow"
    aria-hidden="true"
    :data-position="layout?.side"
    :style="arrowStyle"
  />
</template>
