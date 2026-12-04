import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mount } from "@vue/test-utils";
import Grid from "../Grid.vue";
import defaults from "../../default_config";

// jsdom has no SVG layout: emulate a browser where text measures 0.6em per
// character once rendered, and 0 while inside a display: none subtree.
let rendered = true;
function measure() {
  if (!rendered) return 0;
  return this.textContent.length * Number(this.getAttribute("font-size")) * 0.6;
}

const observers = [];
class FakeResizeObserver {
  constructor(callback) {
    this.callback = callback;
    this.disconnected = false;
    observers.push(this);
  }
  observe() {}
  disconnect() {
    this.disconnected = true;
  }
}

function fireResize() {
  observers.filter((o) => !o.disconnected).forEach((o) => o.callback([]));
}

const longItem = {
  id: 1,
  x: 0,
  y: 2,
  w: 2,
  h: 2,
  description: "A placed item with a fairly long description",
};
const shortItem = { id: 2, x: 8, y: 8, w: 2, h: 2, description: "Rack" };

function mountGrid({ items = [longItem], config = {}, activeEntity } = {}) {
  return mount(Grid, {
    props: {
      items,
      activeEntity: activeEntity ?? items[0],
      config: { ...defaults, showTooltip: false, ...config },
    },
  });
}

const viewBox = (wrapper) => wrapper.find("svg").attributes("viewBox");
const labelXs = (wrapper) =>
  wrapper
    .findAll(".grid-plan-item-info text")
    .map((text) => Number(text.attributes("x")));

describe("label measurement and viewBox stability", () => {
  beforeEach(() => {
    rendered = true;
    observers.length = 0;
    window.SVGElement.prototype.getComputedTextLength = measure;
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  });

  afterEach(() => {
    delete window.SVGElement.prototype.getComputedTextLength;
    vi.unstubAllGlobals();
  });

  test("a grid mounted hidden matches one mounted visible once shown", async () => {
    const visible = mountGrid();
    await visible.vm.$nextTick();

    rendered = false;
    const hidden = mountGrid();
    await hidden.vm.$nextTick();
    // While hidden the estimate is used, which is wider than the real width.
    expect(labelXs(hidden)).not.toEqual(labelXs(visible));

    rendered = true;
    fireResize();
    await hidden.vm.$nextTick();
    expect(viewBox(hidden)).toBe(viewBox(visible));
    expect(labelXs(hidden)).toEqual(labelXs(visible));

    await hidden.setProps({
      config: { ...defaults, showTooltip: false, showCrosshair: true },
    });
    expect(viewBox(hidden)).toBe(viewBox(visible));

    visible.unmount();
    hidden.unmount();
  });

  test("adding and removing an item with a long label keeps the viewBox", async () => {
    const wrapper = mountGrid({ items: [shortItem], activeEntity: {} });
    await wrapper.vm.$nextTick();
    const initial = viewBox(wrapper);

    await wrapper.setProps({ items: [shortItem, longItem] });
    expect(viewBox(wrapper)).toBe(initial);

    await wrapper.setProps({ items: [shortItem] });
    expect(viewBox(wrapper)).toBe(initial);
    wrapper.unmount();
  });

  test("adding the first item to an empty map keeps the viewBox", async () => {
    const wrapper = mountGrid({ items: [], activeEntity: {} });
    await wrapper.vm.$nextTick();
    const initial = viewBox(wrapper);

    await wrapper.setProps({ items: [longItem], activeEntity: longItem });
    expect(viewBox(wrapper)).toBe(initial);
    expect(labelXs(wrapper)).toHaveLength(2);

    await wrapper.setProps({ items: [], activeEntity: {} });
    expect(viewBox(wrapper)).toBe(initial);
    wrapper.unmount();
  });

  test("keeps the label of an item at the edge inside the viewBox", async () => {
    const wrapper = mountGrid();
    await wrapper.vm.$nextTick();
    const [left, , width] = viewBox(wrapper).split(" ").map(Number);
    const half =
      (longItem.description.length * defaults.itemNameFontSizeRatio * 0.6) / 2;
    const [x] = labelXs(wrapper);
    expect(x).toBeGreaterThan(longItem.x + longItem.w / 2);
    expect(x - half).toBeGreaterThanOrEqual(left);
    expect(x + half).toBeLessThanOrEqual(left + width);
    wrapper.unmount();
  });

  test("disconnects the resize observer on unmount", async () => {
    const wrapper = mountGrid();
    await wrapper.vm.$nextTick();
    expect(observers).toHaveLength(1);
    wrapper.unmount();
    expect(observers[0].disconnected).toBe(true);
  });
});
