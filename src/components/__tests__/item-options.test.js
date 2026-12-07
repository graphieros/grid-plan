import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import GridPlan from "../GridPlan.vue";
import { useGridPlan } from "../../composables/useGridPlan";
import { LAYOUT, mockSvgLayout, toPixels } from "./svg-layout";

let restoreLayout;
beforeEach(() => {
  restoreLayout = mockSvgLayout();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});
afterEach(() => {
  restoreLayout();
  vi.unstubAllGlobals();
});

const types = [{ typeId: 1, description: "Rack", color: "#3366dd" }];
const rack = (overrides = {}) => ({
  id: "rack",
  typeId: 1,
  x: 2,
  y: 2,
  w: 2,
  h: 2,
  ...overrides,
});
const other = { id: "other", typeId: 1, x: 6, y: 6, w: 2, h: 1 };

function mountPlan(props = {}, slots = {}) {
  return mount(GridPlan, {
    props: {
      config: { showTooltip: false, showGrid3d: false },
      availableTypes: types,
      placedItems: [rack(), other],
      ...props,
    },
    slots,
  });
}

const itemRect = (wrapper, { x, y, w, h }) =>
  wrapper.find(`rect[x="${x}"][y="${y}"][width="${w}"][height="${h}"]`);
const clicked = (wrapper) =>
  (wrapper.emitted("itemClick") ?? []).map(([item]) => item.id);

describe("locked items", () => {
  test("are clicked but never selected, moved or deleted", async () => {
    const wrapper = mountPlan({ placedItems: [rack({ locked: true }), other] });
    await wrapper.vm.$nextTick();
    const item = wrapper.vm.getItems()[0];

    await itemRect(wrapper, item).trigger("click");
    expect(clicked(wrapper)).toEqual(["rack"]);
    expect(wrapper.emitted("select")).toBeUndefined();
    expect(wrapper.vm.getActiveItem()).toEqual({});

    wrapper.vm.selectItem(item);
    wrapper.vm.focusItem(item);
    wrapper.vm.deleteItem(item);
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.getActiveItem()).toEqual({});
    expect(wrapper.vm.getItems()).toHaveLength(2);
    expect(wrapper.emitted("delete")).toBeUndefined();
    // No handles or delete control: nothing is selected.
    expect(wrapper.find(".grid-plan-delete-control").exists()).toBe(false);
    expect(wrapper.find("rect[style*='nwse-resize']").exists()).toBe(false);
    wrapper.unmount();
  });

  test("keep keyboard focus, hover, hints and Enter clicks", async () => {
    const wrapper = mountPlan({ placedItems: [rack({ locked: true }), other] });
    await wrapper.vm.$nextTick();
    const item = wrapper.vm.getItems()[0];
    const grid = wrapper.find(".grid-plan-grid");

    await grid.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.find(".grid-plan-keyboard-focus").attributes("x")).toBe("2");
    await grid.trigger("keydown", { key: "Enter" });
    expect(clicked(wrapper)).toEqual(["rack"]);
    expect(wrapper.vm.getActiveItem()).toEqual({});

    await grid.trigger("keydown", { key: "Escape" });
    await itemRect(wrapper, item).trigger("mouseenter");
    expect(wrapper.find(".grid-plan-hover-corners").exists()).toBe(true);
    expect(wrapper.find(".grid-plan-item-info").text()).toContain("Rack");
    await itemRect(wrapper, item).trigger("mouseleave");

    wrapper.vm.hintItem(item);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".grid-plan-hover-corners").exists()).toBe(true);
    wrapper.unmount();
  });

  test("locking the selected item clears the selection", async () => {
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".grid-plan-delete-control").exists()).toBe(true);

    await wrapper.setProps({ placedItems: [rack({ locked: true }), other] });
    expect(wrapper.vm.getActiveItem()).toEqual({});
    expect(wrapper.find(".grid-plan-delete-control").exists()).toBe(false);
    wrapper.unmount();
  });
});

