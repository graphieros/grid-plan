<script setup lang="ts">
import { useGridCoordinates } from "../composables/useGridCoordinates";
import { computed, ref, watch, onMounted, onBeforeUnmount } from "vue";
import type {
  GridViewProps,
  GridViewEvents,
  GridViewSlots,
  GridPlanPlacedItem,
  GridPlanSelection,
  GridPlanPoint,
  GridPlanResizeHandle,
  GridPlanPointerEvent,
  GridPlanLayout,
} from "../types";
import { isDeletable, isLocked, isPlacedItem } from "../types";
import { useItemKeyboard } from "../composables/useItemKeyboard";
import ItemTooltip from "./ItemTooltip.vue";
import { resolveGridIcon } from "../lib/grid-icon";
import { positionDeleteButton } from "../lib/delete-button-position";
import { editFootprint } from "../lib/grid3d-edit";
import { containerScale } from "../lib/container-scale";

const props = withDefaults(defineProps<GridViewProps>(), {
  items: () => [],
  activeEntity: () => ({}),
  readonly: false,
});
const slots = defineSlots<GridViewSlots>();

const emit = defineEmits<GridViewEvents>();

function selectItem(item: GridPlanPlacedItem) {
  if (props.readonly || isLocked(item)) return;
  emit("selectItem", item);
}

// An item's own CSS cursor, where grid-plan shows none of its own: the
// selected item shows "move" instead. Unset means the browser default.
function itemCursor(item: GridPlanPlacedItem) {
  return typeof item.cursor === "string" && item.cursor
    ? item.cursor
    : undefined;
}

// A click on an item that isn't selected: itemClick always, then select.
function clickItem(item: GridPlanPlacedItem) {
  emit("itemClick", item);
  selectItem(item);
}

function triggerAction(rect: GridPlanPoint) {
  if (props.readonly) return;
  emit("triggerAction", rect);
}

function unselect() {
  if (props.readonly) return;
  emit("unselect");
}

const width = computed(() => props.config.gridWidth);
const height = computed(() => props.config.gridHeight);
const SVG = ref<SVGSVGElement | null>(null);

const gridRects = computed(() => {
  const rects = [];
  for (let i = 0; i < height.value; i += 1) {
    for (let j = 0; j < width.value; j += 1) {
      rects.push({
        x: j,
        y: i,
      });
    }
  }
  return rects;
});

function convertElementsToIndividualWalls(element: GridPlanPlacedItem[]) {
  const walls: GridPlanPoint[] = [];
  element.forEach((coordinates) => {
    for (let i = 0; i < coordinates.h; i += 1) {
      for (let j = 0; j < coordinates.w; j += 1) {
        walls.push({
          x: coordinates.x + j,
          y: coordinates.y + i,
        });
      }
    }
  });
  return walls;
}

const { gridCoordinates, axisSpans, cellCoordinates, itemCoordinates } =
  useGridCoordinates(() => props.config);

// Keep all four borders in the same order and use one SVG cell template.
// Neighboring units that share a label form one cell, labelled once.
const coordinateCells = computed(() => {
  const { abs, ord } = axisSpans.value;
  const { gridWidth, gridHeight } = props.config;
  const columns = (y: number, textY: number) =>
    abs.spans.map((span) => ({
      span,
      label: span.label,
      x: span.start,
      y,
      width: span.size,
      height: 1,
      textX: span.start + span.size / 2,
      textY,
      anchor: "middle",
    }));
  const rows = (x: number, textX: number, anchor: string) =>
    ord.spans.map((span) => ({
      span,
      label: span.label,
      x,
      y: span.start,
      width: 1,
      height: span.size,
      textX,
      textY: span.start + span.size / 2 + 0.2,
      anchor,
    }));
  return [
    ...columns(-1, -0.3),
    ...columns(gridHeight, gridHeight + 0.7),
    ...rows(-1, -0.1, "end"),
    ...rows(gridWidth, gridWidth + 0.1, "start"),
  ];
});

const walls = computed(() =>
  convertElementsToIndividualWalls(
    props.items.filter((el) => el.id !== props.activeEntity.id),
  ),
);

const entity = computed<GridPlanSelection>(() =>
  props.readonly || isLocked(props.activeEntity) ? {} : props.activeEntity,
);
const { focusedItem, clearKeyboardFocus, onKeyDown } = useItemKeyboard({
  items: () => props.items,
  selected: () => entity.value,
  readonly: () => props.readonly,
  select: selectItem,
  unselect,
  click: (item) => emit("itemClick", item),
});

const inactiveItems = computed(() =>
  props.items.filter(
    (item) =>
      item !== entity.value &&
      (entity.value.id === undefined || item.id !== entity.value.id),
  ),
);
const displayedItems = computed(() =>
  entity.value.x !== undefined
    ? [...inactiveItems.value, entity.value]
    : inactiveItems.value,
);

const isDown = ref(false);

const resizingHandle = ref<GridPlanResizeHandle | null>(null);

const initialDimensions = ref({ x: 0, y: 0, w: 0, h: 0 });
let startPoint: GridPlanPoint | null = null;
let startGridPoint: GridPlanPoint | null = null;
let editingItem: GridPlanPlacedItem | null = null;
let hasDragged = false;
let suppressClick = false;

