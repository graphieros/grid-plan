import type { GridPlanTooltipPosition } from "../config";
export interface TooltipAnchor {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface TooltipSize {
  width: number;
  height: number;
}
export interface TooltipLayout {
  left: number;
  top: number;
  side: GridPlanTooltipPosition;
  maxWidth: number;
  maxHeight: number;
}
/** `rect` grown by `margin` on every side. */
export function inflateRect(
  rect: TooltipAnchor,
  margin: number,
): TooltipAnchor {
  return {
    left: rect.left - margin,
    right: rect.right + margin,
    top: rect.top - margin,
    bottom: rect.bottom + margin,
  };
}
const overlaps = (a: TooltipAnchor, b: TooltipAnchor) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Move the side of the anchor the tooltip sits on past every obstacle the
// tooltip would cover, keeping the same gap from the obstacle as from the
// anchor. Only the tooltip's own box counts: an obstacle that reaches into the
// gap but not the tooltip (a delete button flush with the item's edge) does
// not move it. An arrow of `arrow` pixels, drawn in the gap next to the
// tooltip, counts as part of it. The tooltip stays centered on the original
// anchor.
function clearAnchor(
  side: GridPlanTooltipPosition,
  anchor: TooltipAnchor,
  center: { x: number; y: number },
  size: TooltipSize,
  gap: number,
  obstacles: TooltipAnchor[],
  arrow: number,
) {
  const a = { ...anchor };
  const box = (): TooltipAnchor => {
    const x = {
      left: center.x - size.width / 2,
      right: center.x + size.width / 2,
    };
    const y = {
      top: center.y - size.height / 2,
      bottom: center.y + size.height / 2,
    };
    if (side === "top")
      return {
        ...x,
        top: a.top - gap - size.height,
        bottom: a.top - gap + arrow,
      };
    if (side === "bottom")
      return {
        ...x,
        top: a.bottom + gap - arrow,
        bottom: a.bottom + gap + size.height,
      };
    if (side === "left")
      return {
        ...y,
        left: a.left - gap - size.width,
        right: a.left - gap + arrow,
      };
    return {
      ...y,
      left: a.right + gap - arrow,
      right: a.right + gap + size.width,
    };
  };
  // Each pass clears at least one more obstacle, so this terminates.
  for (let pass = 0; pass < obstacles.length; pass += 1) {
    const hit = obstacles.find((o) => overlaps(box(), o));
    if (!hit) break;
    if (side === "top") a.top = Math.min(a.top, hit.top);
    else if (side === "bottom") a.bottom = Math.max(a.bottom, hit.bottom);
    else if (side === "left") a.left = Math.min(a.left, hit.left);
    else a.right = Math.max(a.right, hit.right);
  }
  return a;
}

// All coordinates are relative to the owning map. Prefer an unchanged,
// centered tooltip; if none fits, constrain its size on the roomiest side.
// The tooltip never covers the anchor, nor any of the `obstacles`
// (e.g. the delete button).
export function positionTooltip(
  anchor: TooltipAnchor,
  boundary: TooltipSize,
  size: TooltipSize,
  preferred: GridPlanTooltipPosition = "top",
  gap = 10,
  padding = 8,
  obstacles: TooltipAnchor[] = [],
  arrow = 0,
) {
  const cx = (anchor.left + anchor.right) / 2;
  const cy = (anchor.top + anchor.bottom) / 2;
  const horizontal = Math.max(
    0,
    2 * Math.min(cx - padding, boundary.width - padding - cx),
  );
  const vertical = Math.max(
    0,
    2 * Math.min(cy - padding, boundary.height - padding - cy),
  );
  const center = { x: cx, y: cy };
  const across = {
    width: Math.min(size.width, horizontal),
    height: Math.min(size.height, vertical),
  };
  const sides = ["top", "bottom", "left", "right"] as const;
  const anchors = Object.fromEntries(
    sides.map((side) => [
      side,
      clearAnchor(
        side,
        anchor,
        center,
        side === "top" || side === "bottom"
          ? { ...size, width: across.width }
          : { ...size, height: across.height },
        gap,
        obstacles,
        arrow,
      ),
    ]),
  ) as Record<GridPlanTooltipPosition, TooltipAnchor>;
  const rooms = {
    top: {
      width: horizontal,
      height: Math.max(0, anchors.top.top - gap - padding),
    },
    bottom: {
      width: horizontal,
      height: Math.max(
        0,
        boundary.height - padding - anchors.bottom.bottom - gap,
      ),
    },
    left: {
      width: Math.max(0, anchors.left.left - gap - padding),
      height: vertical,
    },
    right: {
      width: Math.max(0, boundary.width - padding - anchors.right.right - gap),
      height: vertical,
    },
  };
  const opposite: Record<GridPlanTooltipPosition, GridPlanTooltipPosition> = {
    top: "bottom",
    bottom: "top",
    left: "right",
    right: "left",
  };
  const first = opposite[preferred] ? preferred : "top";
  const order = [
    ...new Set<GridPlanTooltipPosition>([
      first,
      opposite[first],
      "top",
      "bottom",
      "right",
      "left",
    ]),
  ];
  let side = order.find(
    (side) =>
      size.width <= rooms[side].width && size.height <= rooms[side].height,
  );
  if (!side)
    side = order.reduce((best, side) => {
      const area = (room: TooltipSize) =>
        Math.min(size.width, room.width) * Math.min(size.height, room.height);
      return area(rooms[side]) > area(rooms[best]) ? side : best;
    }, first);
  const room = rooms[side];
  const width = Math.min(size.width, room.width);
  const height = Math.min(size.height, room.height);
  return {
    side,
    maxWidth: room.width,
    maxHeight: room.height,
    left:
      side === "left"
        ? anchors.left.left - gap - width
        : side === "right"
          ? anchors.right.right + gap
          : cx - width / 2,
    top:
      side === "top"
        ? anchors.top.top - gap - height
        : side === "bottom"
          ? anchors.bottom.bottom + gap
          : cy - height / 2,
  };
}
