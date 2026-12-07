import {
  GridPlan,
  GridPlanMenu,
  GridPlanInventory,
  useGridPlan,
  defaultConfig,
  resolveConfig,
  formatCoordinate,
  parseCoordinate,
  icons,
  getIcon,
} from "grid-plan";
import { Grid3d } from "grid-plan/3d";
import type { GridPlanProps, GridPlanRenderer3d } from "grid-plan";
import type {
  GridPlanAxisFormatter,
  GridPlanCoordinatesFormatter,
  GridPlanIconName,
  GridPlanLayout,
  GridPlanResolvedIcon,
  GridPlanConfig,
  GridPlanTheme,
  GridPlanItem,
  GridPlanItemType,
  GridPlanIcon,
  GridPlanTexture,
  GridPlanPlacedItem,
  GridPlanSelection,
  GridPlanTooltipSlotProps,
  GridPlanSlots,
  GridPlanExpose,
} from "grid-plan";

type Instance = InstanceType<typeof GridPlan>;
type IsAny<T> = 0 extends 1 & T ? true : false;
type HoverScope = Parameters<NonNullable<Instance["$slots"]["tooltip"]>>[0];
type ChangeItem = Parameters<NonNullable<Instance["$props"]["onChange"]>>[0];
const scopeIsTyped: false = false as IsAny<HoverScope>;
const changeIsTyped: false = false as IsAny<ChangeItem>;
const placedItems: GridPlanItem[] = [{ typeId: 1, x: 0, y: 0, w: 1, h: 1 }];
const icon: GridPlanIcon = { paths: ["M0 0H24V24Z"], viewBox: "0 0 24 24" };
const availableTypes: GridPlanItemType[] = [
  { typeId: 1, description: "Server", icon },
];
const texture: GridPlanTexture = { src: "/texture.png", repeatX: 2 };
const config: GridPlanConfig = {
  showTooltip: true,
  tooltipPosition: "left",
  tooltipPadding: "1rem",
  tooltipWidth: "50%",
  showGrid3d: false,
};
const props: Instance["$props"] = {
  placedItems,
  availableTypes,
  config,
  onChange(item) {
    const width: number = item.w;
  },
  onItemClick(item) {
    const id: string | number = item.id;
  },
  onLayout(layout) {
    const top: number | undefined = layout?.gridTop;
  },
};
const lockedItem: GridPlanItem = {
  typeId: 1,
  locked: true,
  deletable: false,
  cursor: "pointer",
};
// @ts-expect-error cursor is a CSS value string
const badCursor: GridPlanItem = { typeId: 1, cursor: true };
// @ts-expect-error locked is a boolean
const badLocked: GridPlanItem = { typeId: 1, locked: "yes" };
const iconName: GridPlanIconName = "server";
const flame: GridPlanIconName = "flame";
// @ts-expect-error unknown icon names are rejected
const badIconName: GridPlanIconName = "spaceship";
const iconPathsOut: readonly string[] = icons.server.paths;
const resolvedIcon: GridPlanResolvedIcon | null = getIcon(iconName);
const layoutValue: GridPlanLayout = { gridTop: 1, gridLeft: 2, cellSize: 3 };
const compact: GridPlanCoordinatesFormatter = (x, y) => `${x}${y}`;
const optionsConfig: GridPlanConfig = {
  coordinatesFormatter: compact,
  coordinatesRangeSeparator: " – ",
  tooltipArrow: true,
  tooltipArrowSize: "0.5rem",
  itemStyleOverridesType: true,
};
const marginConfigs: GridPlanConfig[] = [
  { gridMargin: 0 },
  { gridMargin: "0.5rem" },
  { gridMargin: null },
];
// @ts-expect-error gridMargin is a pixel number or a CSS length string
const badMargin: GridPlanConfig = { gridMargin: true };
// @ts-expect-error coordinatesFormatter receives two strings
const badCompact: GridPlanConfig = { coordinatesFormatter: (x: number) => "" };
const defaults: number = defaultConfig.gridWidth;
declare const instance: Instance;
const exposed: GridPlanExpose = instance;
const item: GridPlanPlacedItem = instance.getItems()[0];
const selection: GridPlanSelection = instance.getActiveItem();
instance.selectItem(item);
instance.focusItem(item);
instance.hintItem(item);
instance.hintItem(null);
instance.deleteItem(item);
instance.setActiveType(availableTypes[0]);
instance.$emit("change", item);
const scope: GridPlanTooltipSlotProps = {
  item,
  coordinates: "A-1",
  isSelected: true,
  view: "2d",
};
instance.$slots.tooltip?.(scope);
const slots: GridPlanSlots = {
  tooltip({ item, view, isSelected }) {
    return `${item.description} ${view} ${isSelected}`;
  },
};
// @ts-expect-error invalid placement must not silently become any/string
const badPosition: GridPlanConfig = { tooltipPosition: "center" };
// @ts-expect-error color must be a string
const badColor: GridPlanConfig = { tooltipColor: 123 };
// @ts-expect-error item geometry is typed in emitted payloads
instance.$emit("change", { id: "missing-geometry" });
// @ts-expect-error tooltip slot requires item information
instance.$slots.tooltip?.({ view: "2d" });
// @ts-expect-error exposed methods retain their argument types
instance.setActiveType({ description: "Missing type ID" });
// @ts-expect-error coordinates are formatted strings
const badCoordinates: number = scope.coordinates;

