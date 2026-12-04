import { describe, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import GridPlan from "../GridPlan.vue";
import { useGridCoordinates } from "../../composables/useGridCoordinates";
import { resolveConfig } from "../../config";

const labels = (config) =>
  useGridCoordinates(() => resolveConfig(config)).gridCoordinates.value;

describe("reversed axis labels", () => {
  test("leaves labels unchanged by default", () => {
    const expected = labels({ gridWidth: 3, gridHeight: 3 });
    expect(expected).toEqual({ abs: ["A", "B", "C"], ord: [1, 2, 3] });
    expect(
      labels({
        gridWidth: 3,
        gridHeight: 3,
        reverseAbscissa: false,
        reverseOrdinates: false,
      }),
    ).toEqual(expected);
  });

  test("numbers 42 rows from the bottom", () => {
    const { ord } = labels({ gridHeight: 42, reverseOrdinates: true });
    expect(ord[41]).toBe(1);
    expect(ord[0]).toBe(42);
  });

  test.each([
    ["alphabetic", ["C", "B", "A"]],
    ["numeric", [3, 2, 1]],
  ])("numbers %s columns from the right", (abscissaType, expected) => {
    expect(
      labels({ gridWidth: 3, abscissaType, reverseAbscissa: true }).abs,
    ).toEqual(expected);
  });

  test("combines both options", () => {
    expect(
      labels({
        gridWidth: 2,
        gridHeight: 2,
        ordinatesType: "alphabetic",
        reverseAbscissa: true,
        reverseOrdinates: true,
      }),
    ).toEqual({ abs: ["B", "A"], ord: ["B", "A"] });
  });
});

describe("reversed labels in GridPlan", () => {
  const rack = { id: "a", typeId: 1, x: 0, y: 0, w: 1, h: 2 };

  function mountPlan(config) {
    let inventory;
    const wrapper = mount(GridPlan, {
      props: {
        availableTypes: [{ typeId: 1, description: "Server" }],
        placedItems: [rack],
        config: {
          showGrid3d: false,
          showTooltip: false,
          gridWidth: 12,
          gridHeight: 42,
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

  const text = (wrapper, x, y) =>
    wrapper.find(`text[x="${x}"][y="${y}"]`).text();

  test("labels rows from the bottom without moving items", async () => {
    const { wrapper, inventory } = mountPlan({ reverseOrdinates: true });
    await wrapper.vm.$nextTick();

    // Left axis: top row is 42, bottom row is 1. Top axis is unchanged.
    expect(text(wrapper, -0.1, 0.7)).toBe("42");
    expect(text(wrapper, -0.1, 41.7)).toBe("1");
    expect(text(wrapper, 0.5, -0.3)).toBe("A");

    expect(inventory().displayCoordinates).toEqual({
      x: "A",
      y: "42",
      label: "A-42, A-41",
    });

    // Label under the hovered item.
    await wrapper
      .find('rect[x="0"][y="0"][width="1"][height="2"]')
      .trigger("mouseenter");
    expect(wrapper.find(".grid-plan-item-info").text()).toContain("A-42, A-41");

    // Crosshair label of the bottom-right cell.
    await wrapper
      .find('rect[x="11"][y="41"][width="1"][height="1"]')
      .trigger("mouseover");
    expect(wrapper.findAll("text").some((t) => t.text() === "L-1")).toBe(true);

    expect(wrapper.vm.getItems()[0]).toMatchObject({ x: 0, y: 0, h: 2 });
    expect(wrapper.emitted("change")).toBeUndefined();
    wrapper.unmount();
  });

  test("labels columns from the right without moving items", async () => {
    const { wrapper, inventory } = mountPlan({ reverseAbscissa: true });
    await wrapper.vm.$nextTick();

    expect(text(wrapper, 0.5, -0.3)).toBe("L");
    expect(text(wrapper, 11.5, -0.3)).toBe("A");
    expect(text(wrapper, -0.1, 0.7)).toBe("1");
    expect(inventory().displayCoordinates).toEqual({
      x: "L",
      y: "1",
      label: "L-1, L-2",
    });
    expect(wrapper.vm.getItems()[0]).toMatchObject({ x: 0, y: 0 });
    wrapper.unmount();
  });

  test("toggling the options updates labels and never moves items", async () => {
    const { wrapper, inventory } = mountPlan({});
    await wrapper.vm.$nextTick();
    expect(inventory().displayCoordinates.label).toBe("A-1, A-2");

    await wrapper.setProps({
      config: {
        showGrid3d: false,
        showTooltip: false,
        gridWidth: 12,
        gridHeight: 42,
        abscissaType: "numeric",
        reverseAbscissa: true,
        reverseOrdinates: true,
      },
    });
    expect(inventory().displayCoordinates).toEqual({
      x: "12",
      y: "42",
      label: "12-42, 12-41",
    });
    expect(wrapper.vm.getItems()[0]).toMatchObject({ x: 0, y: 0, w: 1, h: 2 });
    expect(wrapper.emitted("change")).toBeUndefined();
    expect(rack).toEqual({ id: "a", typeId: 1, x: 0, y: 0, w: 1, h: 2 });
    wrapper.unmount();
  });
});
