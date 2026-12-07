import type { Component, MaybeRefOrGetter, VNodeChild } from "vue";
import type { GridPlanConfig, GridPlanResolvedConfig } from "./config";
export type {
  GridPlanConfig,
  GridPlanResolvedConfig,
  GridPlanCoordinateType,
  GridPlanAxisFormatter,
  GridPlanCoordinatesFormatter,
  GridPlanTooltipPosition,
  GridPlanTheme,
} from "./config";

export type Coordinates = { x?: number; y?: number };
export type ItemSize = { w?: number; h?: number; depth?: number };
export type GridPlanIcon =
  | string
  | string[]
  | {
      paths: string | string[];
      viewBox?: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
    };
export interface GridPlanTexture {
  src: string;
  repeatX?: number;
  repeatY?: number;
  rotation?: number;
  metalness?: number;
  roughness?: number;
}
export interface GridPlanItemType {
  typeId: string | number;
  description: string;
  color?: string;
  icon?: GridPlanIcon;
  iconColor?: string;
  depth?: number;
  /** CSS cursor for every item of this type; see GridPlanItem.cursor. */
  cursor?: string;
  [key: string]: unknown;
}
export interface GridPlanItem extends Coordinates, ItemSize {
  typeId: string | number;
  id?: string | number;
  color?: string;
  description?: string;
  icon?: GridPlanIcon;
  iconColor?: string;
  texture?: GridPlanTexture;
  /**
   * Can't be selected, moved, resized or deleted, by pointer or keyboard. It
   * still gets keyboard focus, hover, its tooltip, hints and `itemClick`.
   */
  locked?: boolean;
  /** When false, the item has no delete control and can't be deleted. */
  deletable?: boolean;
  /**
   * CSS cursor over the item, where grid-plan shows none of its own: items
   * that can be dragged or resized keep "move" and the resize cursors.
   */
  cursor?: string;
  [key: string]: unknown;
}
export type GridPlanFootprint = { x: number; y: number; w: number; h: number };
export type GridPlanPlacedItem = GridPlanItem &
  GridPlanFootprint & { id: string | number };
export type GridPlanSelection =
  | GridPlanPlacedItem
  | {
      id?: undefined;
      typeId?: undefined;
      x?: undefined;
      y?: undefined;
      w?: undefined;
      h?: undefined;
      depth?: undefined;
      description?: undefined;
      color?: undefined;
      icon?: undefined;
      iconColor?: undefined;
      texture?: undefined;
    };
export interface GridPlanOptions {
  placedItems?: MaybeRefOrGetter<GridPlanItem[]>;
  availableTypes?: MaybeRefOrGetter<GridPlanItemType[]>;
  config?: MaybeRefOrGetter<GridPlanConfig>;
  readonly?: MaybeRefOrGetter<boolean>;
}
export type GridPlanController = ReturnType<
  typeof import("./composables/useGridPlan").useGridPlan
>;
export interface GridPlanControlProps {
  plan: GridPlanController;
  title?: string;
  accordion?: boolean;
}
declare const renderer3dBrand: unique symbol;
/** The 3D renderer exported by `grid-plan/3d`. */
export type GridPlanRenderer3d = Component & {
  readonly [renderer3dBrand]: true;
};
export interface GridPlanProps {
  plan?: GridPlanController;
  /**
   * Required to display the 3D layout (`showGrid3d`). Import it from
   * `grid-plan/3d`, which needs the optional `three` peer dependency.
   */
  renderer3d?: GridPlanRenderer3d;
  placedItems?: GridPlanItem[];
  availableTypes?: GridPlanItemType[];
  config?: GridPlanConfig;
  readonly?: boolean;
}
export interface GridViewProps {
  items?: GridPlanPlacedItem[];
  activeEntity?: GridPlanSelection;
  hintedItem?: GridPlanPlacedItem | null;
  config: GridPlanResolvedConfig;
  readonly?: boolean;
}
export interface GridPlanExpose {
  deleteItem(item: GridPlanPlacedItem): void;
  focusItem(item: GridPlanPlacedItem): void;
  hintItem(item: GridPlanPlacedItem | null): void;
  getActiveItem(): GridPlanSelection;
  getFocusState(item: GridPlanItem): boolean;
  getItems(): GridPlanPlacedItem[];
  selectItem(item: GridPlanPlacedItem): void;
  setActiveType(type: GridPlanItemType): void;
  unselect(): void;
}
export type ItemAction<T extends GridPlanItem = GridPlanItem> = ((
  item: Readonly<T>,
) => void) &
  (() => void);
export type ItemStateGetter<T extends GridPlanItem = GridPlanItem> = ((
  item: Readonly<T>,
) => boolean) &
  (() => boolean);