const theme: GridPlanTheme = "light";
const themedConfig: GridPlanConfig = resolveConfig({
  theme,
  gridFill: "#ffffff",
});
// @ts-expect-error unsupported themes are rejected
const badTheme: GridPlanConfig = { theme: "sepia" };

const tiles: GridPlanAxisFormatter = (index) =>
  formatCoordinate(Math.floor(index / 2), "alphabetic");
const formatterConfig: GridPlanConfig = {
  abscissaFormatter: tiles,
  ordinatesFormatter: (index: number) => `U${index + 1}`,
};
const unsetFormatter: GridPlanConfig = { abscissaFormatter: null };
const resolvedFormatter: GridPlanAxisFormatter | null =
  resolveConfig(formatterConfig).abscissaFormatter;
// @ts-expect-error formatters return strings
const badFormatter: GridPlanConfig = { ordinatesFormatter: () => 1 };
// @ts-expect-error formatters are functions
const badFormatterType: GridPlanConfig = { abscissaFormatter: "pairs" };
const formattedCoordinate: string = formatCoordinate(26, "alphabetic");
const parsedCoordinate: number = parseCoordinate("AA", "alphabetic");
// @ts-expect-error unknown coordinate formats are rejected
formatCoordinate(0, "letters");
const coordinateSlots: GridPlanSlots = {
  inventory({ item, displayCoordinates }) {
    const numericX: number = item.x;
    const label: string = displayCoordinates.x;
    return `${numericX} ${label}`;
  },
  before({ items, displayCoordinates }) {
    return items.length ? displayCoordinates(items[0]).label : "";
  },
  tooltip({ displayCoordinates, coordinates }) {
    return displayCoordinates?.label ?? coordinates;
  },
};

const controller = useGridPlan({ placedItems, availableTypes, config });
const controllerItems: GridPlanPlacedItem[] = controller.items;
const controllerSelection: GridPlanSelection = controller.activeEntity;
controller.on("change", (changed) => {
  const width: number = changed.w;
});
controller.on("unselect", () => {});
// @ts-expect-error unknown controller events are rejected
controller.on("unknown", () => {});
// @ts-expect-error invalid event payload types are rejected
controller.on("change", (changed: string) => {});
const sharedProps: Instance["$props"] = { plan: controller };
const menuProps: InstanceType<typeof GridPlanMenu>["$props"] = {
  plan: controller,
  accordion: false,
};
const inventoryProps: InstanceType<typeof GridPlanInventory>["$props"] = {
  plan: controller,
};
// @ts-expect-error standalone controls require a controller
const badMenuProps: InstanceType<typeof GridPlanMenu>["$props"] = {};

const renderer3d: GridPlanRenderer3d = Grid3d;
const withRenderer: GridPlanProps = {
  renderer3d,
  config: { showGrid3d: true },
};
void withRenderer;
// @ts-expect-error Only the grid-plan/3d renderer is accepted.
const notRenderer: GridPlanProps = { renderer3d: {} };
void notRenderer;
