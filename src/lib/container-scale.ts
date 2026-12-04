/**
 * Ratios of client pixels (getBoundingClientRect) to the element's own layout
 * pixels, per axis. They differ from 1 while an ancestor is scaled with a CSS
 * transform, which can scale each axis differently (`scale(0.9, 0.85)`), and
 * are 0 on an axis scaled to nothing.
 */
export function containerScale(
  element: HTMLElement,
  rect: { width: number; height: number } = element.getBoundingClientRect(),
) {
  // Layout sizes are rounded to whole pixels: a smaller gap is not a transform.
  const axis = (client: number, layout: number) =>
    !layout || Math.abs(client - layout) < 1 ? 1 : client / layout;
  return {
    x: axis(rect.width, element.offsetWidth),
    y: axis(rect.height, element.offsetHeight),
  };
}
