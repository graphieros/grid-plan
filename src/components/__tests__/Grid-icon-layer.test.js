import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import GridPlan from "../GridPlan.vue";
import defaults from "../../default_config";
import { LAYOUT, mockSvgLayout, toPixels } from "./svg-layout";

// Safari draws foreignObject content that has its own layer (position,
// transform, ...) at the SVG origin, so slot HTML must stay out of the SVG.
describe("HTML icon layer", () => {
  let restoreLayout;
  beforeEach(() => {
    restoreLayout = mockSvgLayout();
  });
  afterEach(() => restoreLayout());

  const items = [
    { id: "a", typeId: 1, x: 1, y: 1, w: 2, h: 2 },
    { id: "b", typeId: 1, x: 6, y: 4, w: 1, h: 1 },
  ];

  function mountPlan(props = {}) {
    return mount(GridPlan, {
      props: {
        config: { showTooltip: false, showGrid3d: false },
        availableTypes: [{ typeId: 1, description: "Server" }],
        placedItems: items,
        ...props,
      },
      slots: {
        componentIcon: ({ placedItem }) =>
          h("i", {
            class: "lib-icon",
            "data-id": placedItem.id,
            style: { position: "relative", transform: "rotate(0deg)" },
          }),
        deleteIcon: ({ item }) =>
          h("span", { class: "custom-delete", "data-id": item.id }),
      },
    });
  }

  const translate = (element) =>
    element.style.transform
      .match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/)
      .slice(1)
      .map(Number);

  test("renders slot icons outside the SVG, over their items", async () => {
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    expect(wrapper.find("foreignObject").exists()).toBe(false);
    expect(wrapper.find("svg .lib-icon").exists()).toBe(false);

    const icons = wrapper.findAll(".grid-plan-icon-layer .lib-icon");
    expect(icons.map((icon) => icon.attributes("data-id"))).toEqual(["a", "b"]);
    const box = wrapper.find('.grid-plan-component-icon[data-item-id="a"]');
    expect(translate(box.element)).toEqual(toPixels(wrapper, 1.5, 1.5));
    expect(box.element.style.opacity).toBe("1");
    wrapper.unmount();
  });

  test("follows items and dims non-selected icons", async () => {
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
    await wrapper.vm.$nextTick();
    const icon = (id) =>
      wrapper.find(`.grid-plan-component-icon[data-item-id="${id}"]`).element;
    expect(icon("a").style.opacity).toBe("1");
    expect(icon("b").style.opacity).toBe(String(defaults.nonSelectedOpacity));

    await wrapper.setProps({
      placedItems: [items[0], { ...items[1], x: 10, y: 8 }],
    });
    expect(translate(icon("b"))).toEqual(toPixels(wrapper, 10, 8));
    wrapper.unmount();
  });

  test("draws the custom delete icon on the delete button", async () => {
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".custom-delete").exists()).toBe(false);

    wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
    await wrapper.vm.$nextTick();
    expect(wrapper.find("svg .custom-delete").exists()).toBe(false);
    const icon = wrapper.find(".grid-plan-icon-layer .grid-plan-delete-icon");
    expect(icon.find(".custom-delete").attributes("data-id")).toBe("a");
    const [x, y] = wrapper
      .find(".grid-plan-delete-control")
      .attributes("transform")
      .match(/-?[\d.]+/g)
      .map(Number);
    const [left, top] = translate(icon.element);
    const [expectedLeft, expectedTop] = toPixels(wrapper, x + 0.13, y + 0.13);
    expect(left).toBeCloseTo(expectedLeft);
    expect(top).toBeCloseTo(expectedTop);
    const scale = Number(
      icon.element.style.transform.match(/scale\(([\d.]+)/)[1],
    );
    expect(scale).toBeCloseTo((LAYOUT.scale * 0.39) / 16);
    // The default trash icon is not drawn underneath.
    expect(wrapper.find(".grid-plan-delete-control svg path").exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  test("hides slot icons with showIcons: false and in readonly delete", async () => {
    const wrapper = mountPlan({
      config: { showTooltip: false, showGrid3d: false, showIcons: false },
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".lib-icon").exists()).toBe(false);
    wrapper.unmount();

    const readonly = mountPlan({ readonly: true });
    await readonly.vm.$nextTick();
    expect(readonly.findAll(".lib-icon")).toHaveLength(2);
    expect(readonly.find(".custom-delete").exists()).toBe(false);
    readonly.unmount();
  });

  test("stays on its items while an ancestor animates its scale", async () => {
    // Dialog opening: scale(0.9) at mount, scale(1) after the transition.
    LAYOUT.ancestorScale = 0.9;
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
    await wrapper.vm.$nextTick();
    const icon = (id) =>
      wrapper.find(`.grid-plan-component-icon[data-item-id="${id}"]`).element;
    const expectAt = (element, x, y) => {
      const [left, top] = translate(element);
      const [expectedLeft, expectedTop] = toPixels(wrapper, x, y);
      expect(left).toBeCloseTo(expectedLeft);
      expect(top).toBeCloseTo(expectedTop);
      expect(element.style.transform).toContain(`scale(${LAYOUT.scale / 32})`);
    };
    expectAt(icon("a"), 1.5, 1.5);

    LAYOUT.ancestorScale = 1;
    document.body.dispatchEvent(new Event("transitionend", { bubbles: true }));
    await wrapper.vm.$nextTick();
    expectAt(icon("a"), 1.5, 1.5);

    // Items created after the animation.
    await wrapper.setProps({
      placedItems: [...items, { id: "c", typeId: 1, x: 12, y: 9, w: 1, h: 1 }],
    });
    expectAt(icon("c"), 12, 9);
    wrapper.unmount();
  });

  test.each([
    [0.9, 0.85],
    [0.927, 0.891],
    [1, 0.5],
  ])(
    "stays on its items under a non-uniform ancestor scale(%s, %s)",
    async (x, y) => {
      LAYOUT.ancestorScale = x;
      LAYOUT.ancestorScaleY = y;
      const wrapper = mountPlan();
      await wrapper.vm.$nextTick();
      wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
      await wrapper.vm.$nextTick();
      const icon = wrapper.find('.grid-plan-component-icon[data-item-id="a"]');
      const [left, top] = translate(icon.element);
      const [expectedLeft, expectedTop] = toPixels(wrapper, 1.5, 1.5);
      expect(left).toBeCloseTo(expectedLeft);
      expect(top).toBeCloseTo(expectedTop);
      expect(icon.element.style.transform).toContain(
        `scale(${LAYOUT.scale / 32})`,
      );
      const del = wrapper.find(".grid-plan-delete-icon").element;
      const [x0, y0] = wrapper
        .find(".grid-plan-delete-control")
        .attributes("transform")
        .match(/-?[\d.]+/g)
        .map(Number);
      const [delLeft, delTop] = translate(del);
      const [expectedDelLeft, expectedDelTop] = toPixels(
        wrapper,
        x0 + 0.13,
        y0 + 0.13,
      );
      expect(delLeft).toBeCloseTo(expectedDelLeft);
      expect(delTop).toBeCloseTo(expectedDelTop);
      wrapper.unmount();
    },
  );

  test("anchors the tooltip on its item under a non-uniform ancestor scale", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    LAYOUT.ancestorScale = 0.9;
    LAYOUT.ancestorScaleY = 0.85;
    const wrapper = mountPlan({
      config: { showTooltip: true, showGrid3d: false },
    });
    await wrapper.vm.$nextTick();
    await wrapper
      .find('rect[x="1"][y="1"][width="2"][height="2"]')
      .trigger("mouseenter");
    const anchor = wrapper
      .findComponent({ name: "ItemTooltip" })
      .props("getAnchor")();
    const [left, top] = toPixels(wrapper, 1, 1);
    const [right, bottom] = toPixels(wrapper, 3, 3);
    // Client rect: container origin plus layout pixels scaled per axis.
    expect(anchor.left).toBeCloseTo(LAYOUT.containerLeft + 0.9 * left);
    expect(anchor.right).toBeCloseTo(LAYOUT.containerLeft + 0.9 * right);
    expect(anchor.top).toBeCloseTo(LAYOUT.containerTop + 0.85 * top);
    expect(anchor.bottom).toBeCloseTo(LAYOUT.containerTop + 0.85 * bottom);
    wrapper.unmount();
    vi.unstubAllGlobals();
  });

  test("measures again when an animation from scale(0) ends", async () => {
    LAYOUT.ancestorScale = 0;
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".grid-plan-icon-layer").exists()).toBe(false);

    LAYOUT.ancestorScale = 1;
    document.body.dispatchEvent(new Event("animationend", { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.findAll(".grid-plan-icon-layer .lib-icon")).toHaveLength(2);
    wrapper.unmount();
  });

  test("renders nothing until the SVG is laid out", async () => {
    restoreLayout();
    restoreLayout = () => {};
    const wrapper = mountPlan();
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".grid-plan-icon-layer").exists()).toBe(false);
    wrapper.unmount();
  });
});
