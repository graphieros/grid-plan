import { describe, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import GridPlan from "../GridPlan.vue";
import { useGridCoordinates } from "../../composables/useGridCoordinates";
import { resolveConfig } from "../../config";
import { formatCoordinate } from "../../lib/coordinates";

// One tile is 2×2 units: units 0-1 are tile A / 1, units 2-3 tile B / 2...
const tiles = (type) => (index) =>
  formatCoordinate(Math.floor(index / 2), type);

const coordinates = (config) => useGridCoordinates(() => resolveConfig(config));

describe("axis formatters", () => {
  test("replace the labels and receive the index after reversal", () => {
    const calls = [];
    const { gridCoordinates } = coordinates({
      gridWidth: 4,
      gridHeight: 3,
      abscissaFormatter: tiles("alphabetic"),
      ordinatesFormatter: (index) => {
        calls.push(index);
        return `U${index + 1}`;
      },
      reverseOrdinates: true,
    });
    expect(gridCoordinates.value).toEqual({
      abs: ["A", "A", "B", "B"],
      ord: ["U3", "U2", "U1"],
    });
    expect(calls).toEqual([2, 1, 0]);
  });

  test("take precedence over abscissaType and ordinatesType", () => {
    const { gridCoordinates } = coordinates({
      gridWidth: 2,
      gridHeight: 2,
      abscissaType: "numeric",
      ordinatesType: "alphabetic",
      abscissaFormatter: (i) => `x${i}`,
      ordinatesFormatter: (i) => i * 10,
    });
    expect(gridCoordinates.value).toEqual({
      abs: ["x0", "x1"],
      ord: ["0", "10"],
    });
  });

  test("group neighboring units that share a label", () => {
    const { axisSpans } = coordinates({
      gridWidth: 5,
      gridHeight: 4,
      abscissaFormatter: (i) => ["A", "A", "B", "A", "A"][i],
    });
    expect(axisSpans.value.abs.spans).toEqual([
      { label: "A", start: 0, size: 2 },
      { label: "B", start: 2, size: 1 },
      { label: "A", start: 3, size: 2 },
    ]);
    expect(axisSpans.value.abs.at.map((span) => span.start)).toEqual([
      0, 0, 2, 3, 3,
    ]);
    expect(axisSpans.value.ord.spans.map((span) => span.size)).toEqual([
      1, 1, 1, 1,
    ]);
  });

  test("display coordinates drop the second part when both ends match", () => {
    const { displayCoordinates } = coordinates({
      abscissaFormatter: tiles("alphabetic"),
      ordinatesFormatter: tiles("numeric"),
    });
    const item = (x, y, w, h) => displayCoordinates({ x, y, w, h });
    expect(item(4, 2, 2, 2)).toEqual({ x: "C", y: "2", label: "C-2" });
    expect(item(4, 2, 2, 4)).toEqual({ x: "C", y: "2", label: "C-2, C-3" });
    expect(item(5, 3, 1, 1).label).toBe("C-2");
    expect(item(3, 2, 2, 2).label).toBe("B-2, C-2");
  });

  test("keep 1×1 and larger items unchanged without formatters", () => {
    const { itemCoordinates } = coordinates({});
    expect(itemCoordinates({ x: 0, y: 0, w: 1, h: 1 })).toBe("A-1");
    expect(itemCoordinates({ x: 0, y: 0, w: 2, h: 2 })).toBe("A-1, B-2");
  });

  test("resolveConfig keeps formatters and treats null as unset", () => {
    const formatter = (i) => String(i);
    expect(
      resolveConfig({ abscissaFormatter: formatter }).abscissaFormatter,
    ).toBe(formatter);
    const config = resolveConfig({ abscissaFormatter: null });
    expect(config.abscissaFormatter).toBeNull();
    expect(useGridCoordinates(() => config).gridCoordinates.value.abs[0]).toBe(
      "A",
    );
  });
});

describe("grouped labels in GridPlan", () => {
  const item = { id: "a", typeId: 1, x: 4, y: 2, w: 2, h: 2 };

  function mountPlan(config = {}) {
    let inventory;
    const wrapper = mount(GridPlan, {
      props: {
        availableTypes: [{ typeId: 1, description: "Rack" }],
        placedItems: [item],
        config: {
          showGrid3d: false,
          showTooltip: false,
          gridWidth: 8,
          gridHeight: 6,
          abscissaFormatter: tiles("alphabetic"),
          ordinatesFormatter: tiles("numeric"),
          ...config,
        },
      },
      slots: {
        inventory: (scope) => {
          inventory = scope;
          return h("span", scope.displayCoordinates.label);
        },
      },
    });
    return { wrapper, inventory: () => inventory };
  }

  // Axis cells: the rect and text inside each <g> of the coordinate border.
  const axisCells = (wrapper) =>
    wrapper
      .findAll("svg > g")
      .filter((g) => g.find("text").exists() && g.findAll("rect").length === 1)
      .map((g) => {
        const rect = g.find("rect");
        const text = g.find("text");
        return {
          x: Number(rect.attributes("x")),
          y: Number(rect.attributes("y")),
          width: Number(rect.attributes("width")),
          height: Number(rect.attributes("height")),
          textX: Number(text.attributes("x")),
          textY: Number(text.attributes("y")),
          label: text.text(),
          fill: rect.attributes("fill"),
          color: text.attributes("fill"),
        };
      });

  test("draws one label per span, centered on it", async () => {
    const { wrapper } = mountPlan();
    await wrapper.vm.$nextTick();
    const cells = axisCells(wrapper);
    const top = cells.filter((cell) => cell.y === -1);
    expect(top.map((cell) => cell.label)).toEqual(["A", "B", "C", "D"]);
    expect(top[2]).toMatchObject({ x: 4, width: 2, height: 1, textX: 5 });
    const left = cells.filter((cell) => cell.x === -1);
    expect(left.map((cell) => cell.label)).toEqual(["1", "2", "3"]);
    expect(left[1]).toMatchObject({ y: 2, width: 1, height: 2 });
    expect(left[1].textY).toBeCloseTo(3.2);
    expect(cells.filter((cell) => cell.y === 6)).toHaveLength(4);
    expect(cells.filter((cell) => cell.x === 8)).toHaveLength(3);
    wrapper.unmount();
  });

  test("highlights the whole spans of the hovered unit", async () => {
    const { wrapper } = mountPlan();
    await wrapper.vm.$nextTick();
    const config = resolveConfig({});
    await wrapper
      .find('rect[x="5"][y="3"][width="1"][height="1"]')
      .trigger("mouseover");

    const highlighted = wrapper
      .findAll("rect[width='1'][height='1']")
      .filter(
        (rect) =>
          rect.attributes("fill") === config.crosshairBackground &&
          Number(rect.attributes("x")) >= 0 &&
          Number(rect.attributes("y")) >= 0,
      )
      .map((rect) => `${rect.attributes("x")},${rect.attributes("y")}`);
    // Columns 4-5 (6 rows each) and rows 2-3 (8 columns each), overlap once.
    expect(highlighted).toHaveLength(6 * 2 + 8 * 2 - 4);
    expect(highlighted).toContain("4,0");
    expect(highlighted).toContain("0,2");
    expect(highlighted).not.toContain("3,0");
    expect(highlighted).not.toContain("0,4");

    const lit = axisCells(wrapper)
      .filter((cell) => cell.fill === config.crosshairBackground)
      .map((cell) => `${cell.label}@${cell.x},${cell.y}`);
    expect(lit.sort()).toEqual(["2@-1,2", "2@8,2", "C@4,-1", "C@4,6"]);
    expect(wrapper.findAll("text").some((t) => t.text() === "C-2")).toBe(true);
    wrapper.unmount();
  });

  test("feeds displayCoordinates and the selected item's label", async () => {
    const { wrapper, inventory } = mountPlan();
    await wrapper.vm.$nextTick();
    expect(inventory().displayCoordinates).toEqual({
      x: "C",
      y: "2",
      label: "C-2",
    });
    await wrapper
      .find('rect[x="4"][y="2"][width="2"][height="2"]')
      .trigger("mouseenter");
    expect(wrapper.find(".grid-plan-item-info").text()).toContain("C-2");
    expect(wrapper.find(".grid-plan-item-info").text()).not.toContain("C-2,");
    expect(wrapper.vm.getItems()[0]).toMatchObject({ x: 4, y: 2, w: 2, h: 2 });
    wrapper.unmount();
  });

  test("combines with reversed numbering", async () => {
    const { wrapper } = mountPlan({ reverseOrdinates: true });
    await wrapper.vm.$nextTick();
    const left = axisCells(wrapper).filter((cell) => cell.x === -1);
    expect(left.map((cell) => cell.label)).toEqual(["3", "2", "1"]);
    wrapper.unmount();
  });
});

describe("coordinate label format", () => {
  const product = {
    abscissaFormatter: tiles("alphabetic"),
    ordinatesFormatter: tiles("numeric"),
    coordinatesFormatter: (x, y) => `${x}${y}`,
    coordinatesRangeSeparator: " – ",
  };

  test("formats cells and ranges in displayCoordinates", () => {
    const { displayCoordinates, cellCoordinates } = coordinates(product);
    expect(displayCoordinates({ x: 4, y: 2, w: 4, h: 4 })).toEqual({
      x: "C",
      y: "2",
      label: "C2 – D3",
    });
    expect(displayCoordinates({ x: 4, y: 2, w: 2, h: 2 }).label).toBe("C2");
    expect(cellCoordinates(0, 0)).toBe("A1");
  });

  test("keeps the default format without the options", () => {
    const { itemCoordinates } = coordinates({ coordinatesFormatter: null });
    expect(itemCoordinates({ x: 0, y: 0, w: 2, h: 2 })).toBe("A-1, B-2");
    expect(
      coordinates({ coordinatesRangeSeparator: " to " }).itemCoordinates({
        x: 0,
        y: 0,
        w: 2,
        h: 1,
      }),
    ).toBe("A-1 to B-1");
  });

  test("is used by the inventory slot, item labels and the crosshair", async () => {
    let inventory;
    const wrapper = mount(GridPlan, {
      props: {
        availableTypes: [{ typeId: 1, description: "Rack" }],
        placedItems: [{ id: "a", typeId: 1, x: 4, y: 2, w: 4, h: 4 }],
        config: { showGrid3d: false, showTooltip: false, ...product },
      },
      slots: {
        inventory: (scope) => {
          inventory = scope;
          return h("span", scope.displayCoordinates.label);
        },
      },
    });
    await wrapper.vm.$nextTick();
    expect(inventory.displayCoordinates.label).toBe("C2 – D3");
    await wrapper
      .find('rect[x="4"][y="2"][width="4"][height="4"]')
      .trigger("mouseenter");
    expect(wrapper.find(".grid-plan-item-info").text()).toContain("C2 – D3");
    await wrapper
      .find('rect[x="0"][y="0"][width="1"][height="1"]')
      .trigger("mouseover");
    expect(wrapper.findAll("text").some((t) => t.text() === "A1")).toBe(true);
    wrapper.unmount();
  });
});