export interface GridPlanDisplayCoordinates {
  x: string;
  y: string;
  label: string;
}
export interface GridPlanTooltipSlotProps<
  T extends GridPlanItem = GridPlanPlacedItem,
> {
  item: T;
  coordinates: string;
  displayCoordinates?: GridPlanDisplayCoordinates;
  isSelected: boolean;
  view: "2d" | "3d";
}
export type GridPlanEvents = {
  change: [item: GridPlanPlacedItem];
  delete: [item: GridPlanPlacedItem];
  select: [item: GridPlanPlacedItem];
  unselect: [];
  created: [item: GridPlanPlacedItem];
  selectType: [type: GridPlanItemType];
  /** Every click or Enter on an item, locked or read-only included. */
  itemClick: [item: GridPlanPlacedItem];
};
/** Events of the GridPlan component: the controller's, plus layout. */
export type GridPlanComponentEvents = GridPlanEvents & {
  /** Position of the 2D grid, when it changes; null while not laid out. */
  layout: [layout: GridPlanLayout | null];
};
export type GridViewEvents = {
  change: [item: GridPlanPlacedItem];
  selectItem: [item: GridPlanPlacedItem];
  triggerAction: [point: GridPlanPoint];
  delete: [item: GridPlanPlacedItem];
  unselect: [];
  hoverSquare: [point: GridPlanPoint];
  hoverItem: [item: GridPlanPlacedItem];
  itemClick: [item: GridPlanPlacedItem];
  layout: [layout: GridPlanLayout | null];
};
/** Position of the 2D grid in the GridPlan root, in CSS pixels. */
export interface GridPlanLayout {
  /** From the top of the component to the top of the axis label row. */
  gridTop: number;
  /** From the left of the component to the left of the axis label column. */
  gridLeft: number;
  /** Size of one grid unit. */
  cellSize: number;
}
export type GridPlanPoint = { x: number; y: number };
export type GridPlanResizeHandle =
  "top-left" | "top-right" | "bottom-left" | "bottom-right";
export type GridPlanPointerEvent = MouseEvent | TouchEvent;
export interface GridPlanIconSlotProps {
  placedItem: GridPlanPlacedItem;
  maxSize: number;
  iconColor: string;
}
export interface GridPlanInventorySlotProps {
  item: GridPlanPlacedItem;
  displayCoordinates: GridPlanDisplayCoordinates;
  deleteItem: () => void;
  focusItem: () => void;
  hintItem: () => void;
  clearHint: () => void;
  isFocused: boolean;
}
export interface GridPlanMenuSlotProps {
  availableType: GridPlanItemType;
  isActive: boolean;
  selectType: () => void;
}
export interface GridPlanBeforeSlotProps {
  items: GridPlanPlacedItem[];
  deleteItem: GridPlanExpose["deleteItem"];
  focusItem: GridPlanExpose["focusItem"];
  hintItem: GridPlanExpose["hintItem"];
  getFocusState: GridPlanExpose["getFocusState"];
  activeEntity: GridPlanSelection;
  displayCoordinates: (item: GridPlanPlacedItem) => GridPlanDisplayCoordinates;
}
export interface GridPlanSlots {
  before?: (scope: GridPlanBeforeSlotProps) => VNodeChild;
  after?: (scope: GridPlanBeforeSlotProps) => VNodeChild;
  availableType?: (
    scope: Omit<GridPlanMenuSlotProps, "selectType">,
  ) => VNodeChild;
  inventory?: (scope: GridPlanInventorySlotProps) => VNodeChild;
  componentIcon?: (scope: GridPlanIconSlotProps) => VNodeChild;
  componentText?: (scope: {
    placedItem: GridPlanPlacedItem;
    iconColor: string;
  }) => VNodeChild;
  deleteIcon?: (scope: { item: GridPlanPlacedItem }) => VNodeChild;
  tooltip?: (scope: GridPlanTooltipSlotProps) => VNodeChild;
}
export type GridViewSlots = Pick<
  GridPlanSlots,
  "componentIcon" | "componentText" | "deleteIcon" | "tooltip"
>;
export function isPlacedItem(value: unknown): value is GridPlanPlacedItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<GridPlanPlacedItem>;
  return (
    typeof item.x === "number" &&
    typeof item.y === "number" &&
    typeof item.w === "number" &&
    typeof item.h === "number"
  );
}

export function isLocked(item: unknown) {
  return !!item && (item as GridPlanItem).locked === true;
}

/** Locked items can't be deleted either. */
export function isDeletable(item: unknown) {
  return (
    !!item && !isLocked(item) && (item as GridPlanItem).deletable !== false
  );
}
