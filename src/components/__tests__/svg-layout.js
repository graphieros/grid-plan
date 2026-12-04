// jsdom has no layout. Emulate one for the grid container and the root SVG:
// the SVG sits at (svgLeft, svgTop) inside an 800px container and renders
// `scale` pixels per viewBox unit. `ancestorScale` emulates a CSS transform on
// an ancestor (e.g. a dialog animating its scale): it scales client rects but
// not layout sizes. `ancestorScaleY` gives the vertical factor of a
// non-uniform scale (`scale(x, y)`); null means the same as `ancestorScale`. getScreenCTM() returns a wrong matrix on purpose, as
// Safari does under ancestor transforms, so nothing may rely on it.
export const LAYOUT = {
  scale: 30,
  svgLeft: 12,
  svgTop: 8,
  containerLeft: 40,
  containerTop: 20,
  containerWidth: 800,
  ancestorScale: 1,
  ancestorScaleY: null,
};

const scaleY = () => LAYOUT.ancestorScaleY ?? LAYOUT.ancestorScale;

const isRootSvg = (element) =>
  element instanceof window.SVGSVGElement && !element.ownerSVGElement;

function viewBoxOf(svg) {
  const [x, y, width, height] = svg
    .getAttribute("viewBox")
    .split(" ")
    .map(Number);
  return { x, y, width, height };
}

const rect = (left, top, width, height) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  x: left,
  y: top,
});

export function mockSvgLayout() {
  const element = window.Element.prototype;
  const html = window.HTMLElement.prototype;
  const svg = window.SVGSVGElement.prototype;
  const original = {
    rect: element.getBoundingClientRect,
    offsetWidth: Object.getOwnPropertyDescriptor(html, "offsetWidth"),
    offsetHeight: Object.getOwnPropertyDescriptor(html, "offsetHeight"),
    ctm: Object.getOwnPropertyDescriptor(svg, "getScreenCTM"),
  };
  element.getBoundingClientRect = function () {
    const k = LAYOUT.ancestorScale;
    if (this.classList?.contains("grid-plan-grid"))
      return rect(
        LAYOUT.containerLeft,
        LAYOUT.containerTop,
        LAYOUT.containerWidth * k,
        LAYOUT.containerWidth * scaleY(),
      );
    if (isRootSvg(this) && this.getAttribute("viewBox")) {
      const box = viewBoxOf(this);
      return rect(
        LAYOUT.containerLeft + LAYOUT.svgLeft * k,
        LAYOUT.containerTop + LAYOUT.svgTop * scaleY(),
        box.width * LAYOUT.scale * k,
        box.height * LAYOUT.scale * scaleY(),
      );
    }
    return original.rect.call(this);
  };
  Object.defineProperty(html, "offsetWidth", {
    configurable: true,
    get() {
      if (this.classList.contains("grid-plan-grid"))
        return LAYOUT.containerWidth;
      return original.offsetWidth?.get?.call(this) ?? 0;
    },
  });
  Object.defineProperty(html, "offsetHeight", {
    configurable: true,
    get() {
      if (this.classList.contains("grid-plan-grid"))
        return LAYOUT.containerWidth;
      return original.offsetHeight?.get?.call(this) ?? 0;
    },
  });
  svg.getScreenCTM = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
  return () => {
    element.getBoundingClientRect = original.rect;
    if (original.offsetWidth)
      Object.defineProperty(html, "offsetWidth", original.offsetWidth);
    if (original.offsetHeight)
      Object.defineProperty(html, "offsetHeight", original.offsetHeight);
    if (original.ctm) Object.defineProperty(svg, "getScreenCTM", original.ctm);
    else delete svg.getScreenCTM;
    LAYOUT.ancestorScale = 1;
    LAYOUT.ancestorScaleY = null;
  };
}

/** Position of a user-unit point inside the grid container, in its pixels. */
export function toPixels(wrapper, x, y) {
  const box = viewBoxOf(wrapper.find("svg").element);
  return [
    LAYOUT.svgLeft + (x - box.x) * LAYOUT.scale,
    LAYOUT.svgTop + (y - box.y) * LAYOUT.scale,
  ];
}