describe("itemClick", () => {
  test("is sent for clicks and Enter, then the item is selected", async () => {
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    const item = wrapper.vm.getItems()[0];

    await itemRect(wrapper, item).trigger("click");
    expect(clicked(wrapper)).toEqual(["rack"]);
    expect(wrapper.emitted("select")).toHaveLength(1);

    // A click on the selected item: itemClick, then unselect.
    await itemRect(wrapper, item).trigger("click");
    expect(clicked(wrapper)).toEqual(["rack", "rack"]);
    expect(wrapper.emitted("unselect")).toHaveLength(1);

    const grid = wrapper.find(".grid-plan-grid");
    await grid.trigger("keydown", { key: "ArrowLeft" });
    await grid.trigger("keydown", { key: "Enter" });
    expect(clicked(wrapper)).toEqual(["rack", "rack", "other"]);
    expect(wrapper.vm.getActiveItem().id).toBe("other");
    wrapper.unmount();
  });

  test("is not sent after dragging the selected item", async () => {
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
    await wrapper.vm.$nextTick();
    const item = itemRect(wrapper, wrapper.vm.getItems()[0]);
    const svg = wrapper.find("svg");
    // Emulated layout: 30px per unit; the grid's (0, 0) is at the pixel below.
    const [x, y] = toPixels(wrapper, 2.5, 2.5).map(
      (value, i) => value + (i ? LAYOUT.containerTop : LAYOUT.containerLeft),
    );
    window.SVGSVGElement.prototype.createSVGPoint = () => ({
      x: 0,
      y: 0,
      matrixTransform() {
        return { x: (this.x - x) / 30 + 2.5, y: (this.y - y) / 30 + 2.5 };
      },
    });
    window.SVGSVGElement.prototype.getScreenCTM = () => ({
      inverse: () => ({}),
    });
    await item.trigger("mousedown", { clientX: x, clientY: y });
    await svg.trigger("mousemove", { clientX: x + 60, clientY: y });
    await svg.trigger("mouseup", { clientX: x + 60, clientY: y });
    await item.trigger("click");
    expect(wrapper.emitted("change")).toHaveLength(1);
    expect(wrapper.emitted("itemClick")).toBeUndefined();
    delete window.SVGSVGElement.prototype.createSVGPoint;
    wrapper.unmount();
  });

  test("is sent by read-only plans", async () => {
    const wrapper = mountPlan({ readonly: true });
    await wrapper.vm.$nextTick();
    await itemRect(wrapper, wrapper.vm.getItems()[1]).trigger("click");
    const grid = wrapper.find(".grid-plan-grid");
    await grid.trigger("keydown", { key: "ArrowRight" });
    await grid.trigger("keydown", { key: "Enter" });
    expect(clicked(wrapper)).toEqual(["other", "rack"]);
    expect(wrapper.emitted("select")).toBeUndefined();
    wrapper.unmount();
  });

  test("reaches controller listeners", () => {
    const plan = useGridPlan({ placedItems: [rack()], availableTypes: types });
    const listener = vi.fn();
    plan.on("itemClick", listener);
    plan.clickItem({ ...plan.items[0] });
    expect(listener).toHaveBeenCalledWith(plan.items[0]);
    plan.clickItem({ id: "missing" });
    expect(listener).toHaveBeenCalledOnce();
  });
});

describe("deletable: false", () => {
  test("hides the delete control and blocks deletion", async () => {
    const wrapper = mountPlan(
      { placedItems: [rack({ deletable: false }), other] },
      { deleteIcon: () => h("span", { class: "custom-delete" }) },
    );
    await wrapper.vm.$nextTick();
    const item = wrapper.vm.getItems()[0];
    wrapper.vm.selectItem(item);
    await wrapper.vm.$nextTick();
    // Still selectable, movable and resizable.
    expect(wrapper.vm.getActiveItem().id).toBe("rack");
    expect(wrapper.find("rect[style*='nwse-resize']").exists()).toBe(true);
    expect(wrapper.find(".grid-plan-delete-control").exists()).toBe(false);
    expect(wrapper.find(".custom-delete").exists()).toBe(false);
    wrapper.vm.deleteItem(item);
    expect(wrapper.vm.getItems()).toHaveLength(2);
    expect(wrapper.emitted("delete")).toBeUndefined();

    wrapper.vm.selectItem(wrapper.vm.getItems()[1]);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".grid-plan-delete-control").exists()).toBe(true);
    expect(wrapper.find(".custom-delete").exists()).toBe(true);
    wrapper.unmount();
  });
});

