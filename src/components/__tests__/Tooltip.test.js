import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { h } from "vue";
import { mount } from "@vue/test-utils";
import GridPlan from "../GridPlan.vue";
import ItemTooltip from "../ItemTooltip.vue";

beforeEach(() => {
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("optional item tooltip", () => {
  test("adds configured display coordinates while preserving the existing coordinates string", async () => {
    let scope;
    const wrapper = mount(ItemTooltip, {
      props: {
        item: {
          id: "a",
          typeId: 1,
          description: "Server",
          x: 1,
          y: 2,
          w: 1,
          h: 1,
        },
        coordinates: "B-3",
        getAnchor: () => null,
      },
      slots: {
        default: (value) => {
          scope = value;
          return h("span", value.coordinates);
        },
      },
    });
    expect(scope.coordinates).toBe("B-3");
    expect(scope.displayCoordinates).toEqual({ x: "B", y: "3", label: "B-3" });
    await wrapper.setProps({
      config: { abscissaType: "numeric", ordinatesType: "alphabetic" },
      coordinates: "2-C",
    });
    expect(scope.coordinates).toBe("2-C");
    expect(scope.displayCoordinates).toEqual({ x: "2", y: "C", label: "2-C" });
    expect(scope.item).toMatchObject({ x: 1, y: 2 });
    wrapper.unmount();
  });
  test("applies all configured styles to custom content and supports CSS lengths", async () => {
    const wrapper = mount(ItemTooltip, {
      props: {
        item: { description: "Server" },
        getAnchor: () => null,
        config: {
          tooltipColor: "#aabbcc",
          tooltipBackgroundColor: "#112233",
          tooltipBorderRadius: 12,
          tooltipLineHeight: 2,
          tooltipPadding: "6px 10px",
          tooltipBorder: "2px solid red",
          tooltipBoxShadow: "none",
          tooltipWidth: 320,
          tooltipMaxWidth: 360,
          tooltipMaxHeight: 220,
        },
      },
      slots: { default: "<span>Custom content</span>" },
    });
    const style = wrapper.find(".grid-plan-tooltip").element.style;
    expect(style.color).toBe("rgb(170, 187, 204)");
    expect(style.backgroundColor).toBe("rgb(17, 34, 51)");
    expect(style.borderRadius).toBe("12px");
    expect(style.lineHeight).toBe("2");
    expect(style.padding).toBe("6px 10px");
    expect(style.border).toBe("2px solid red");
    expect(style.boxShadow).toBe("none");
    expect(style.width).toBe("320px");
    expect(style.maxWidth).toBe("360px");
    expect(style.maxHeight).toBe("220px");
    await wrapper.setProps({
      config: {
        tooltipWidth: "20rem",
        tooltipMaxWidth: "90%",
        tooltipMaxHeight: "50vh",
        tooltipBorderRadius: "1rem",
        tooltipPadding: 4,
        tooltipLineHeight: "24px",
      },
    });
    expect(style.width).toBe("20rem");
    expect(style.maxWidth).toBe("90%");
    expect(style.maxHeight).toBe("50vh");
    expect(style.borderRadius).toBe("1rem");
    expect(style.padding).toBe("4px");
    expect(style.lineHeight).toBe("24px");
    wrapper.unmount();
  });

  test("repositions when configured width changes instead of assuming a fixed width", async () => {
    const container = document.createElement("div");
    container.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 600,
      height: 400,
    });
    const wrapper = mount(ItemTooltip, {
      props: {
        item: { description: "Server" },
        container,
        getAnchor: () => ({ left: 250, right: 350, top: 150, bottom: 180 }),
        config: { tooltipWidth: 160, tooltipMaxWidth: 420 },
      },
    });
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetWidth",
      {
        get() {
          return parseFloat(this.style.width);
        },
      },
    );
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetHeight",
      { value: 60 },
    );
    await wrapper.setProps({ coordinates: "A-1" });
    expect(wrapper.find(".grid-plan-tooltip").element.style.left).toBe("220px");
    await wrapper.setProps({
      config: { tooltipWidth: 400, tooltipMaxWidth: 420 },
    });
    expect(wrapper.find(".grid-plan-tooltip").element.style.left).toBe("100px");
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-side")).toBe(
      "top",
    );
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-position")).toBe(
      "top",
    );
    wrapper.unmount();
  });
  test("converts client rects to the container's pixels under an ancestor scale", async () => {
    // Container laid out at 600x400, rendered at 0.5 scale by an ancestor.
    const container = document.createElement("div");
    Object.defineProperty(container, "offsetWidth", { value: 600 });
    Object.defineProperty(container, "offsetHeight", { value: 400 });
    container.getBoundingClientRect = () => ({
      left: 100,
      top: 50,
      width: 300,
      height: 200,
    });
    const wrapper = mount(ItemTooltip, {
      props: {
        item: { description: "Server" },
        container,
        // Item at (250, 150)-(350, 180) in container pixels, as client rect.
        getAnchor: () => ({ left: 225, right: 275, top: 125, bottom: 140 }),
        config: { tooltipWidth: 160 },
      },
    });
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetWidth",
      {
        get() {
          return parseFloat(this.style.width);
        },
      },
    );
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetHeight",
      { value: 60 },
    );
    await wrapper.setProps({ coordinates: "A-1" });
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-side")).toBe(
      "top",
    );
    expect(wrapper.find(".grid-plan-tooltip").element.style.left).toBe("220px");
    expect(wrapper.find(".grid-plan-tooltip").element.style.top).toBe("80px");
    wrapper.unmount();
  });

  describe("tooltipOffset", () => {
    // 160x60 tooltip; item at (250, 150)-(350, 180) in a 600x400 container.
    async function place(config, anchor = { top: 150, bottom: 180 }) {
      const container = document.createElement("div");
      container.getBoundingClientRect = () => ({
        left: 0,
        top: 0,
        width: 600,
        height: 400,
      });
      const wrapper = mount(ItemTooltip, {
        props: {
          item: { description: "Server" },
          container,
          getAnchor: () => ({ left: 250, right: 350, ...anchor }),
          preferred: config.tooltipPosition,
          config: { tooltipWidth: 160, ...config },
        },
      });
      Object.defineProperty(
        wrapper.find(".grid-plan-tooltip").element,
        "offsetWidth",
        {
          get() {
            return parseFloat(this.style.width);
          },
        },
      );
      Object.defineProperty(
        wrapper.find(".grid-plan-tooltip").element,
        "offsetHeight",
        { value: 60 },
      );
      await wrapper.setProps({ coordinates: "A-1" });
      const result = {
        side: wrapper.find(".grid-plan-tooltip").attributes("data-side"),
        left: parseFloat(wrapper.find(".grid-plan-tooltip").element.style.left),
        top: parseFloat(wrapper.find(".grid-plan-tooltip").element.style.top),
      };
      wrapper.unmount();
      return result;
    }

    test.each([
      // side, default position, position with tooltipOffset: 15
      ["top", { left: 220, top: 80 }, { left: 220, top: 65 }],
      ["bottom", { left: 220, top: 190 }, { left: 220, top: 205 }],
      ["left", { left: 80, top: 135 }, { left: 65, top: 135 }],
      ["right", { left: 360, top: 135 }, { left: 375, top: 135 }],
    ])("moves a %s tooltip away from its item", async (side, base, moved) => {
      expect(await place({ tooltipPosition: side })).toEqual({ side, ...base });
      expect(await place({ tooltipPosition: side, tooltipOffset: 0 })).toEqual({
        side,
        ...base,
      });
      expect(await place({ tooltipPosition: side, tooltipOffset: 15 })).toEqual(
        { side, ...moved },
      );
    });

    test("follows an automatic flip", async () => {
      // No room above an item near the top: shown below, offset downwards.
      expect(
        await place(
          { tooltipPosition: "top", tooltipOffset: 15 },
          { top: 60, bottom: 100 },
        ),
      ).toEqual({ side: "bottom", left: 220, top: 125 });
    });

    test("brings the tooltip closer with negative values, never over the item", async () => {
      expect(
        await place({ tooltipPosition: "top", tooltipOffset: -4 }),
      ).toEqual({ side: "top", left: 220, top: 84 });
      expect(
        await place({ tooltipPosition: "top", tooltipOffset: -50 }),
      ).toEqual({ side: "top", left: 220, top: 90 });
    });
  });

  test("uses each axis' own factor under a non-uniform ancestor scale", async () => {
    // Laid out at 600x400, rendered at scale(0.9, 0.85): 540x340.
    const container = document.createElement("div");
    Object.defineProperty(container, "offsetWidth", { value: 600 });
    Object.defineProperty(container, "offsetHeight", { value: 400 });
    container.getBoundingClientRect = () => ({
      left: 100,
      top: 50,
      width: 540,
      height: 340,
    });
    const wrapper = mount(ItemTooltip, {
      props: {
        item: { description: "Server" },
        container,
        // Item at (250, 150)-(350, 180) in container pixels, as client rect.
        getAnchor: () => ({
          left: 100 + 0.9 * 250,
          right: 100 + 0.9 * 350,
          top: 50 + 0.85 * 150,
          bottom: 50 + 0.85 * 180,
        }),
        config: { tooltipWidth: 160 },
      },
    });
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetWidth",
      {
        get() {
          return parseFloat(this.style.width);
        },
      },
    );
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetHeight",
      { value: 60 },
    );
    await wrapper.setProps({ coordinates: "A-1" });
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-side")).toBe(
      "top",
    );
    expect(
      parseFloat(wrapper.find(".grid-plan-tooltip").element.style.left),
    ).toBeCloseTo(220);
    expect(
      parseFloat(wrapper.find(".grid-plan-tooltip").element.style.top),
    ).toBeCloseTo(80);
    wrapper.unmount();
  });

  test("moves away from obstacles such as the delete button", async () => {
    const container = document.createElement("div");
    container.getBoundingClientRect = () => ({
      left: 100,
      top: 50,
      width: 600,
      height: 400,
    });
    const obstacles = [];
    const wrapper = mount(ItemTooltip, {
      props: {
        item: { description: "Server" },
        container,
        getAnchor: () => ({ left: 350, right: 450, top: 200, bottom: 230 }),
        getObstacles: () => obstacles,
        config: { tooltipWidth: 160 },
      },
    });
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetWidth",
      {
        get() {
          return parseFloat(this.style.width);
        },
      },
    );
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetHeight",
      { value: 60 },
    );
    await wrapper.setProps({ coordinates: "A-1" });
    expect(wrapper.find(".grid-plan-tooltip").element.style.top).toBe("80px");
    // A button just above the item's right corner, in client coordinates.
    obstacles.push({ left: 420, right: 442, top: 170, bottom: 192 });
    await wrapper.setProps({ coordinates: "A-2" });
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-side")).toBe(
      "top",
    );
    expect(wrapper.find(".grid-plan-tooltip").element.style.top).toBe("50px");
    expect(wrapper.find(".grid-plan-tooltip").element.style.left).toBe("220px");
    wrapper.unmount();
  });
  test("forwards the full item on readonly hover and allows selection only when editable", async () => {
    const render = ({ item, isSelected, coordinates, view }) =>
      h(
        "div",
        {
          class: "custom-tooltip",
          "data-selected": String(isSelected),
          "data-view": view,
        },
        `${item.description} ${coordinates} ${item.metadata.serial}`,
      );
    const wrapper = mount(GridPlan, {
      props: {
        readonly: true,
        config: { showGrid3d: false },
        availableTypes: [{ typeId: 1, description: "Server" }],
        placedItems: [
          {
            id: "a",
            typeId: 1,
            x: 2,
            y: 2,
            w: 2,
            h: 1,
            metadata: { serial: "ABC" },
          },
        ],
      },
      slots: { tooltip: render },
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".grid-plan-tooltip").exists()).toBe(false);
    await wrapper.setProps({
      config: {
        ...wrapper.props("config"),
        showTooltip: true,
        tooltipPadding: 20,
        tooltipWidth: 180,
      },
    });
    const item = wrapper.find('rect[x="2"][y="2"][width="2"][height="1"]');
    await item.trigger("mouseenter");
    expect(wrapper.find(".custom-tooltip").text()).toBe("Server C-3, D-3 ABC");
    expect(wrapper.find(".grid-plan-tooltip").element.style.padding).toBe(
      "20px",
    );
    expect(wrapper.find(".grid-plan-tooltip").element.style.width).toBe(
      "180px",
    );
    expect(wrapper.find(".custom-tooltip").attributes()).toMatchObject({
      "data-selected": "false",
      "data-view": "2d",
    });
    expect(wrapper.find(".grid-plan-item-info").exists()).toBe(false);
    expect(wrapper.emitted("select")).toBeUndefined();
    await item.trigger("mouseleave");
    expect(wrapper.find(".grid-plan-tooltip").exists()).toBe(false);
    wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".custom-tooltip").exists()).toBe(false);
    expect(wrapper.vm.getActiveItem()).toEqual({});
    await wrapper.setProps({ readonly: false });
    wrapper.vm.selectItem(wrapper.vm.getItems()[0]);
    await wrapper.vm.$nextTick();
    expect(wrapper.find(".custom-tooltip").attributes("data-selected")).toBe(
      "true",
    );
    await wrapper.setProps({
      config: { ...wrapper.props("config"), showTooltip: false },
    });
    expect(wrapper.find(".grid-plan-tooltip").exists()).toBe(false);
    expect(wrapper.find(".grid-plan-item-info").exists()).toBe(true);
    wrapper.unmount();
  });

  test("positions relative to its own boundary and updates after a resize", async () => {
    const container = document.createElement("div");
    container.getBoundingClientRect = () => ({
      left: 100,
      top: 50,
      width: 400,
      height: 300,
    });
    const wrapper = mount(ItemTooltip, {
      props: {
        item: { description: "Server", w: 1, h: 1 },
        coordinates: "A-1",
        container,
        getAnchor: () => ({ left: 250, right: 350, top: 60, bottom: 100 }),
      },
    });
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetWidth",
      { value: 100 },
    );
    Object.defineProperty(
      wrapper.find(".grid-plan-tooltip").element,
      "offsetHeight",
      { value: 50 },
    );
    await wrapper.setProps({ preferred: "bottom" });
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-side")).toBe(
      "bottom",
    );
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-position")).toBe(
      "bottom",
    );
    expect(wrapper.find(".grid-plan-tooltip").element.style.left).toBe("150px");
    expect(wrapper.find(".grid-plan-tooltip").element.style.top).toBe("60px");
    expect(wrapper.find(".grid-plan-tooltip").attributes("role")).toBe(
      "tooltip",
    );
    await wrapper.setProps({
      getAnchor: () => ({ left: 250, right: 350, top: 290, bottom: 330 }),
      preferred: "bottom",
    });
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-side")).toBe(
      "top",
    );
    expect(wrapper.find(".grid-plan-tooltip").attributes("data-position")).toBe(
      "top",
    );
    expect(wrapper.find(".grid-plan-tooltip").element.style.top).toBe("180px");
    wrapper.unmount();
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });
});