function startMove(event: GridPlanPointerEvent) {
  if (props.readonly || !isPlacedItem(entity.value) || !SVG.value) return;
  const pointer = "touches" in event ? event.touches[0] : event;
  startPoint = { x: pointer.clientX, y: pointer.clientY };
  startGridPoint = getSVGCoords(event, SVG.value);
  editingItem = entity.value;
  initialDimensions.value = {
    x: entity.value.x,
    y: entity.value.y,
    w: entity.value.w,
    h: entity.value.h,
  };
  hasDragged = false;
  suppressClick = false;
  isDown.value = true;
}

function clickActive() {
  if (!suppressClick && isPlacedItem(entity.value)) {
    emit("itemClick", entity.value);
    unselect();
  }
  suppressClick = false;
}

function getSVGCoords(evt: GridPlanPointerEvent, svg: SVGSVGElement) {
  const pt = svg.createSVGPoint();
  if ("touches" in evt && evt.touches.length) {
    pt.x = evt.touches[0].clientX;
    pt.y = evt.touches[0].clientY;
  } else {
    pt.x = (evt as MouseEvent).clientX;
    pt.y = (evt as MouseEvent).clientY;
  }

  const svgMatrix = svg.getScreenCTM();
  const transformedPt = pt.matrixTransform(svgMatrix!.inverse());

  return {
    x: transformedPt.x,
    y: transformedPt.y,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function move(e: GridPlanPointerEvent) {
  if (!isDown.value || props.readonly || !isPlacedItem(entity.value)) return;

  const pointer = "touches" in e ? e.touches[0] : e;
  if (
    startPoint &&
    Math.hypot(pointer.clientX - startPoint.x, pointer.clientY - startPoint.y) >
      4
  )
    hasDragged = true;
  if (!hasDragged) return;

  e.preventDefault();

  const coordinates = getSVGCoords(e, SVG.value!);

  const rounded = {
    x: Math.round(coordinates.x),
    y: Math.round(coordinates.y),
  };

  if (resizingHandle.value) {
    resizeEntity(rounded);
  } else {
    const newX = clamp(
      Math.round(initialDimensions.value.x + coordinates.x - startGridPoint!.x),
      0,
      width.value - entity.value.w,
    );

    const newY = clamp(
      Math.round(initialDimensions.value.y + coordinates.y - startGridPoint!.y),
      0,
      height.value - entity.value.h,
    );

    if (isColliding(newX, newY, entity.value.w, entity.value.h)) return;

    entity.value.x = newX;
    entity.value.y = newY;
  }
}

function isColliding(x: number, y: number, w: number, h: number) {
  for (let i = 0; i < w; i += 1) {
    for (let j = 0; j < h; j += 1) {
      if (walls.value.some((wall) => wall.x === x + i && wall.y === y + j)) {
        return true;
      }
    }
  }
  return false;
}

function isOverflowing(x: number, y: number, w: number, h: number) {
  return x + w > width.value || y + h > height.value || x < 0 || y < 0;
}

function drop() {
  if (!isDown.value || props.readonly || !isPlacedItem(entity.value)) return;
  isDown.value = false;
  resizingHandle.value = null;
  suppressClick = hasDragged;
  startPoint = null;
  editingItem = null;
  if (
    (["x", "y", "w", "h"] as const).some(
      (key) => entity.value[key] !== initialDimensions.value[key],
    )
  ) {
    emit("change", entity.value);
  }
}

function cancelEditing() {
  if (!isDown.value) return;
  if (editingItem) Object.assign(editingItem, initialDimensions.value);
  isDown.value = false;
  resizingHandle.value = null;
  startPoint = null;
  startGridPoint = null;
  editingItem = null;
  suppressClick = false;
}
watch(
  () => [
    props.activeEntity,
    props.readonly,
    props.config.gridWidth,
    props.config.gridHeight,
  ],
  cancelEditing,
);

function startResize(handle: GridPlanResizeHandle) {
  if (props.readonly || !isPlacedItem(entity.value)) return;
  startPoint = null;
  hasDragged = true;
  isDown.value = true;
  resizingHandle.value = handle;
  editingItem = entity.value;
  initialDimensions.value = {
    x: entity.value.x,
    y: entity.value.y,
    w: entity.value.w,
    h: entity.value.h,
  };
}

function resizeEntity(coordinates: GridPlanPoint) {
  if (!isPlacedItem(entity.value)) return;
  const next = editFootprint(
    initialDimensions.value,
    coordinates,
    resizingHandle.value,
    props.config,
  );
  if (
    !isColliding(next.x, next.y, next.w, next.h) &&
    !isOverflowing(next.x, next.y, next.w, next.h)
  ) {
    Object.assign(entity.value, next);
  }
}

const deleteButtonFocused = ref(false);
watch(
  () => entity.value.id,
  () => {
    deleteButtonFocused.value = false;
  },
);
const deleteButtonPosition = computed(() => {
  const item = entity.value;
  if (!isPlacedItem(item)) return null;
  return positionDeleteButton(
    {
      left: item.x,
      top: item.y,
      right: item.x + item.w,
      bottom: item.y + item.h,
    },
    { width: width.value, height: height.value },
    0.65,
    props.config.handleSize / 2 + 0.12,
  );
});

function deleteEntity() {
  if (isPlacedItem(entity.value) && isDeletable(entity.value))
    emit("delete", entity.value);
}

const hoveredItem = ref<GridPlanPlacedItem | null>(null);
const gridContainer = ref<HTMLElement | null>(null);

const hoveredEntity = computed(() => {
  const id = (hoveredItem.value ?? props.hintedItem)?.id;
  if (id === undefined) return null;
  if (entity.value.id === id && isPlacedItem(entity.value)) return entity.value;
  return props.items.find((item) => item.id === id) ?? null;
});

const hoverCornerPaths = computed(() => {
  const item = hoveredEntity.value;
  if (!item || item.id === entity.value.id || isDown.value) return [];
  const gap = 0.12;
  const length = 0.25;
  const left = item.x - gap;
  const right = item.x + item.w + gap;
  const top = item.y - gap;
  const bottom = item.y + item.h + gap;
  return [
    `M ${left} ${top + length} V ${top} H ${left + length}`,
    `M ${right - length} ${top} H ${right} V ${top + length}`,
    `M ${left} ${bottom - length} V ${bottom} H ${left + length}`,
    `M ${right - length} ${bottom} H ${right} V ${bottom - length}`,
  ];
});

const tooltipItem = computed(
  () =>
    focusedItem.value ??
    hoveredEntity.value ??
    (entity.value.x !== undefined ? entity.value : null),
);

// Leave room for the focus stroke drawn around the delete button.
const OBSTACLE_MARGIN = 4;
const deleteControl = ref<SVGGElement | null>(null);
function tooltipObstacles() {
  const rect = deleteControl.value?.getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) return [];
  return [
    {
      left: rect.left - OBSTACLE_MARGIN,
      right: rect.right + OBSTACLE_MARGIN,
      top: rect.top - OBSTACLE_MARGIN,
      bottom: rect.bottom + OBSTACLE_MARGIN,
    },
  ];
}

// Client rect of the tooltip item, from the same layout-based frame as the
// icon layer (see svgFrame) so Safari places it correctly under transforms.
function tooltipAnchor() {
  const item = tooltipItem.value;
  const frame = svgFrame.value;
  const container = gridContainer.value;
  if (!item || !frame || !container) return null;
  const outer = container.getBoundingClientRect();
  const k = containerScale(container, outer);
  const toClient = (x: number, y: number) => ({
    x:
      outer.left +
      k.x *
        (container.clientLeft - container.scrollLeft + frame.x + frame.sx * x),
    y:
      outer.top +
      k.y *
        (container.clientTop - container.scrollTop + frame.y + frame.sy * y),
  });
  const start = toClient(item.x, item.y);
  const end = toClient(item.x + item.w, item.y + item.h);
  return {
    left: Math.min(start.x, end.x),
    right: Math.max(start.x, end.x),
    top: Math.min(start.y, end.y),
    bottom: Math.max(start.y, end.y),
  };
}

const itemNameFontSizeRatio = computed(
  () => props.config.itemNameFontSizeRatio ?? 0.4,
);

const itemCoordinatesFontSizeRatio = computed(
  () => props.config.itemCoordinatesFontSizeRatio ?? 0.4,
);

const infoItems = computed(() => {
  if (props.config.showTooltip) {
    return [];
  }

  const result = entity.value.x !== undefined ? [entity.value] : [];

  if (
    hoveredEntity.value &&
    !result.some((item) => item.id === hoveredEntity.value?.id)
  ) {
    result.push(hoveredEntity.value);
  }

  if (
    focusedItem.value &&
    !result.some((item) => item.id === focusedItem.value?.id)
  )
    result.push(focusedItem.value);
  return result;
});

// Label widths, measured up front so that showing a label (hover, selection,
// drag) never has to wait for a measurement. They position labels; they only
// size the viewBox when a label is too wide to fit at all.
const nameWidths = ref(new Map<string, number>());
const coordinatesWidth = ref(0);
const labelContent = computed(() => {
  const names = [...new Set(props.items.map((item) => item.description ?? ""))];
  // The longest label on each axis gives the widest coordinates label.
  const longest = (labels: (string | number)[]) =>
    labels.reduce<number>(
      (best, label, i) =>
        String(label).length > String(labels[best]).length ? i : best,
      0,
    );
  const cell = cellCoordinates(
    longest(gridCoordinates.value.abs),
    longest(gridCoordinates.value.ord),
  );
  const separator = props.config.coordinatesRangeSeparator ?? ", ";
  return {
    names: names.map((text) => ({ text, size: itemNameFontSizeRatio.value })),
    coordinates: {
      text: `${cell}${separator}${cell}`,
      size: itemCoordinatesFontSizeRatio.value,
    },
  };
});

// getComputedTextLength() returns 0 while the SVG is not rendered (e.g. an
// ancestor has display: none). Fall back to an estimate, then measure again
// once the grid is laid out.
let labelsMeasuredHidden = false;

function measureLabels() {
  const svg = SVG.value;
  if (!svg) return;
  const probe = document.createElementNS("http://www.w3.org/2000/svg", "text");
  probe.style.visibility = "hidden";
  probe.setAttribute("font-family", props.config.fontFamily || "Arial");
  svg.appendChild(probe);
  let hidden = false;
  const measure = ({ text, size }: { text: string; size: number }) => {
    const estimate = text.length * size;
    if (typeof probe.getComputedTextLength !== "function") return estimate;
    probe.textContent = text;
    probe.setAttribute("font-size", String(size));
    const measured = probe.getComputedTextLength();
    if (measured > 0 || !text.trim()) return measured;
    hidden = true;
    return estimate;
  };
  try {
    const { names, coordinates } = labelContent.value;
    nameWidths.value = new Map(names.map((name) => [name.text, measure(name)]));
    coordinatesWidth.value = measure(coordinates);
  } finally {
    probe.remove();
  }
  labelsMeasuredHidden = hidden;
}

watch([labelContent, () => props.config.fontFamily, SVG], measureLabels, {
  flush: "post",
  immediate: true,
});

// Maps SVG user units to pixels inside the grid container, for the HTML
// layer drawn over the SVG. Null while the SVG is not laid out.
//
// Built from layout values only (offsets, layout sizes, viewBox), never from
// getScreenCTM(): Safari's screen matrix ignores ancestor CSS transforms (e.g.
// a dialog animating its scale) while client rects include them. Positions in
// container pixels are unaffected by such transforms, so the layer moves and
// scales with the SVG and never needs re-measuring when an ancestor moves.
const svgFrame = ref<{ x: number; y: number; sx: number; sy: number } | null>(
  null,
);
function updateSvgFrame() {
  const svg = SVG.value;
  const container = gridContainer.value;
  const box = viewBoxRect.value;
  if (!svg || !container) {
    svgFrame.value = null;
    return;
  }
  const outer = container.getBoundingClientRect();
  const inner = svg.getBoundingClientRect();
  const k = containerScale(container, outer);
  // Client sizes are fractional; clientWidth/clientHeight are rounded.
  const width = inner.width / k.x;
  const height = inner.height / k.y;
  if (!k.x || !k.y || !width || !height || !box.width || !box.height) {
    svgFrame.value = null;
    emitLayout(container, null);
    return;
  }
  // The root SVG uses the default preserveAspectRatio: xMidYMid meet.
  const scale = Math.min(width / box.width, height / box.height);
  const next = {
    x:
      (inner.left - outer.left) / k.x -
      container.clientLeft +
      container.scrollLeft +
      (width - box.width * scale) / 2 -
      box.x * scale,
    y:
      (inner.top - outer.top) / k.y -
      container.clientTop +
      container.scrollTop +
      (height - box.height * scale) / 2 -
      box.y * scale,
    sx: scale,
    sy: scale,
  };
  emitLayout(container, next);
  const previous = svgFrame.value;
  if (
    !previous ||
    (Object.keys(next) as (keyof typeof next)[]).some(
      (key) => Math.abs(next[key] - previous[key]) > 0.01,
    )
  )
    svgFrame.value = next;
}

// Where the axis label row and column start in the GridPlan root (the
// container's offset parent), for apps that align their own UI with them.
let lastLayout: GridPlanLayout | null = null;
function emitLayout(
  container: HTMLElement,
  frame: { x: number; y: number; sx: number; sy: number } | null,
) {
  const next = frame && {
    gridTop:
      container.offsetTop +
      container.clientTop -
      container.scrollTop +
      frame.y -
      frame.sy,
    gridLeft:
      container.offsetLeft +
      container.clientLeft -
      container.scrollLeft +
      frame.x -
      frame.sx,
    cellSize: frame.sx,
  };
  const same =
    next && lastLayout
      ? (Object.keys(next) as (keyof GridPlanLayout)[]).every(
          (key) => Math.abs(next[key] - lastLayout![key]) <= 0.01,
        )
      : next === lastLayout;
  if (same) return;
  lastLayout = next;
  emit("layout", next);
}

/** Absolutely positions a box of `size` user units at (x, y). */
function layerStyle(x: number, y: number, size: number, content: number) {
  const frame = svgFrame.value!;
  return {
    position: "absolute" as const,
    left: "0",
    top: "0",
    width: `${content}px`,
    height: `${content}px`,
    transformOrigin: "0 0",
    transform: `translate(${frame.x + frame.sx * x}px, ${frame.y + frame.sy * y}px) scale(${(frame.sx * size) / content}, ${(frame.sy * size) / content})`,
  };
}

const htmlLayer = computed(() => {
  if (!svgFrame.value) return [];
  const entries: {
    key: string;
    placedItem?: GridPlanPlacedItem;
    deleteItem?: GridPlanPlacedItem;
    style: Record<string, string>;
  }[] = [];
  if (slots.componentIcon && props.config.showIcons !== false)
    for (const { item, icon } of decoratedItems.value) {
      if (icon || item.x === undefined) continue;
      entries.push({
        key: `icon-${item.id}`,
        placedItem: item,
        style: {
          ...layerStyle(
            item.x + item.w / 2 - 0.5,
            item.y + item.h / 2 - 0.5,
            1,
            32,
          ),
          opacity: String(
            entity.value.id !== undefined && entity.value.id !== item.id
              ? props.config.nonSelectedOpacity
              : 1,
          ),
        },
      });
    }
  const button = deleteButtonPosition.value;
  const selected = entity.value;
  if (
    slots.deleteIcon &&
    button &&
    !props.readonly &&
    isPlacedItem(selected) &&
    isDeletable(selected)
  )
    entries.push({
      key: "delete",
      deleteItem: selected,
      style: layerStyle(button.x + 0.13, button.y + 0.13, 0.39, 16),
    });
  return entries;
});

// Ancestor transforms don't change the frame, but a grid mounted while scaled
// to nothing has none to measure: measure again when an animation ends.
const remeasure = () => updateSvgFrame();
let resizeObserver: ResizeObserver | null = null;
onMounted(() => {
  updateSvgFrame();
  document.addEventListener("transitionend", remeasure, true);
  document.addEventListener("animationend", remeasure, true);
  if (typeof ResizeObserver === "undefined" || !gridContainer.value) return;
  resizeObserver = new ResizeObserver(() => {
    if (labelsMeasuredHidden) measureLabels();
    updateSvgFrame();
  });
  resizeObserver.observe(gridContainer.value);
  if (SVG.value) resizeObserver.observe(SVG.value);
  // Content above the grid (3D view, slots) moves it inside the root.
  const root = gridContainer.value.offsetParent;
  if (root) resizeObserver.observe(root);
});
onBeforeUnmount(() => {
  document.removeEventListener("transitionend", remeasure, true);
  document.removeEventListener("animationend", remeasure, true);
  resizeObserver?.disconnect();
  resizeObserver = null;
});

function infoLabelWidth(item: GridPlanPlacedItem) {
  const text = item.description ?? "";
  return Math.max(
    nameWidths.value.get(text) ?? text.length * itemNameFontSizeRatio.value,
    coordinatesWidth.value,
  );
}

const LABEL_PADDING = 0.25;

// Fixed so that placing, removing or renaming items does not rescale the grid.
// It only grows when a label is wider than the grid and cannot fit anywhere.
const horizontalMargin = computed(() => {
  const widest = Math.max(coordinatesWidth.value, ...nameWidths.value.values());
  return Math.max(
    2,
    (widest - width.value) / 2 + LABEL_PADDING,
    (props.config.handleSize ?? 0.3) / 2 + 0.25,
  );
});

// Centre labels under their item, sliding them inwards near an edge so they
// stay inside the viewBox. Both lines share one x so they stay aligned.
function infoLabelX(item: GridPlanPlacedItem) {
  const half = infoLabelWidth(item) / 2;
  const min = -horizontalMargin.value + LABEL_PADDING + half;
  const max = width.value + horizontalMargin.value - LABEL_PADDING - half;
  if (min > max) return width.value / 2;
  return Math.min(max, Math.max(min, item.x + item.w / 2));
}

const viewBoxRect = computed(() => {
  const horizontal = horizontalMargin.value;
  const top =
    Math.max(2, (props.config.handleSize ?? 0.3) / 2 + 0.25) +
    Math.max(
      0,
      -props.config.itemNameOffsetY,
      -props.config.itemCoordinatesOffsetY,
    );
  const bottom =
    Math.max(
      2,
      1.8 +
        itemNameFontSizeRatio.value +
        itemCoordinatesFontSizeRatio.value * 1.3,
    ) +
    Math.max(
      0,
      props.config.itemNameOffsetY,
      props.config.itemCoordinatesOffsetY,
    );
  return {
    x: -horizontal,
    y: -top,
    width: width.value + horizontal * 2,
    height: height.value + top + bottom,
  };
});
const viewport = computed(() => {
  const { x, y, width, height } = viewBoxRect.value;
  return `${x} ${y} ${width} ${height}`;
});

// A new viewBox rescales the SVG even when its box keeps the same size.
watch(viewport, updateSvgFrame, { flush: "post" });

function itemInfoTop(item: GridPlanPlacedItem) {
  const top = item.y + item.h + 0.5;
  const end =
    top +
    itemNameFontSizeRatio.value +
    0.3 +
    itemCoordinatesFontSizeRatio.value;
  return end < height.value ? top : Math.max(top, height.value + 1.3);
}

const hoveredRect = ref<GridPlanPoint | null>(null);

// Spans of the hovered column and row: the crosshair covers whole spans.
const hoveredSpans = computed(() => {
  if (props.readonly || isDown.value || !hoveredRect.value) return null;
  const { abs, ord } = axisSpans.value;
  const column = abs.at[hoveredRect.value.x];
  const row = ord.at[hoveredRect.value.y];
  return column && row ? { column, row } : null;
});

function inCrosshair(cell: GridPlanPoint) {
  const spans = hoveredSpans.value;
  if (!spans) return false;
  const { column, row } = spans;
  return (
    (cell.x >= column.start && cell.x < column.start + column.size) ||
    (cell.y >= row.start && cell.y < row.start + row.size)
  );
}

const highlightedCoordinates = computed(() => {
  if (!hoveredRect.value) return "";
  return cellCoordinates(hoveredRect.value.x, hoveredRect.value.y);
});

const highlightedTooltipPosition = computed(() => {
  if (!hoveredRect.value) return null;
  let x = hoveredRect.value.x + 0.5,
    y = hoveredRect.value.y + 2,
    textAnchor = "middle";
  if (hoveredRect.value.x === 0) {
    x = hoveredRect.value.x + 1.2;
    y = hoveredRect.value.y + 0.7;
    textAnchor = "start";
  } else if (hoveredRect.value.x === props.config.gridWidth - 1) {
    x = hoveredRect.value.x - 0.2;
    y = hoveredRect.value.y + 0.7;
    textAnchor = "end";
  }
  if (hoveredRect.value.y === props.config.gridHeight - 1) {
    y = hoveredRect.value.y - 0.5;
  }
  return {
    x,
    y,
    textAnchor,
  };
});

const decoratedItems = computed(() =>
  displayedItems.value.map((item) => ({
    item,
    icon: props.config.showIcons === false ? null : resolveGridIcon(item.icon),
  })),
);

function getTexturePatternId(item: GridPlanPlacedItem) {
  return `grid-plan-texture-${item.id ?? `${item.x}-${item.y}-${item.w}-${item.h}`}`;
}

function getItemFill(item: GridPlanPlacedItem) {
  if (item.texture?.src) {
    return `url(#${getTexturePatternId(item)})`;
  }

  return item.color || "#FFFFFF";
}
</script>

<template>
  <div
    tabindex="0"
    aria-label="2D grid editor"
    @keydown="onKeyDown"
    @blur="clearKeyboardFocus"
    @pointerdown="clearKeyboardFocus"
    @pointermove="clearKeyboardFocus"
    :style="{
      width: '100%',
      maxWidth: '100%',
      height: '100%',
      position: 'relative',
      overflowX: 'hidden',
      resize: 'horizontal',
    }"
    class="grid-plan-grid"
    ref="gridContainer"
  >
    <svg
      :viewBox="viewport"
      ref="SVG"
      @mousemove="move"
      @mouseup="drop"
      @touchmove="move"
      @touchend="drop"
      :style="{
        overflow: 'visible',
        fontFamily: config.fontFamily,
        // Scaled SVG text must not inherit the page's spacing.
        letterSpacing: 'normal',
        wordSpacing: 'normal',
        width: '100%',
      }"
    >
      <!-- GRID COORDINATES -->
      <g v-for="cell in coordinateCells">
        <rect
          :x="cell.x"
          :y="cell.y"
          :height="cell.height"
          :width="cell.width"
          :fill="
            config.showCrosshair !== false &&
            (hoveredSpans?.column === cell.span ||
              hoveredSpans?.row === cell.span)
              ? config.crosshairBackground
              : config.coordinatesBackground
          "
          :stroke="config.gridStroke"
          :stroke-width="config.gridStrokeWidth"
        />
        <text
          :x="cell.textX"
          :y="cell.textY"
          :text-anchor="cell.anchor"
          :fill="
            hoveredSpans?.column === cell.span ||
            hoveredSpans?.row === cell.span
              ? config.gridHighlightColor
              : config.coordinatesColor
          "
          font-size="0.5"
          style="user-select: none"
        >
          {{ cell.label }}
        </text>
      </g>

      <!-- GRID RECTS -->
      <rect
        v-for="rect in gridRects"
        :x="rect.x"
        :y="rect.y"
        :height="1"
        :width="1"
        :stroke="config.gridStroke"
        :stroke-width="config.gridStrokeWidth"
        :fill="
          config.showCrosshair !== false && inCrosshair(rect)
            ? config.crosshairBackground
            : config.gridFill
        "
        @click="triggerAction(rect)"
        @mouseover="hoveredRect = rect"
        @mouseleave="hoveredRect = null"
      />

      <rect
        v-if="!readonly && hoveredRect && !isDown"
        style="pointer-events: none"
        :x="hoveredRect.x"
        :y="hoveredRect.y"
        :height="1"
        :width="1"
        :stroke="config.gridHighlightColor"
        :stroke-width="config.gridStrokeWidth * 2"
        :fill="config.theme === 'light' ? '#2563EB20' : '#FFFFFF20'"
      />

      <!-- WALLS -->
      <rect
        v-for="wall in walls"
        :x="wall.x"
        :y="wall.y"
        :height="1"
        :width="1"
        fill="transparent"
      />

      <rect
        v-for="placedItem in inactiveItems"
        :x="placedItem.x"
        :y="placedItem.y"
        :height="placedItem.h"
        :width="placedItem.w"
        :fill="getItemFill(placedItem)"
        :stroke="config.gridStroke"
        :stroke-width="config.gridStrokeWidth"
        @mouseenter="
          hoveredItem = placedItem;
          hoveredRect = null;
        "
        @mouseleave="hoveredItem = null"
        @click="clickItem(placedItem)"
        class="grid-plan-item"
        :data-item-id="placedItem.id"
        :style="{
          opacity:
            entity.id !== undefined && entity.id !== placedItem.id
              ? config.nonSelectedOpacity
              : 1,
          cursor: itemCursor(placedItem),
        }"
      />

      <defs>
        <radialGradient id="entityGradient" cx="30%" cy="30%" fx="0%" fy="0%">
          <stop offset="0%" stop-color="#FFFFFF00" />
          <stop offset="100%" stop-color="#FFFFFF20" />
        </radialGradient>

        <template v-for="placedItem in displayedItems">
          <pattern
            v-if="placedItem.x !== undefined && placedItem.texture?.src"
            :id="getTexturePatternId(placedItem)"
            patternUnits="objectBoundingBox"
            patternContentUnits="objectBoundingBox"
            width="1"
            height="1"
          >
            <image
              :href="placedItem.texture.src"
              x="0"
              y="0"
              width="1"
              height="1"
              preserveAspectRatio="none"
            />
          </pattern>
        </template>
      </defs>

      <g v-if="config.useGradient">
        <rect
          v-for="placedItem in inactiveItems"
          :x="placedItem.x + 0.2"
          :y="placedItem.y + 0.2"
          :height="placedItem.h - 0.4"
          :width="placedItem.w - 0.4"
          fill="url(#entityGradient)"
          stroke="none"
          style="pointer-events: none"
        />
      </g>

      <!-- ACTIVE ENTITY -->
      <rect
        v-if="entity.x !== undefined"
        :x="entity.x"
        :y="entity.y"
        :width="entity.w"
        :height="entity.h"
        :fill="getItemFill(entity)"
        :stroke="config.gridStroke"
        :stroke-width="config.gridStrokeWidth"
        @mouseenter="
          hoveredItem = entity;
          hoveredRect = null;
        "
        @mouseleave="hoveredItem = null"
        @mousedown="startMove"
        @touchstart="startMove"
        @click="clickActive"
        class="grid-plan-item grid-plan-item--selected"
        :data-item-id="entity.id"
        :style="`cursor: move; ${config.useShadow ? '-webkit-filter: drop-shadow(0px 1px 0.5px rgba(0, 0, 0, 0.6)); filter: drop-shadow(0px 0px 0.5px rgba(0, 0, 0, 0.6))' : ''}`"
      />

      <g v-if="config.useGradient && entity.x !== undefined">
        <rect
          :x="entity.x + 0.2"
          :y="entity.y + 0.2"
          :height="entity.h - 0.4"
          :width="entity.w - 0.4"
          fill="url(#entityGradient)"
          stroke="none"
          style="pointer-events: none"
        />
      </g>

      <g v-for="{ item: placedItem, icon } in decoratedItems">
        <text
          v-if="placedItem.x !== undefined && slots.componentText"
          :x="placedItem.x + placedItem.w / 2"
          :y="placedItem.y + placedItem.h / 2 + 0.2"
          :font-size="0.6"
          :fill="placedItem.iconColor || config.iconColor"
          text-anchor="middle"
          :style="`opacity:${entity.id !== undefined ? (entity.id === placedItem.id ? '1' : config.nonSelectedOpacity) : '1'}; pointer-events: none; user-select: none`"
        >
          <slot
            name="componentText"
            v-bind="{ placedItem, iconColor: config.iconColor }"
          />
        </text>
        <svg
          v-if="icon"
          class="grid-plan-component-icon"
          :x="placedItem.x + placedItem.w / 2 - 0.5"
          :y="placedItem.y + placedItem.h / 2 - 0.5"
          width="1"
          height="1"
          :viewBox="icon.viewBox"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          :style="{
            color: placedItem.iconColor || config.iconColor,
            opacity:
              entity.id !== undefined && entity.id !== placedItem.id
                ? config.nonSelectedOpacity
                : 1,
            pointerEvents: 'none',
          }"
        >
          <path
            v-for="(path, index) in icon.paths"
            :key="index"
            :d="path"
            :fill="icon.fill"
            :stroke="icon.stroke"
            :stroke-width="icon.strokeWidth"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </g>

      <g
        v-if="hoverCornerPaths.length"
        class="grid-plan-hover-corners"
        fill="none"
        :stroke="config.handleFill"
        stroke-width="0.06"
        stroke-linecap="square"
        style="pointer-events: none"
        aria-hidden="true"
      >
        <g :stroke="config.gridFill" stroke-width="0.1">
          <path
            v-for="(path, index) in hoverCornerPaths"
            :key="index"
            :d="path"
          />
        </g>
        <path
          v-for="(path, index) in hoverCornerPaths"
          :key="index"
          :d="path"
        />
      </g>

      <!-- HANDLES -->
      <g v-if="entity.x !== undefined && !readonly">
        <rect
          :x="entity.x - config.handleSize / 2"
          :y="entity.y - config.handleSize / 2"
          :fill="config.handleFill"
          :stroke="config.gridFill"
          :stroke-width="config.handleSize / 10"
          :height="config.handleSize"
          :width="config.handleSize"
          @mousedown.prevent="startResize('top-left')"
          @touchstart.prevent="startResize('top-left')"
          style="cursor: nwse-resize"
        />
        <rect
          :x="entity.x + entity.w - config.handleSize / 2"
          :y="entity.y - config.handleSize / 2"
          :fill="config.handleFill"
          :stroke="config.gridFill"
          :stroke-width="config.handleSize / 10"
          :height="config.handleSize"
          :width="config.handleSize"
          @mousedown.prevent="startResize('top-right')"
          @touchstart.prevent="startResize('top-right')"
          style="cursor: nesw-resize"
        />
        <rect
          :x="entity.x - config.handleSize / 2"
          :y="entity.y + entity.h - config.handleSize / 2"
          :fill="config.handleFill"
          :stroke="config.gridFill"
          :stroke-width="config.handleSize / 10"
          :height="config.handleSize"
          :width="config.handleSize"
          @mousedown.prevent="startResize('bottom-left')"
          @touchstart.prevent="startResize('bottom-left')"
          style="cursor: nesw-resize"
        />
        <rect
          :x="entity.x + entity.w - config.handleSize / 2"
          :y="entity.y + entity.h - config.handleSize / 2"
          :fill="config.handleFill"
          :stroke="config.gridFill"
          :stroke-width="config.handleSize / 10"
          :height="config.handleSize"
          :width="config.handleSize"
          @mousedown.prevent="startResize('bottom-right')"
          @touchstart.prevent="startResize('bottom-right')"
          style="cursor: nwse-resize"
        />
      </g>

      <!-- BUTTONS -->
      <g
        v-if="!readonly && isDeletable(entity) && deleteButtonPosition"
        class="grid-plan-delete-control"
        ref="deleteControl"
        :data-position="deleteButtonPosition.side"
        :transform="`translate(${deleteButtonPosition.x} ${deleteButtonPosition.y})`"
      >
        <rect
          class="grid-plan-delete-button"
          x="0"
          y="0"
          width="0.65"
          height="0.65"
          :fill="config.theme === 'light' ? '#475569CC' : '#CCCCCC66'"
          :stroke="config.handleFill"
          :stroke-width="deleteButtonFocused ? 0.07 : 0.025"
          @focus="deleteButtonFocused = true"
          @blur="deleteButtonFocused = false"
          role="button"
          tabindex="0"
          @keydown.enter.stop.prevent="deleteEntity"
          @keydown.space.stop.prevent="deleteEntity"
          :aria-label="`Delete ${entity.description ?? 'item'}`"
          @mousedown.stop.prevent
          @click.stop="deleteEntity"
          style="cursor: pointer; outline: none; outline-width: 0"
        />
        <svg
          v-if="!slots.deleteIcon"
          x="0.13"
          y="0.13"
          width="0.39"
          height="0.39"
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
          style="pointer-events: none"
        >
          <path
            d="M3 6H21 M9 6V3H15V6 M5 6L6 21H18L19 6 M10 10V17 M14 10V17"
            stroke="white"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </g>

      <!-- TOOLTIPS -->
      <text
        v-if="!readonly && hoveredRect && !isDown && highlightedTooltipPosition"
        :text-anchor="highlightedTooltipPosition.textAnchor"
        :x="highlightedTooltipPosition.x"
        :y="highlightedTooltipPosition.y"
        :font-size="0.6"
        :fill="config.gridHighlightColor"
        style="user-select: none"
      >
        {{ highlightedCoordinates }}
      </text>

      <rect
        v-if="focusedItem"
        class="grid-plan-keyboard-focus"
        :x="focusedItem.x"
        :y="focusedItem.y"
        :width="focusedItem.w"
        :height="focusedItem.h"
        fill="none"
        :stroke="config.gridHighlightColor"
        :stroke-width="config.gridStrokeWidth * 2 + 0.04"
        stroke-dasharray="0.15 0.1"
        style="pointer-events: none"
      />

      <g
        v-for="infoItem in infoItems"
        :key="infoItem.id"
        class="grid-plan-item-info"
        style="pointer-events: none"
      >
        <text
          :x="infoLabelX(infoItem)"
          :y="
            itemInfoTop(infoItem) +
            itemNameFontSizeRatio +
            config.itemNameOffsetY
          "
          :font-size="itemNameFontSizeRatio"
          :fill="config.tooltipColor"
          :stroke="config.theme === 'light' ? 'transparent' : 'black'"
          :stroke-width="0.011"
          style="pointer-events: none; user-select: none"
          text-anchor="middle"
        >
          {{ infoItem.description }}
        </text>
        <text
          :x="infoLabelX(infoItem)"
          :y="
            itemInfoTop(infoItem) +
            0.3 +
            itemNameFontSizeRatio +
            itemCoordinatesFontSizeRatio +
            config.itemCoordinatesOffsetY
          "
          :font-size="itemCoordinatesFontSizeRatio"
          :fill="config.tooltipColor"
          style="pointer-events: none; user-select: none"
          :stroke="config.theme === 'light' ? 'transparent' : 'black'"
          :stroke-width="0.011"
          text-anchor="middle"
        >
          {{ itemCoordinates(infoItem) }}
        </text>
      </g>
    </svg>
    <!-- Slot icons are HTML, drawn over the SVG rather than inside a
         foreignObject: Safari misplaces foreignObject content that has its own
         layer (position, transform, ...), which many icon components use. -->
    <div
      v-if="htmlLayer.length"
      class="grid-plan-icon-layer"
      aria-hidden="true"
      style="
        position: absolute;
        left: 0;
        top: 0;
        width: 0;
        height: 0;
        overflow: visible;
        pointer-events: none;
        user-select: none;
      "
    >
      <template v-for="entry in htmlLayer" :key="entry.key">
        <div
          v-if="entry.placedItem"
          class="grid-plan-component-icon"
          :data-item-id="entry.placedItem.id"
          :style="{
            ...entry.style,
            display: 'grid',
            placeItems: 'center',
            fontSize: '22.4px',
            lineHeight: 1,
            color: entry.placedItem.iconColor || config.iconColor,
          }"
        >
          <slot
            name="componentIcon"
            v-bind="{
              placedItem: entry.placedItem,
              iconColor: config.iconColor,
              maxSize: 32,
            }"
          />
        </div>
        <div
          v-else-if="entry.deleteItem"
          class="grid-plan-delete-icon"
          :style="{
            ...entry.style,
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden',
            color: 'white',
          }"
        >
          <slot name="deleteIcon" :item="entry.deleteItem" />
        </div>
      </template>
    </div>
    <ItemTooltip
      :config="config"
      v-if="config.showTooltip && tooltipItem"
      :item="tooltipItem"
      :container="gridContainer"
      :get-anchor="tooltipAnchor"
      :get-obstacles="tooltipObstacles"
      :coordinates="itemCoordinates(tooltipItem)"
      view="2d"
      :is-selected="tooltipItem.id === entity.id"
      :preferred="config.tooltipPosition"
      :color="config.tooltipColor"
      :font-family="config.fontFamily"
    >
      <template v-if="$slots.tooltip" #default="slotProps"
        ><slot name="tooltip" v-bind="slotProps"
      /></template>
    </ItemTooltip>
  </div>
</template>
