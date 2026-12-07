<script setup lang="ts">
import { computed, ref, watch } from "vue";
import Grid from "./Grid.vue";
import GridPlanMenu from "./GridPlanMenu.vue";
import GridPlanInventory from "./GridPlanInventory.vue";
import { useGridPlan } from "../composables/useGridPlan";
import type {
  GridPlanProps,
  GridPlanComponentEvents,
  GridPlanSlots,
  GridPlanExpose,
  GridPlanLayout,
} from "../types";
const props = defineProps<GridPlanProps>();
defineSlots<GridPlanSlots>();
const emit = defineEmits<GridPlanComponentEvents>();
const local = useGridPlan({
  placedItems: () => props.placedItems ?? [],
  availableTypes: () => props.availableTypes ?? [],
  config: () => props.config ?? {},
  readonly: () => props.readonly ?? false,
});
const plan = computed(() => props.plan ?? local);
// Position of the 2D grid in the root element, as CSS variables and a layout
// event, so that apps can align their own UI with the axis labels.
const root = ref<HTMLElement | null>(null);
const layout = ref<GridPlanLayout | null>(null);
const gridLayout = computed<GridPlanLayout | null>(() => {
  if (!layout.value || !plan.value.config.showGrid2d) return null;
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    gridTop: round(layout.value.gridTop + (root.value?.clientTop ?? 0)),
    gridLeft: round(layout.value.gridLeft + (root.value?.clientLeft ?? 0)),
    cellSize: round(layout.value.cellSize),
  };
});
const layoutVariables = computed(() =>
  gridLayout.value
    ? {
        "--grid-plan-grid-top": `${gridLayout.value.gridTop}px`,
        "--grid-plan-grid-left": `${gridLayout.value.gridLeft}px`,
        "--grid-plan-cell-size": `${gridLayout.value.cellSize}px`,
      }
    : {},
);
watch(
  () => JSON.stringify(gridLayout.value),
  () => emit("layout", gridLayout.value),
);
const layoutScope = computed(() => ({
  items: plan.value.items,
  activeEntity: plan.value.activeEntity,
  deleteItem: plan.value.deleteItem,
  focusItem: plan.value.focusItem,
  hintItem: plan.value.hintItem,
  getFocusState: plan.value.getFocusState,
  displayCoordinates: plan.value.displayCoordinates,
}));
// The 3D renderer comes from the separate `grid-plan/3d` entry. Never import
// it here: any reference would make bundlers resolve the optional `three`.
let warned3d = false;
watch(
  () => plan.value.config.showGrid3d && !props.renderer3d,
  (missing) => {
    if (!missing || warned3d) return;
    warned3d = true;
    console.warn(
      '[grid-plan] showGrid3d is enabled but no renderer3d was provided. Install "three", then pass `import { Grid3d } from "grid-plan/3d"` as the renderer3d prop.',
    );
  },
  { immediate: true },
);
watch(
  plan,
  (current, _, cleanup) => {
    const stops = [
      current.on("change", (item) => emit("change", item)),
      current.on("created", (item) => emit("created", item)),
      current.on("delete", (item) => emit("delete", item)),
      current.on("select", (item) => emit("select", item)),
      current.on("selectType", (type) => emit("selectType", type)),
      current.on("unselect", () => emit("unselect")),
      current.on("itemClick", (item) => emit("itemClick", item)),
    ];
    cleanup(() => stops.forEach((stop) => stop()));
  },
  { immediate: true },
);
defineExpose({
  deleteItem: (item) => plan.value.deleteItem(item),
  focusItem: (item) => plan.value.focusItem(item),
  hintItem: (item) => plan.value.hintItem(item),
  getItems: () => plan.value.getItems(),
  getActiveItem: () => plan.value.getActiveItem(),
  getFocusState: (item) => plan.value.getFocusState(item),
  selectItem: (item) => plan.value.selectItem(item),
  setActiveType: (type) => plan.value.setActiveType(type),
  unselect: () => plan.value.unselect(),
} satisfies GridPlanExpose);
</script>

<template>
  <main
    ref="root"
    class="grid-plan-main"
    :style="{ position: 'relative', ...layoutVariables }"
  >
    <slot name="before" v-bind="layoutScope" />
    <GridPlanMenu v-if="$slots.availableType" :plan="plan">
      <template #default="scope">
        <div @click="scope.selectType">
          <slot
            name="availableType"
            :available-type="scope.availableType"
            :is-active="scope.isActive"
          />
        </div>
      </template>
    </GridPlanMenu>
    <GridPlanInventory v-if="$slots.inventory" :plan="plan">
      <template #default="scope"
        ><slot name="inventory" v-bind="scope"
      /></template>
    </GridPlanInventory>
    <template
      v-for="view in plan.config.grid3dPosition === 'top'
        ? ['3d', '2d']
        : ['2d', '3d']"
      :key="view"
    >
      <component
        :is="view === '3d' ? renderer3d : Grid"
        v-if="
          view === '3d'
            ? plan.config.showGrid3d && renderer3d
            : plan.config.showGrid2d
        "
        :items="plan.items"
        :active-entity="plan.activeEntity"
        :hinted-item="plan.hintedItem"
        :config="plan.config"
        :readonly="plan.readonly"
        @select-item="plan.selectItem"
        @change="plan.recordChange"
        @trigger-action="plan.createItem"
        @delete="plan.deleteItem"
        @unselect="plan.unselect"
        @item-click="plan.clickItem"
        @layout="view === '2d' && (layout = $event)"
      >
        <template v-if="$slots.tooltip" #tooltip="scope"
          ><slot name="tooltip" v-bind="scope"
        /></template>
        <template v-if="$slots.componentIcon" #componentIcon="scope"
          ><slot name="componentIcon" v-bind="scope"
        /></template>
        <template v-if="$slots.deleteIcon" #deleteIcon="scope"
          ><slot name="deleteIcon" v-bind="scope"
        /></template>
        <template v-if="$slots.componentText" #componentText="scope"
          ><slot name="componentText" v-bind="scope"
        /></template>
      </component>
    </template>
    <slot name="after" v-bind="layoutScope" />
  </main>
</template>