describe("tooltip arrow", () => {
  // 160x60 tooltip; item at (250, 150)-(350, 180) in a 600x400 container.
  async function place(config, { arrowWidth } = {}) {
    const container = document.createElement("div");
    container.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 600,
      height: 400,
    });
    const wrapper = mount(ItemTooltip, {
      props: {
        item: { description: "Server" },
        container,
        getAnchor: () => ({ left: 250, right: 350, top: 150, bottom: 180 }),
        preferred: config.tooltipPosition,
        config: { tooltipWidth: 160, ...config },
      },
    });
    const tip = wrapper.find(".grid-plan-tooltip").element;
    Object.defineProperty(tip, "offsetWidth", {
      get() {
        return parseFloat(this.style.width);
      },
    });
    Object.defineProperty(tip, "offsetHeight", { value: 60 });
    const arrow = wrapper.find(".grid-plan-tooltip-arrow");
    // Emulates a browser resolving a CSS length such as 1rem.
    if (arrow.exists() && arrowWidth)
      Object.defineProperty(arrow.element, "offsetWidth", {
        get() {
          return this.style.width === config.tooltipArrowSize ? arrowWidth : 0;
        },
      });
    await wrapper.setProps({ coordinates: "A-1" });
    return { wrapper, tip, arrow };
  }

  test("is not drawn by default", async () => {
    const { wrapper, tip } = await place({});
    expect(wrapper.find(".grid-plan-tooltip-arrow").exists()).toBe(false);
    expect(tip.style.top).toBe("80px");
    wrapper.unmount();
  });

  test.each([
    // side, tooltip position, arrow box, clip path
    [
      "top",
      { left: 220, top: 72 },
      { left: 292, top: 132, width: 16, height: 8 },
      "polygon(0% 0%, 100% 0%, 50% 100%)",
    ],
    [
      "bottom",
      { left: 220, top: 198 },
      { left: 292, top: 190, width: 16, height: 8 },
      "polygon(50% 0%, 100% 100%, 0% 100%)",
    ],
    [
      "left",
      { left: 72, top: 135 },
      { left: 232, top: 157, width: 8, height: 16 },
      "polygon(0% 0%, 100% 50%, 0% 100%)",
    ],
    [
      "right",
      { left: 368, top: 135 },
      { left: 360, top: 157, width: 8, height: 16 },
      "polygon(100% 0%, 100% 100%, 0% 50%)",
    ],
  ])(
    "points at the item from a %s tooltip, outside the scrolling box",
    async (side, position, box, clipPath) => {
      const { wrapper, tip, arrow } = await place({
        tooltipPosition: side,
        tooltipArrow: true,
        tooltipBackgroundColor: "#123456",
      });
      // The arrow adds its size (8px by default) to the gap.
      expect(parseFloat(tip.style.left)).toBe(position.left);
      expect(parseFloat(tip.style.top)).toBe(position.top);
      expect(tip.contains(arrow.element)).toBe(false);
      expect(tip.style.overflow).toBe("auto");
      const style = arrow.element.style;
      expect(arrow.attributes("data-position")).toBe(side);
      expect(arrow.attributes("aria-hidden")).toBe("true");
      expect({
        left: parseFloat(style.left),
        top: parseFloat(style.top),
        width: parseFloat(style.width),
        height: parseFloat(style.height),
      }).toEqual(box);
      expect(style.clipPath).toBe(clipPath);
      expect(style.backgroundColor).toBe("rgb(18, 52, 86)");
      expect(style.visibility).toBe("visible");
      wrapper.unmount();
    },
  );

  test("adds to tooltipOffset and accepts CSS lengths", async () => {
    const top = async (config, options) => {
      const { wrapper, tip, arrow } = await place(
        { tooltipArrow: true, ...config },
        options,
      );
      const result = {
        tip: parseFloat(tip.style.top),
        arrow: parseFloat(arrow.element.style.height),
      };
      wrapper.unmount();
      return result;
    };
    // Item top 150, tooltip 60 high: top = 150 - gap - 60.
    expect(await top({ tooltipArrowSize: 12, tooltipOffset: 5 })).toEqual({
      tip: 150 - 12 - 15 - 60,
      arrow: 12,
    });
    expect(await top({ tooltipArrowSize: "6px" })).toEqual({
      tip: 150 - 6 - 10 - 60,
      arrow: 6,
    });
    expect(await top({ tooltipArrowSize: "1rem" }, { arrowWidth: 16 })).toEqual(
      { tip: 150 - 16 - 10 - 60, arrow: 16 },
    );
    // A negative offset never lets the arrow reach into the item.
    expect(await top({ tooltipOffset: -40 })).toEqual({
      tip: 150 - 8 - 60,
      arrow: 8,
    });
  });
});
