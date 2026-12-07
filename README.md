<p align="center">
    <a href="https://grid-plan.graphieros.com/"><img width="500" src="https://github.com/user-attachments/assets/fcfe7151-419e-4a3f-98f6-92491d917db0"></a>
    <br>
    <a href="https://grid-plan.graphieros.com/"><img width="500" src="https://github.com/user-attachments/assets/acf2ec8f-a520-445d-a8eb-3ae5f09ffd8a"></a>
    <br>
    <a href="https://grid-plan.graphieros.com/"><img width="200" src="https://github.com/user-attachments/assets/75eb428f-984d-4b5b-ad13-bbeba7fcab04"></a>
</p>

# grid-plan

![npm](https://img.shields.io/npm/v/grid-plan)
![npm](https://img.shields.io/npm/dt/grid-plan)
![GitHub issues](https://img.shields.io/github/issues/graphieros/grid-plan)

grid-plan is a Vue3 component to create blueprints for rooms, datacenters, racks, etc.

Create available component types, and place, resize or delete them from the blueprint.

grid-plan ships with:

- config options to customize the looks of your blueprint
- slots to customize icons related to component types
- slots to create your available components menu and your inventory

## Installation

```
pnpm add grid-plan
```

Three.js is an optional peer dependency, needed only for the 3D layout. The
`grid-plan` entry never imports it, so 2D-only apps build and run without
installing `three`. The 3D layout is disabled by default.

To use the 3D layout, install Three.js and pass the renderer from the
`grid-plan/3d` entry:

```bash
pnpm add grid-plan three
```

```vue
<script setup>
import { GridPlan } from "grid-plan";
import { Grid3d } from "grid-plan/3d";
</script>

<template>
  <GridPlan :renderer3d="Grid3d" :config="{ showGrid3d: true }" />
</template>
```

The renderer loads three.js lazily, in its own chunk, when the 3D layout is first
displayed. If `showGrid3d` is enabled without `renderer3d`, only the 2D layout is
shown and a warning is logged.

You can declare the component globally in your main.js:

```js
import { createApp } from "vue";
import App from "./App.vue";

import { GridPlan } from "grid-plan";

const app = createApp(App);

app.component("GridPlan", GridPlan);
app.mount("#app");
```

Or you can import it directly in your Vue file:

```html
<script setup>
  import { GridPlan } from "grid-plan";
</script>
```

## Shared controller and external controls

Create one controller with `useGridPlan()` and pass it to any grid, menu, or
inventory that should share state. Controls can live anywhere in the component
tree; create a separate controller for each independent plan.

```vue
<script setup>
import { ref } from "vue";
import {
  GridPlan,
  GridPlanMenu,
  GridPlanInventory,
  useGridPlan,
} from "grid-plan";

const placedItems = ref([
  { id: "server-1", typeId: 1, x: 0, y: 0, w: 1, h: 1 },
]);
const availableTypes = ref([
  { typeId: 1, description: "Server", icon: "server" },
]);
const config = ref({ showGrid3d: false });
const readonly = ref(false);
const plan = useGridPlan({ placedItems, availableTypes, config, readonly });

// Controller events also work when controls are outside GridPlan.
const stop = plan.on("change", (item) => console.log("Changed item", item));
// Call stop() to unsubscribe early. Subscriptions clear when its scope is disposed.
</script>

<template>
  <aside>
    <GridPlanMenu :plan="plan" title="Available types" :accordion="false" />
  </aside>
  <GridPlan :plan="plan" />
  <footer>
    <GridPlanInventory :plan="plan" title="Placed items">
      <template
        #default="{
          item,
          displayCoordinates,
          focusItem,
          deleteItem,
          isFocused,
        }"
      >
        <span>{{ item.description }} · {{ displayCoordinates.label }}</span>
        <button :disabled="plan.readonly" @click="focusItem">
          {{ isFocused ? "Unfocus" : "Focus" }}
        </button>
        <button :disabled="plan.readonly" @click="deleteItem">Delete</button>
      </template>
    </GridPlanInventory>
  </footer>
</template>
```

`useGridPlan` accepts plain values, refs, or getters for `placedItems`,
`availableTypes`, `config`, and `readonly`. Pass refs or getters when inputs can
change. It maintains editable copies of supplied items, stable generated IDs,
and synchronization with incoming item and type updates. Actions do not mutate
the original input arrays; persist updates through events as in the example below.

The returned controller is reactive, so use `plan.items`, `plan.activeEntity`,
`plan.activeType`, `plan.hintedItem`, `plan.availableTypes`, `plan.config`, and
`plan.readonly` directly, without `.value`. Use the controller methods to perform
actions rather than assigning these properties.

| Controller method                                        | Behavior                                       |
| -------------------------------------------------------- | ---------------------------------------------- |
| `setActiveType(type)`                                    | Choose a supplied type for new items           |
| `createItem({ x, y })`                                   | Place a 1×1 item of the active type            |
| `selectItem(item)` / `unselect()`                        | Update shared selection                        |
| `focusItem(item)`                                        | Toggle shared selection                        |
| `hintItem(item)` / `hintItem(null)`                      | Show or clear hover feedback without selecting |
| `deleteItem(item)`                                       | Remove a placed item                           |
| `recordChange(item)`                                     | Notify consumers after a grid edit             |
| `displayCoordinates(item)`                               | Get configured axis labels and the range label |
| `getItems()` / `getActiveItem()` / `getFocusState(item)` | Read current state                             |
| `on(event, callback)`                                    | Subscribe and return an unsubscribe function   |

Events are `change`, `created`, `delete`, `select`, `unselect`, `selectType`,
and `itemClick` (see [Locked items and item clicks](#locked-items-and-item-clicks)).
`GridPlan` also forwards these events to its component listeners. Use either
subscription path for persistence to avoid handling the same action twice.
Readonly mode blocks creation, deletion, type selection, and item selection;
non-mutating hover hints remain available. Creation is a no-op when there are no available types or when coordinates are
non-integer, outside the grid, or overlap another item. Rejected creation emits no events.

Both controls accept `plan` (required), `title` (defaults to `Menu` or `Inventory`),
and `accordion` (defaults to `true`). They provide functional default content.
The menu's default slot receives `availableType`, `isActive`, and `selectType`.
Custom menu content owns its click handling: render a button with
`@click="selectType"` and `:disabled="plan.readonly"`. Without a custom slot,
the menu renders its own buttons. The legacy `GridPlan` `#availableType` slot
still selects automatically when clicked, and may contain a button or plain text.
The inventory's default slot receives `item`, `displayCoordinates`, `isFocused`,
and bound `focusItem`, `deleteItem`, `hintItem`, and `clearHint` actions. Inventory
rows automatically hint their item on mouse entry and clear it on exit.

### Existing slots and migration

`GridPlan` still accepts `availableTypes`, `placedItems`, `config`, and `readonly`
as a convenience for a single grid. When `plan` is supplied, the controller owns
those inputs and takes precedence over the direct props.

Existing `#availableType` and `#inventory` slots remain available. When detected,
`GridPlan` renders `GridPlanMenu` and `GridPlanInventory` internally and forwards
the slot scopes. Without those slots, it renders no built-in controls. Existing
`#before` and `#after` slots and exposed component-ref methods also remain usable.
Avoid supplying a legacy control slot if you already render that control externally.

`showMenu`, `showInventory`, `accordionMenuTitle`, `inventoryTitle`, and
`useAccordionMenu` are no longer grid config properties. Control visibility with
`v-if` on the standalone controls, and move titles and accordion behavior to their
`title` and `accordion` props. Omit the corresponding legacy slot to hide an internal
control. Existing custom slots must disable their own action buttons in readonly mode;
the controller also guards these actions.

## Props

| Prop name      | TS type            | Required                            | Description                                                 |
| -------------- | ------------------ | ----------------------------------- | ----------------------------------------------------------- |
| plan           | GridPlanController | NO                                  | Shared controller; takes precedence over direct inputs      |
| availableTypes | GridPlanItemType[] | NO (defaults to empty)              | The types of components that can be placed on the blueprint |
| placedItems    | GridPlanItem[]     | NO (defaults to empty)              | Components already placed on the blueprint                  |
| readonly       | boolean            | NO (default: false)                 | Blueprint will be readonly if true                          |
| config         | GridPlanConfig     | NO (default config will be applied) | Configuration object to customize looks                     |
| renderer3d     | GridPlanRenderer3d | Only for the 3D layout              | `Grid3d` from `grid-plan/3d`; requires the `three` peer     |

## Locked items and item clicks

`readonly` applies to the whole plan. Two optional item fields restrict single
items instead:

| Item field  | Default | Effect                                                                                        |
| ----------- | ------- | --------------------------------------------------------------------------------------------- |
| `locked`    | false   | Can't be selected, moved, resized or deleted, by pointer, keyboard or controller method       |
| `deletable` | true    | When `false`, the item has no delete control (2D, 3D, 3D toolbar) and `deleteItem` is a no-op |

```js
const placedItems = [
  { id: "rack-1", typeId: 1, x: 0, y: 0, w: 2, h: 4, locked: true },
  { id: "rack-2", typeId: 1, x: 4, y: 0, w: 2, h: 4, deletable: false },
];
```

A locked item still gets keyboard focus, its hover state, its tooltip and
`hintItem` feedback. Locking the selected item clears the selection. To remove
a locked or non-deletable item, remove it from `placedItems`.

The `itemClick` event is sent for every click on an item, and for Enter on an
item focused with the keyboard. It is also sent
for locked items and in read-only plans, so that a click can open the item's own
screen. A click that ends a drag is not an item click.

```html
<GridPlan :placed-items="placedItems" readonly @item-click="openItem" />
```

### Item cursor

To show which items do something when clicked, give them a CSS `cursor`, on the
item or on its type (every item of the type then uses it):

```js
const placedItems = [
  {
    id: "rack-1",
    typeId: 1,
    x: 0,
    y: 0,
    w: 2,
    h: 4,
    locked: true,
    cursor: "pointer",
  },
  { id: "wall-1", typeId: 2, x: 4, y: 0, w: 1, h: 6, locked: true }, // no cursor
];
```

The cursor shows over the item, including over its icon, wherever grid-plan
doesn't show an editing cursor of its own: the selected item in 2D, and items
that can be dragged in 3D, keep `move`, and resize handles keep their resize
cursors. Locked items and items in a read-only plan always show their cursor.
Without `cursor`, nothing changes.

In 2D, every item rect has the class `grid-plan-item` and a `data-item-id`
attribute, and the selected one also has `grid-plan-item--selected`, so items
can be styled with CSS:

```css
.grid-plan-item[data-item-id="rack-1"] {
  stroke: #ffbf00;
}
```

## Item and type fields

By default, when an item's `typeId` matches an available type, the type's fields
(`color`, `icon`, `iconColor`, `description`, `depth`...) replace the item's
own. Set `itemStyleOverridesType: true` to merge the other way round, so an item
can look different from the rest of its type while keeping its `typeId`:

```js
const config = { itemStyleOverridesType: true };
const placedItems = [
  { typeId: 1, x: 0, y: 0, w: 2, h: 2 }, // looks like type 1
  { typeId: 1, x: 3, y: 0, w: 2, h: 2, color: "#FFBF00", icon: "package" }, // amber, own icon
];
```

Type edits still update every field an item doesn't set itself.

## Aligning your UI with the grid

The `.grid-plan-main` root element exposes the position of the 2D grid as CSS
variables, in pixels, updated whenever the plan is laid out again:

| Variable                | Value                                                               |
| ----------------------- | ------------------------------------------------------------------- |
| `--grid-plan-grid-top`  | From the top of the component to the top of the axis label row      |
| `--grid-plan-grid-left` | From the left of the component to the left of the axis label column |
| `--grid-plan-cell-size` | Size of one grid unit                                               |

They include anything rendered above the grid (the 3D view, the `before` slot,
the menu). CSS variables reach descendants of `.grid-plan-main`, such as the
`before` and `after` slots. For UI outside the component, such as a side column
next to it, the `layout` event gives the same values as numbers, each time they
change, or `null` while the 2D grid is hidden or not laid out:

```html
<div class="row">
  <GridPlan v-bind="plan" @layout="layout = $event" />
  <aside :style="{ marginTop: `${layout?.gridTop ?? 0}px` }">...</aside>
</div>
```

```css
/* Inside the component, e.g. in the #after slot */
.my-legend {
  padding-left: var(--grid-plan-grid-left, 0px);
}
```

The variables are not set while the 2D grid is hidden or not laid out. The
`GridPlanLayout` type describes the event's value.

### Fixed margin

By default, the plan leaves room around the axis labels in grid units, so the
margin grows with the cell size: zooming the plan in moves the grid, and
`gridTop`, further down. `gridMargin` replaces it with a margin that keeps the
same size at any cell size. A number is in pixels; a string is any CSS length,
such as `"0.5rem"`:

```js
const config = { gridMargin: 0 }; // the axis labels touch the component's edges at any zoom
```

With `gridMargin: 0`, `gridTop` only includes what is rendered above the grid
(the 3D view, the `before` slot, the menu). Handles, the delete control, item
labels drawn below the grid (with `showTooltip: false`) and wide labels may
overflow into the margin; whatever goes past it is clipped by the component.

## Example

- Script:

```js
import { ref } from "vue";
import { GridPlan } from "grid-plan";

const availableTypes = ref([
  {
    typeId: 1,
    color: "#3366DD",
    description: "server",
    icon: "server",
    iconColor: "#FFFFFF",
    depth: 2, // optional item height (defaults to 1 (grid cell size) if not provided)
  },
  {
    typeId: 2,
    color: "#DD6633",
    description: "power",
    icon: "bolt",
    iconColor: "#FFFFFF",
  },
  {
    typeId: 3,
    color: "#71a4a8",
    description: "monitor",
    icon: "deviceLaptop",
    iconColor: "#1A1A1A",
  },
]);

const placedItems = ref([
  { x: 0, y: 0, h: 1, w: 12, typeId: 1 }, // it's a server component
  { x: 0, y: 1, h: 4, w: 12, typeId: 3 }, // it's a monitor component
]);

// Config is optional
// You can provide a partial config, as missing attributes will use defaults
const config = ref({
  abscissaType: "alphabetic",
  coordinatesBackground: "#2A2A2A",
  coordinatesColor: "#8A8A8A",
  crosshairBackground: "#4A4A4A",
  fontFamily: "Arial",
  grid3dPosition: "top",
  gridFill: "#3A3A3A",
  gridHeight: 42,
  gridHighlightColor: "#00FF00",
  gridStroke: "#1A1A1A",
  gridStrokeWidth: 0.02,
  gridWidth: 12,
  handleFill: "#FFFFFF",
  handleSize: 0.3,
  iconColor: "#1A1A1A",
  showIcons: true,
  nonSelectedOpacity: 0.3,
  ordinatesType: "numeric",
  showCrosshair: true,
  showGrid3d: true,
  showGrid2d: true,
  tooltipColor: "#FFFFFF",
  useGradient: true,
  useShadow: true,
  showBox: true,
  boxThickness: 0.3,
  boxHeight: 1,
  boxColor: "#5A5A5A",
});

// Events

function selectType(menuItem) {
  // Triggered when a menu item is selected
  console.log("SELECT TYPE", menuItem);
}

function change(item) {
  // Triggered whenever an item is changed
  console.log("CHANGED", item);
}

function deleteItem(item) {
  // Triggered whenever an item is deleted
  console.log("DELETED", item);
}

function selectItem(item) {
  // Triggered whenever an item is selected
  console.log("SELECTED", item);
}

function createdItem(item) {
  // Triggered whenever an item is created
  console.log("CREATED", item);
}

function unselected() {
  // Triggered when an item is unselected
  // Pressing ESC will trigger unselect
  // Selecting an already selected item will trigger unselect
  console.log("BLUEPRINT IS NOW UNSELECTED");
}
```

- Template:

```html
<template>
  <GridPlan
    ref="plan"
    :availableTypes
    :config
    :placedItems
    @change="change"
    @delete="deleteItem"
    @select="selectItem"
    @created="createdItem"
    @unselect="unselected"
    @selectType="selectType"
  >
    <!-- A slot to do whatever you need before the component -->
    <template
      #before="{ items, deleteItem, focusItem, getFocusState, activeEntity }"
    >
      <div>ACTIVE ENTITY: {{ activeEntity }}</div>
      <div v-for="item in items">
        {{ item.description }}
        <button @click="deleteItem(item)">DELETE</button>
        <button @click="focusItem(item)">DELETE</button>
        FOCUS STATE: {{ getFocusState(item) }}
      </div>
    </template>

    <!-- Create your available types menu -->
    <template #availableType="{ availableType }">
      <!-- The click event is managed by the component, that will select the type to be used when adding a component to the blueprint -->
      <button>{{ availableType.description }}</button>
    </template>

    <!-- Create your inventory, which will be displayed inside a details element (target the .grid-plan-inventory css class to style) -->
    <template #inventory="{ item, deleteItem, focusItem, isFocused }">
      <div
        :style="`display: flex; flex-direction:row; flex-wrap: wrap; border: 1px solid ${item.color};width: fit-content; padding: 6px 12px; gap:6px; ${isFocused ? 'background: #FFFFFF20' : ''}`"
      >
        <span>{{ item.description }}</span>
        <span>x:{{ item.x }}</span>
        <span>y:{{ item.y }}</span>
        <span>h:{{ item.h }}</span>
        <span>w:{{ item.w }}</span>
        <button @click="deleteItem">DELETE</button>
        <button @click="focusItem">
          {{ isFocused ? 'UNFOCUS' : 'FOCUS' }}
        </button>
      </div>
    </template>

    <!-- Use your own svg icons for component types (not necessary if the icon provided is part of the available icons) -->
    <template #componentIcon="{ placedItem, maxSize }">
      <svg
        v-if="placedItem.description === 'server'"
        viewBox="0 0 24 24"
        stroke-width="1.5"
        stroke="#FFFFFF"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
        :style="`width:${maxSize}px; position: absolute; transform: scale(0.8, 0.8)`"
      >
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path
          d="M3 4m0 3a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v2a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z"
        />
        <path
          d="M3 12m0 3a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v2a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z"
        />
        <path d="M7 8l0 .01" />
        <path d="M7 16l0 .01" />
        <path d="M11 8h6" />
        <path d="M11 16h6" />
      </svg>
    </template>

    <!-- Or use this slot to display a single letter or an icon font -->
    <template #componentText="{ placedItem }"> {{ placedItem.icon }} </template>

    <!-- A slot to do whatever you need after the component -->
    <template
      #after="{ items, deleteItem, focusItem, getFocusState, activeEntity }"
    >
      <div>ACTIVE ENTITY: {{ activeEntity }}</div>
      <div v-for="item in items">
        {{ item.description }}
        <button @click="deleteItem(item)">DELETE</button>
        <button @click="focusItem(item)">DELETE</button>
        FOCUS STATE: {{ getFocusState(item) }}
      </div>
    </template>
  </GridPlan>
</template>
```

## Coordinate display and storage

Item `x` and `y` values always remain zero-based numbers. Axis configuration only
changes display labels; existing item data, events, and the tooltip slot's
`coordinates` string keep their current behavior.

The `inventory` and `tooltip` slots additionally receive `displayCoordinates`:

```html
<template #inventory="{ item, displayCoordinates }">
  <span>{{ displayCoordinates.x }} / {{ displayCoordinates.y }}</span>
  <span>{{ displayCoordinates.label }}</span>
  <span>Raw position: {{ item.x }}, {{ item.y }}</span>
</template>
```

For `{ x: 1, y: 2, w: 1, h: 1 }` with the default axes, this is
`{ x: 'B', y: '3', label: 'B-3' }`. Both axis labels are strings. Larger items keep
the existing range label, for example `B-3, C-4`. When the first and last cells
have the same label, which only happens with [custom axis labels](#custom-axis-labels),
the label has a single part. The `before` and `after` slots
receive a `displayCoordinates(item)` function returning the same structure.
Display values react to axis configuration changes without modifying items.

### Coordinate label format

`coordinatesFormatter` builds a cell's label from its column and row labels, and
`coordinatesRangeSeparator` joins the first and last cell of a range:

```js
const config = {
  coordinatesFormatter: (x, y) => `${x}${y}`, // default: `${x}-${y}`
  coordinatesRangeSeparator: " – ", // default: ", "
};
// { x: 2, y: 1, w: 2, h: 3 } -> label "C2 – D4"
```

They apply wherever a cell or range label is shown: `displayCoordinates().label`
(inventory, tooltip and `before`/`after` slots), the tooltip slot's `coordinates`,
the label under the selected item, and the 2D and 3D crosshair labels.

### Reversed numbering

Some grids are numbered from the other end, such as server racks, where U1 is the
bottom slot. `reverseOrdinates: true` numbers rows from the bottom and
`reverseAbscissa: true` numbers columns from the right. Both can be combined and
work with numeric and alphabetic labels.

```js
const config = {
  gridHeight: 42,
  ordinatesType: "numeric",
  reverseOrdinates: true, // bottom row is 1, top row is 42
};
```

Like the axis types, these options only change labels: the 2D axes, the
crosshair label, the coordinates under the selected item, `displayCoordinates`
and the 3D labels. Item `x` and `y` keep counting from the top-left corner, so
toggling them never moves an item. With the config above, an item at
`{ x: 0, y: 0, w: 1, h: 2 }` (the top two rows) is labelled `A-42, A-41`, and its
`y` is still `0` in events and in `plan.items`.

The `formatCoordinate` and `parseCoordinate` helpers ignore these options. To
store a reversed label, convert the position first:
`formatCoordinate(gridHeight - 1 - item.y, "numeric")`.

### Custom axis labels

`abscissaFormatter` and `ordinatesFormatter` replace the labels built from
`abscissaType` and `ordinatesType`. Each receives a zero-based unit index, after
`reverseAbscissa` / `reverseOrdinates` are applied, and returns the label of that
unit. Use them when a label covers several grid units, for odd groupings, or for
prefixes such as `U1`.

When neighboring units on an axis share a label, the 2D axes draw that label
once, centered on the span, and the crosshair (2D and 3D) highlights the whole
span. For example, with one floor tile covering 2×2 units:

```js
import { formatCoordinate } from "grid-plan";

const config = {
  // Units 0-1 are tile A, units 2-3 are tile B...
  abscissaFormatter: (index) =>
    formatCoordinate(Math.floor(index / 2), "alphabetic"),
  ordinatesFormatter: (index) =>
    formatCoordinate(Math.floor(index / 2), "numeric"),
};
```

The axes read `A B C …`, each label two units wide. An item at
`{ x: 4, y: 2, w: 2, h: 2 }` fills one tile and is labelled `C-2`, and
`displayCoordinates` is `{ x: 'C', y: '2', label: 'C-2' }`. Item `x`, `y`, `w`
and `h` are still in units. Formatters only change labels, like the other axis
options. A formatter runs once per unit whenever the config changes, so keep it
pure and cheap. `null` (the default) keeps the built-in labels.

For backend formats, use the optional exported conversion helpers explicitly:

```js
import { formatCoordinate, parseCoordinate } from "grid-plan";

// Save alphabetic labels to a backend that expects them.
const payload = {
  ...item,
  x: formatCoordinate(item.x, "alphabetic"), // 1 -> 'B'
  y: formatCoordinate(item.y, "numeric"), // 2 -> '3'
};

// Convert stored labels back to numeric positions before passing to GridPlan.
const placedItem = {
  ...payload,
  x: parseCoordinate(payload.x, "alphabetic"), // 'B' -> 1
  y: parseCoordinate(payload.y, "numeric"), // '3' -> 2
};
```

Choose storage formats independently of UI configuration. A backend expecting
zero-based numbers can keep using `item.x` and `item.y` directly. The helpers use
one-based numeric labels (`'1'` is position `0`) and alphabetic labels (`'A'` is
position `0`, `'AA'` is position `26`). Parsing accepts surrounding whitespace and
lowercase letters. Invalid labels, fractional or negative positions, and values
outside the supported safe-integer range throw errors. No conversion happens
automatically when loading or saving data.

## Config details

All properties are optional. Defaults below use the `dark` theme; `theme: "light"` applies a light palette. Explicit color overrides take precedence over the theme.

| Attribute                    | TS type                          | Default               | Description                                                                                      |
| ---------------------------- | -------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------ |
| theme                        | "dark" OR "light"                | "dark"                | Color theme; explicit configuration overrides its palette                                        |
| abscissaType                 | "alphabetic" OR "numeric"        | "alphabetic"          | Display abscissa coordinates as letters or numbers                                               |
| reverseAbscissa              | boolean                          | false                 | Number columns from the right (labels only)                                                      |
| abscissaFormatter            | (index: number) => string        | null                  | Custom column labels; see [Custom axis labels](#custom-axis-labels)                              |
| coordinatesBackground        | string                           | "#2A2A2A"             | Background color of the coordinates cells                                                        |
| coordinatesColor             | string                           | "#8A8A8A"             | Text color of the coordinates cells                                                              |
| crosshairBackground          | string                           | "#4A4A4A"             | Background color of the crosshair                                                                |
| fontFamily                   | string                           | "Arial"               | Font used for all elements in the component                                                      |
| itemNameFontSizeRatio        | number                           | 0.5                   | 2D hovered and selected item name font size, in grid units                                       |
| itemCoordinatesFontSizeRatio | number                           | 0.4                   | 2D hovered and selected item coordinates font size, in grid units                                |
| itemNameOffsetY              | number                           | 0                     | 2D hovered and selected name Y offset in grid units; positive moves down                         |
| itemCoordinatesOffsetY       | number                           | 0                     | 2D hovered and selected coordinates Y offset in grid units; positive moves down                  |
| grid3dPosition               | "top" OR "bottom"                | "top"                 | Display 3d blueprint on top or below                                                             |
| gridFill                     | string                           | "#3A3A3A"             | Background color of unused blueprint cells                                                       |
| gridHeight                   | number                           | 20                    | The height of the blueprint in cell units                                                        |
| gridMargin                   | number OR string OR null         | null                  | Fixed margin around the axis labels; numbers are pixels; null leaves room in grid units          |
| gridHighlightColor           | string                           | "#FFFFFF"             | The contour of available cells on hover                                                          |
| gridStroke                   | string                           | "#1A1A1A"             | The color of grid lines                                                                          |
| gridStrokeWidth              | number                           | 0.02                  | Grid line width in cell units                                                                    |
| gridWidth                    | number                           | 20                    | The width of the blueprint in cell units                                                         |
| handleFill                   | string                           | "#FFFFFF"             | The color of resize handles                                                                      |
| handleSize                   | number                           | 0.3                   | The handle size                                                                                  |
| iconColor                    | string                           | "#1A1A1A"             | Default item icon and #componentText slot color                                                  |
| showIcons                    | boolean                          | true                  | Show item icons in 2D and 3D, including the componentIcon slot                                   |
| nonSelectedOpacity           | number                           | 0.3                   | The opacity of non selected components when a component is selected                              |
| ordinatesType                | "alphabetic" OR "numeric"        | "numeric"             | Display ordinate coordinates as letters or numbers                                               |
| reverseOrdinates             | boolean                          | false                 | Number rows from the bottom, e.g. rack units (labels only)                                       |
| ordinatesFormatter           | (index: number) => string        | null                  | Custom row labels; see [Custom axis labels](#custom-axis-labels)                                 |
| coordinatesFormatter         | (x: string, y: string) => string | null                  | Cell label from its axis labels; `${x}-${y}` when null                                           |
| coordinatesRangeSeparator    | string                           | ", "                  | Between the first and last cell of a range label                                                 |
| itemStyleOverridesType       | boolean                          | false                 | Item fields take precedence over their type's; see [Item and type fields](#item-and-type-fields) |
| showCrosshair                | boolean                          | true                  | Show crosshair when hovering available cells                                                     |
| showGrid3d                   | boolean                          | false                 | Show the 3d blueprint                                                                            |
| showGrid2d                   | boolean                          | true                  | Show the 2d blueprint                                                                            |
| tooltipColor                 | string                           | "#FFFFFF"             | The tooltip text color                                                                           |
| showTooltip                  | boolean                          | true                  | Show item tooltips in both views                                                                 |
| tooltipPosition              | "top", "bottom", "left", "right" | "top"                 | Preferred item tooltip placement; flips automatically                                            |
| tooltipOffset                | number                           | 0                     | Extra distance in px from the item, away from it on the shown side                               |
| tooltipArrow                 | boolean                          | false                 | Draw an arrow from the tooltip to its item                                                       |
| tooltipArrowSize             | number OR string                 | 8                     | Arrow length; numbers are pixels; adds to the tooltip's distance                                 |
| tooltipBackgroundColor       | string                           | "#202622f2"           | Tooltip background color                                                                         |
| tooltipBorderRadius          | number OR string                 | 2                     | Tooltip corner radius; numbers are pixels                                                        |
| tooltipLineHeight            | number OR string                 | 1.5                   | Tooltip line height; numbers are unitless                                                        |
| tooltipPadding               | number OR string                 | "10px 14px"           | Tooltip padding; numbers are pixels                                                              |
| tooltipBorder                | string                           | "1px solid #ffffff30" | Tooltip CSS border                                                                               |
| tooltipBoxShadow             | string                           | "0 4px 16px #0003"    | Tooltip CSS box shadow                                                                           |
| tooltipWidth                 | number OR string                 | "fit-content"         | Tooltip width; numbers are pixels                                                                |
| tooltipMaxWidth              | number OR string                 | 280                   | Tooltip maximum width; numbers are pixels; constrained to the map                                |
| tooltipMaxHeight             | number OR string                 | 400                   | Tooltip maximum height; numbers are pixels; constrained to the map                               |
| useGradient                  | boolean                          | true                  | Shows 2D components with a subtle gradient                                                       |
| useShadow                    | boolean                          | true                  | Show selected item with a drop shadow                                                            |
| showBox                      | boolean                          | true                  | Show a 'wall' around the grid                                                                    |
| boxThickness                 | number                           | 0.3                   | Box thickness, defaults to 1/3 of a grid cell                                                    |
| boxHeight                    | number                           | 1                     | Box height, defaults to the same size as a grid cell                                             |
| boxColor                     | string                           | "#5A5A5A"             | Box color                                                                                        |

## Custom item icons

`availableTypes[].icon` accepts a built-in name (for example `"server"`), a raw SVG
`d` string, an array of `d` strings, or a custom definition. These icons render in
the 2D blueprint and on the top face of 3D items, and inherit `iconColor`. Strings and arrays use a `0 0 24 24`
viewBox and an outline style.

```js
const availableTypes = [
  {
    typeId: "custom",
    description: "Custom equipment",
    color: "#6385ed",
    iconColor: "#ffffff",
    icon: "M12 3L21 12L12 21L3 12Z",
  },
  {
    typeId: "filled",
    description: "Filled icon",
    icon: {
      paths: ["M4 4H28V28H4Z"],
      viewBox: "0 0 32 32",
      fill: "currentColor",
      stroke: "none",
      // strokeWidth: 1.44, // default for outline icons, in viewBox units
    },
  },
];
```

Pass the contents of SVG `d` attributes, rather than an SVG markup string or an
image URL. The custom definition accepts `paths` as either a string or an array.
For arbitrary icon components or HTML, use the existing `componentIcon` slot.
Set `config.showIcons` to `false` to hide item icons in both views. It defaults to
`true` and also controls the `componentIcon` slot in both views. Text labels and delete-button
icons remain visible.

## Icon libraries with span or i elements

The `componentIcon` slot works in both views for items without a valid `icon`
definition. Load your library's CSS normally, then render its element:

```html
<GridPlan :placed-items="placedItems" :available-types="availableTypes">
  <template #componentIcon="{ placedItem, maxSize, iconColor }">
    <i
      :class="iconClasses[placedItem.typeId]"
      aria-hidden="true"
      :style="{
        fontSize: `${maxSize * 0.7}px`,
        lineHeight: 1,
        color: placedItem.iconColor || iconColor,
      }"
    />
  </template>
</GridPlan>
```

`iconClasses` maps your type IDs to your library's CSS classes. You can replace
`i` with `span` or a Vue icon component. Omit the type's `icon` property to use
this slot. `maxSize` is `32` pixels in both views. Size library icons in this
pixel-sized container using the font-size calculation shown above. The container scales to one grid unit, independently of the item's size,
so 1×1 items and larger items use the same icon size. In 3D, HTML icons lie on the
top face and follow the camera's perspective using CSS3DRenderer. They follow
edits, allow pointer interactions through them, and respect `showIcons`.

CSS3D icons are DOM elements layered over WebGL: other meshes do not occlude them.
Use SVG path icons when WebGL depth occlusion is needed.

## Item tooltips

Item tooltips are enabled by default in both views. Set `showTooltip` to `false` to disable them:

```js
config: {
  showTooltip: false,      // default: true
  tooltipPosition: 'top',  // top, bottom, left, or right
  tooltipOffset: 0,        // extra distance from the item, in pixels
}
```

`tooltipOffset` adds to the default 10px gap between the tooltip and its item,
in the direction of the side the tooltip is shown on: `tooltipOffset: 10` moves a
tooltip shown on top 10px up, one shown below 10px down, and one on the left or
right 10px further left or right. It follows automatic flips, so the offset
always points away from the item. Negative values bring the tooltip closer, down
to touching the item; it never covers the item or the delete button.

`tooltipArrow: true` draws an arrow from the tooltip to its item, on the side
given by the tooltip's `data-position`, in `tooltipBackgroundColor`.
`tooltipArrowSize` (default `8`, in pixels, or a CSS length such as `'0.5rem'`)
is its length; the arrow is twice as wide. It adds to the distance from the
item, on top of the gap and `tooltipOffset`. The arrow is a separate element,
`div.grid-plan-tooltip-arrow`, next to the tooltip rather than inside it, so a
tooltip that scrolls when it reaches `tooltipMaxHeight` doesn't clip it.

The hovered item takes priority; when the pointer leaves it, the selected item's
tooltip is shown. Tooltips also work in readonly mode. When enabled, they replace
the inline item labels. The preferred placement flips to the opposite side, then
tries the other sides to stay inside the map. Tooltips stay centered on the item
along the chosen side and constrain oversized content to the available space.
Their position follows item edits, camera movement, and container resizing.

All tooltip styles are configurable. These values preserve the default appearance:

```js
config: {
  showTooltip: true,
  tooltipColor: '#FFFFFF',
  tooltipBackgroundColor: '#202622f2',
  tooltipBorderRadius: 2,
  tooltipLineHeight: 1.5,
  tooltipPadding: '10px 14px',
  tooltipBorder: '1px solid #ffffff30',
  tooltipBoxShadow: '0 4px 16px #0003',
  tooltipWidth: "fit-content",
  tooltipMaxWidth: 280,
  tooltipMaxHeight: 400,
}
```

Numeric sizes are pixels; CSS length strings such as `'1rem'`, `'50%'`, or
`'calc(100% - 20px)'` are also accepted. Numeric `tooltipLineHeight` values are
unitless. Automatic boundary limits still apply to `maxWidth` and `maxHeight`,
so a larger configured tooltip stays within its map. Styles apply to default
content and custom slot content alike. These controls are in the playground's
**Tooltip** section; the color text inputs also accept alpha values.

Customize the content with the `tooltip` slot:

```html
<GridPlan
  :config="{ showTooltip: true }"
  :placed-items="placedItems"
  :available-types="availableTypes"
>
  <template #tooltip="{ item, coordinates, isSelected, view }">
    <strong>{{ item.description }}</strong>
    <div>{{ coordinates }} · {{ item.w }} × {{ item.h }}</div>
    <div>Depth: {{ item.depth ?? 1 }}</div>
    <small>{{ isSelected ? 'Selected' : 'Hovered' }} in {{ view }}</small>
  </template>
</GridPlan>
```

`item` is the full prepared element, including its ID, type information, icon,
texture, and any custom properties you supplied. `coordinates` is the formatted
coordinate range, `isSelected` indicates selection, and `view` is `"2d"` or `"3d"`.
The TypeScript type `GridPlanTooltipSlotProps` is also exported.

The playground's **Tooltip** section controls visibility and preferred placement.
Enable **Custom tooltip slot** in its toolbar to try the slot example.

## Custom delete icon

Use the `deleteIcon` slot to replace the trash icon inside the selected item's floating
square delete button in both 2D and 3D. It sits outside the item, preferring
the right side and switching to the left, bottom, or top to fit near map edges.
It receives `{ item }`, the selected item. The
button keeps its delete action, accessible label, and readonly behavior.

```html
<GridPlan :placed-items="placedItems" :available-types="availableTypes">
  <template #deleteIcon="{ item }">
    <svg
      viewBox="0 0 24 24"
      style="width: 100%; height: 100%"
      aria-hidden="true"
    >
      <path
        d="M6 6L18 18M18 6L6 18"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      />
    </svg>
  </template>
</GridPlan>
```

You can also render an icon component in this slot. Size it to fill its container
with `width: 100%; height: 100%`. Omitting the slot preserves the default trash icon.

## Editing in 3D

The 3D blueprint supports the same `created`, `change`, `delete`, `select`, and
`unselect` events as the 2D blueprint. Both views share the same items and selection.

- Click an empty floor cell to create an item using the active type.
- Hover an empty floor cell to see its highlight and coordinates. `showCrosshair`
  controls the row and column shading. Cell highlights and hover coordinates are hidden in readonly mode.
- Drag an item to move it. Movement snaps to grid cells.
- Select an item and drag one of its four corner handles to resize its footprint.
- Use the selected item's Depth field to change its vertical size, or Delete to remove it.
- Press Escape to cancel an ongoing drag and clear the selection.
- Drag empty space to orbit the camera; use the mouse wheel to zoom.

Moving and resizing respect grid boundaries and prevent overlaps. The `readonly`
prop disables selection, creation, movement, resizing, depth changes, and deletion.
Hover information and camera navigation remain available. Switching to readonly
clears the current selection.

To display only the 3D blueprint, install the optional `three` peer dependency and use:

```html
<GridPlan
  :renderer3d="Grid3d"
  :placed-items="placedItems"
  :available-types="availableTypes"
  :config="{ showGrid2d: false, showGrid3d: true }"
/>
```

The menu, inventory, and slots remain available in this mode. The 3D container
starts at 480px tall and can be resized using its corner.

## CSS classes

Grid Plan does not ship css.
To customize the styling of the menu and inventory, target the following css classes:

```css
.grid-plan-main {
}
.grid-plan-menu {
}
.grid-plan-menu__summary {
} /* If the menu accordion prop is true */
.grid-plan-menu__body {
} /* If the menu accordion prop is true */
.grid-plan-inventory {
}
.grid-plan-inventory__summary {
}
.grid-plan-inventory__body {
}
.grid-plan-grid {
}
.grid-plan-grid-3d {
}
.grid-plan-grid-3d-label {
}
.grid-plan-icon-layer {
} /* HTML layer over the 2D grid holding componentIcon and deleteIcon slots */
.grid-plan-delete-icon {
} /* Wrapper of the deleteIcon slot content in 2D */
.grid-plan-item {
} /* 2D item rect, with data-item-id; the selected one has .grid-plan-item--selected */
.grid-plan-tooltip {
} /* Item tooltip; data-position gives its side */
.grid-plan-tooltip-arrow {
} /* With tooltipArrow: true; also has data-position */
```

The 2D SVG sets `letter-spacing: normal` and `word-spacing: normal`, so page
spacing set on `body` doesn't spread out the scaled labels.

In 2D, `componentIcon` and `deleteIcon` slot content is rendered as HTML in a
layer over the SVG, not inside it (Safari misplaces HTML inside SVG when it uses
`position` or `transform`, as many icon components do). Each icon wrapper is a
`div.grid-plan-component-icon` laid out in a 32×32px box and scaled to one cell;
the delete icon wrapper is a 16×16px box scaled to the delete button. Built-in and
path icons (`availableTypes[].icon`) are still drawn inside the SVG.

## Icons

A set of icons is provided by grid-plan. These icons are adapted from the great [Tabler icons](https://tablericons.com/) open source icon library.

Icons are used in availableTypes:

```js
const availableTypes = ref([
  {
    color: '#6376DD',
    description: 'router',
    icon: 'router',
    typeId: 1,
    iconColor: '#FFFFFF'
  },
  {...}
])
```

To draw the same icons outside the plan, for example in a legend, use the
exported `icons` (path data by name) or `getIcon`, which resolves any item `icon`
value (a name, path data or an icon object) to exactly what the plan draws:

```js
import { getIcon, icons } from "grid-plan";

icons.server.paths; // ["M3 4m0 3a3 3 0 0 1 3 -3h12...", ...]
const icon = getIcon(type.icon); // null when there is nothing to draw
// { paths, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.44 }
```

```html
<svg v-if="icon" :viewBox="icon.viewBox" width="24" height="24">
  <path
    v-for="d in icon.paths"
    :d="d"
    :fill="icon.fill"
    :stroke="icon.stroke"
    :stroke-width="icon.strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
  />
</svg>
```

The `GridPlanIconName` type lists the names.

| Icon name           |
| ------------------- |
| airConditioning     |
| alertTriangle       |
| analyze             |
| archive             |
| armchair            |
| award               |
| bath                |
| battery             |
| bed                 |
| bell                |
| bellSchool          |
| bolt                |
| boltOff             |
| books               |
| bulb                |
| bulfOff             |
| burger              |
| calculator          |
| camera              |
| cctv                |
| chefHat             |
| circleKey           |
| circuitCapacitor    |
| circuitCell         |
| circuitGround       |
| circuitSwitchClosed |
| circuitSwitchOpen   |
| clock               |
| cloud               |
| cloudComputing      |
| coffee              |
| cpu                 |
| cricuitLoop         |
| database            |
| deviceDesktop       |
| deviceDesktopOff    |
| deviceDualScreen    |
| deviceImac          |
| deviceImacOff       |
| deviceLaptop        |
| deviceLaptopOff     |
| deviceTablet        |
| deviceTabletOff     |
| deviceTv            |
| deviceTvOff         |
| deviceUsb           |
| devicesPc           |
| devicesPcOff        |
| disabled            |
| door                |
| doorEnter           |
| doorExit            |
| elevator            |
| elevatorOff         |
| escalator           |
| escalatorDown       |
| escalatorUp         |
| fingerprint         |
| firstAidKit         |
| flame               |
| folder              |
| folders             |
| headphones          |
| headset             |
| hexagon             |
| home                |
| key                 |
| keyboard            |
| leaf                |
| lock                |
| lockAccess          |
| man                 |
| microphone          |
| microscope          |
| network             |
| networkOff          |
| package             |
| packages            |
| paperclip           |
| phone               |
| plant               |
| plugConnected       |
| power               |
| printer             |
| printerOff          |
| prism               |
| propeller           |
| propellerOff        |
| reportAnalytics     |
| robot               |
| router              |
| salad               |
| server              |
| serverBolt          |
| serverCog           |
| serverOff           |
| shredder            |
| sofa                |
| solarPanel          |
| soup                |
| squareKey           |
| stack               |
| toilet              |
| toiletPaper         |
| toolsKitchen        |
| trafficCone         |
| trash               |
| trolley             |
| volume              |
| wall                |
| washMachine         |
| wave                |
| wifi                |
| windMill            |
| windmillOff         |
| window              |
| world               |

## Local playground development

The standalone demo lives in [`playground/`](playground/README.md) and consumes
the current package through its built `dist` exports. Install workspace dependencies, then run `pnpm run dev` from the root. This builds and watches the
library alongside the playground. Use `pnpm run build:playground` to build the
demo, or `pnpm run test:playground` for its tests.

The package also exports `defaultConfig`, which the playground uses to initialize
its configuration controls:

```js
import { GridPlan, defaultConfig } from "grid-plan";
const config = { ...defaultConfig };
```

## TypeScript

The package includes generated declarations at `dist/types/index.d.ts`.

```ts
import { GridPlan, defaultConfig } from "grid-plan";
import type {
  GridPlanConfig,
  GridPlanItem,
  GridPlanItemType,
  GridPlanTooltipSlotProps,
} from "grid-plan";

const config: GridPlanConfig = { ...defaultConfig, showTooltip: true };
// In a Vue script setup:
// const plan = ref<InstanceType<typeof GridPlan> | null>(null);
```

Keyboard navigation is available in both grid views. Tab to the grid, then use
Right/Down to focus the next item or Left/Up to focus the previous item, wrapping
through the current item order. Enter selects the focused item; Escape clears
focus and selection. In readonly mode, only arrow navigation is enabled.
Focused items show their information, including the `tooltip` slot when
`showTooltip` is enabled. Leaving the grid clears keyboard focus.

The tooltip exposes `data-position="top|bottom|left|right"` for custom CSS.
It reflects the actual placement after boundary adjustments, so styles follow
any automatic flip. For example:

```css
.grid-plan-tooltip[data-position="bottom"] {
  border-top: 2px solid currentColor;
}
```

The `theme` config option accepts `"dark"` (default, preserving the original
palette) or `"light"`. Both the 2D and 3D views update when it changes.
Explicit configuration values override theme defaults; item type colors stay
under your control.

```vue
<GridPlan :config="{ theme: 'light', gridHighlightColor: '#0d9488' }" />
```

Pass only the settings you want to override. Spreading `defaultConfig` into a
light config also explicitly overrides its palette with the dark defaults.
For a complete configuration with the chosen theme applied, use
`resolveConfig({ theme: 'light' })`, exported by `grid-plan`.

### Programmatic item hover

Call `hintItem(item)` on a GridPlan component ref with the same item object accepted
by `focusItem`. It shows the item's hover feedback in the 2D and 3D views without
selecting it or emitting selection events, including in readonly mode. Call
`hintItem(null)` to clear the hint. Pointer hover takes priority over the hint.

```js
planRef.value.hintItem(planRef.value.getItems()[0]);
planRef.value.hintItem(null);
```

## Migrating from v3 to v4

Existing `GridPlan` props, ref methods, and slots remain available. The
`#availableType` and `#inventory` slots now render the standalone controls internally;
without these slots, no internal menu or inventory is rendered.

Remove these grid config properties:

| v3 config                              | v4 replacement                                                    |
| -------------------------------------- | ----------------------------------------------------------------- |
| `showMenu`, `showInventory`            | Omit the corresponding slot, or use `v-if` on standalone controls |
| `accordionMenuTitle`, `inventoryTitle` | `title` prop on `GridPlanMenu` / `GridPlanInventory`              |
| `useAccordionMenu`                     | `accordion` prop on `GridPlanMenu`                                |

For external controls, create a shared controller with `useGridPlan()` and pass
it as `:plan` to the grid, menu, and inventory. Use their default slots for custom
content. See [Shared controller and external controls](#shared-controller-and-external-controls).

Readonly mode now also blocks deletion and type selection through controller
methods. Item `x` and `y` remain numeric; display-coordinate helpers are optional.

`focusItem(item)` now emits `select` when selecting an item and `unselect` when
toggling it off. Review existing event handlers to avoid handling the same action
twice if you also handle it directly where `focusItem()` is called.