describe("itemStyleOverridesType", () => {
  const styled = rack({ color: "#ffbf00", icon: "server", description: "New" });
  const typed = [
    { typeId: 1, description: "Rack", color: "#3366dd", depth: 2 },
  ];

  test("off by default: the type's fields win", () => {
    const plan = useGridPlan({ placedItems: [styled], availableTypes: typed });
    expect(plan.items[0]).toMatchObject({
      color: "#3366dd",
      description: "Rack",
      icon: "server",
      depth: 2,
    });
  });

  test("lets the item's own fields win, also after type edits", async () => {
    const options = {
      placedItems: [styled],
      availableTypes: typed,
      config: { itemStyleOverridesType: true },
    };
    const plan = useGridPlan(options);
    expect(plan.items[0]).toMatchObject({
      typeId: 1,
      color: "#ffbf00",
      description: "New",
      icon: "server",
      depth: 2,
    });
    const wrapper = mount(GridPlan, { props: { plan, config: {} } });
    await wrapper.vm.$nextTick();
    expect(itemRect(wrapper, styled).attributes("fill")).toBe("#ffbf00");
    wrapper.unmount();
  });

  test("applies when toggled and when types change", async () => {
    const wrapper = mount(GridPlan, {
      props: {
        config: { showTooltip: false },
        availableTypes: typed,
        placedItems: [styled, other],
      },
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.getItems()[0].color).toBe("#3366dd");
    await wrapper.setProps({ config: { itemStyleOverridesType: true } });
    expect(wrapper.vm.getItems()[0].color).toBe("#ffbf00");
    expect(wrapper.vm.getItems()[1].color).toBe("#3366dd");

    await wrapper.setProps({
      availableTypes: [{ typeId: 1, description: "Rack", color: "#00aa00" }],
    });
    expect(wrapper.vm.getItems()[0]).toMatchObject({
      color: "#ffbf00",
      description: "New",
    });
    expect(wrapper.vm.getItems()[0].depth).toBeUndefined();
    expect(wrapper.vm.getItems()[1].color).toBe("#00aa00");

    await wrapper.setProps({ config: { itemStyleOverridesType: false } });
    expect(wrapper.vm.getItems()[0].color).toBe("#00aa00");
    wrapper.unmount();
  });
});

describe("layout variables", () => {
  const variable = (wrapper, name) =>
    wrapper.find(".grid-plan-main").element.style.getPropertyValue(name);

  test("give the position of the axis labels in the component", async () => {
    const offset = vi
      .spyOn(window.HTMLElement.prototype, "offsetTop", "get")
      .mockImplementation(function () {
        return this.classList.contains("grid-plan-grid") ? 50 : 0;
      });
    const wrapper = mountPlan({}, { before: () => h("p", "Above") });
    await wrapper.vm.$nextTick();
    await wrapper.vm.$nextTick();
    const [left, top] = toPixels(wrapper, -1, -1);
    expect(parseFloat(variable(wrapper, "--grid-plan-grid-top"))).toBeCloseTo(
      50 + top,
    );
    expect(parseFloat(variable(wrapper, "--grid-plan-grid-left"))).toBeCloseTo(
      left,
    );
    expect(variable(wrapper, "--grid-plan-cell-size")).toBe(
      `${LAYOUT.scale}px`,
    );
    // The label row sits one cell above the grid.
    const [, gridTop] = toPixels(wrapper, 0, 0);
    expect(gridTop - top).toBe(LAYOUT.scale);
    // The same values, for UI outside the component.
    const [layout] = wrapper.emitted("layout").at(-1);
    expect(layout.gridTop).toBeCloseTo(50 + top);
    expect(layout.gridLeft).toBeCloseTo(left);
    expect(layout.cellSize).toBe(LAYOUT.scale);

    await wrapper.setProps({ config: { showGrid2d: false } });
    expect(variable(wrapper, "--grid-plan-grid-top")).toBe("");
    expect(wrapper.emitted("layout").at(-1)).toEqual([null]);
    offset.mockRestore();
    wrapper.unmount();
  });
});

describe("SVG text spacing", () => {
  test("ignores the page's letter and word spacing", async () => {
    const wrapper = mountPlan();
    const style = wrapper.find("svg").element.style;
    expect(style.letterSpacing).toBe("normal");
    expect(style.wordSpacing).toBe("normal");
    wrapper.unmount();
  });
});
