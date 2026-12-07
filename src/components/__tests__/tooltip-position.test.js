import { describe, expect, test } from "vitest";
import { positionTooltip } from "../../lib/tooltip-position";
import { positionDeleteButton } from "../../lib/delete-button-position";

const bounds = { width: 400, height: 300 };
const size = { width: 100, height: 50 };
describe("tooltip placement", () => {
  test.each([
    ["top", { left: 150, right: 250, top: 100, bottom: 140 }, "top"],
    ["top", { left: 150, right: 250, top: 10, bottom: 50 }, "bottom"],
    ["bottom", { left: 150, right: 250, top: 240, bottom: 280 }, "top"],
    ["right", { left: 350, right: 390, top: 100, bottom: 140 }, "left"],
    ["left", { left: 10, right: 50, top: 100, bottom: 140 }, "right"],
  ])("flips %s to %s when needed", (preferred, anchor, side) => {
    const result = positionTooltip(anchor, bounds, size, preferred);
    expect(result.side).toBe(side);
    if (side === "top" || side === "bottom")
      expect(result.left + size.width / 2).toBe(
        (anchor.left + anchor.right) / 2,
      );
    else
      expect(result.top + size.height / 2).toBe(
        (anchor.top + anchor.bottom) / 2,
      );
  });
  test.each([
    { left: 10, right: 30, top: 10, bottom: 30 },
    { left: 370, right: 390, top: 10, bottom: 30 },
    { left: 10, right: 30, top: 270, bottom: 290 },
    { left: 370, right: 390, top: 270, bottom: 290 },
  ])(
    "constrains oversized content within the boundary while retaining centering at %j",
    (anchor) => {
      const oversized = { width: 600, height: 500 };
      const result = positionTooltip(anchor, bounds, oversized);
      const width = Math.min(oversized.width, result.maxWidth);
      const height = Math.min(oversized.height, result.maxHeight);
      expect(result.left).toBeGreaterThanOrEqual(8);
      expect(result.top).toBeGreaterThanOrEqual(8);
      expect(result.left + width).toBeLessThanOrEqual(392);
      expect(result.top + height).toBeLessThanOrEqual(292);
      if (["left", "right"].includes(result.side))
        expect(result.top + height / 2).toBe((anchor.top + anchor.bottom) / 2);
      else
        expect(result.left + width / 2).toBe((anchor.left + anchor.right) / 2);
    },
  );
});

describe("tooltip placement around obstacles", () => {
  const intersects = (a, b) =>
    a.left < b.right &&
    b.left < a.right &&
    a.top < b.bottom &&
    b.top < a.bottom;
  const boxOf = (result, size) => ({
    left: result.left,
    top: result.top,
    right: result.left + Math.min(size.width, result.maxWidth),
    bottom: result.top + Math.min(size.height, result.maxHeight),
  });

  test("pushes a right tooltip past a delete button on the right, staying centered", () => {
    const anchor = { left: 150, right: 190, top: 100, bottom: 140 };
    const button = { left: 196, right: 218, top: 100, bottom: 122 };
    const result = positionTooltip(anchor, bounds, size, "right", 10, 8, [
      button,
    ]);
    expect(result.side).toBe("right");
    expect(result.left).toBe(button.right + 10);
    expect(result.top + size.height / 2).toBe(120);
  });

  test("pushes a top tooltip above a button sitting above the item", () => {
    const anchor = { left: 150, right: 250, top: 120, bottom: 160 };
    const button = { left: 228, right: 250, top: 92, bottom: 114 };
    const result = positionTooltip(anchor, bounds, size, "top", 10, 8, [
      button,
    ]);
    expect(result.side).toBe("top");
    expect(result.top + size.height).toBe(button.top - 10);
    expect(result.left + size.width / 2).toBe(200);
  });

  test("does not move a top tooltip for a delete button on the right", async () => {
    // A tooltip wider than its item, and the button flush with the item's top
    // edge, inflated by 4px for its focus ring: it reaches into the gap only.
    const anchor = { left: 150, right: 250, top: 100, bottom: 140 };
    const wide = { width: 160, height: 50 };
    const button = { left: 251, right: 281, top: 96, bottom: 126 };
    expect(
      positionTooltip(anchor, bounds, wide, "top", 10, 8, [button]),
    ).toEqual(positionTooltip(anchor, bounds, wide, "top"));
  });

  test.each(["top", "bottom", "left", "right"])(
    "keeps the gap from an obstacle it moves past (%s)",
    (preferred) => {
      const anchor = { left: 180, right: 220, top: 130, bottom: 170 };
      const obstacles = {
        top: { left: 195, right: 205, top: 110, bottom: 125 },
        bottom: { left: 195, right: 205, top: 175, bottom: 190 },
        left: { left: 160, right: 175, top: 145, bottom: 155 },
        right: { left: 225, right: 240, top: 145, bottom: 155 },
      };
      const o = obstacles[preferred];
      const result = positionTooltip(anchor, bounds, size, preferred, 10, 8, [
        o,
      ]);
      expect(result.side).toBe(preferred);
      if (preferred === "top")
        expect(result.top + size.height).toBe(o.top - 10);
      if (preferred === "bottom") expect(result.top).toBe(o.bottom + 10);
      if (preferred === "left")
        expect(result.left + size.width).toBe(o.left - 10);
      if (preferred === "right") expect(result.left).toBe(o.right + 10);
    },
  );

  test("ignores obstacles that are not in the way", () => {
    const anchor = { left: 150, right: 250, top: 100, bottom: 140 };
    const button = { left: 256, right: 278, top: 100, bottom: 122 };
    expect(
      positionTooltip(anchor, bounds, size, "top", 10, 8, [button]),
    ).toEqual(positionTooltip(anchor, bounds, size, "top"));
  });

  test("never covers the delete button, wherever the item and tooltip are", () => {
    const cell = 20;
    const grid = { width: 20 * cell, height: 15 * cell };
    const sizes = [
      size,
      { width: 260, height: 120 },
      { width: 600, height: 500 },
    ];
    for (let x = 0; x < 20; x += 3)
      for (let y = 0; y < 15; y += 2)
        for (const w of [1, 2, 5])
          for (const preferred of ["top", "bottom", "left", "right"])
            for (const tooltip of sizes) {
              const anchor = {
                left: x * cell,
                top: y * cell,
                right: Math.min(20, x + w) * cell,
                bottom: (y + 1) * cell,
              };
              const button = positionDeleteButton(anchor, grid, 13, 5);
              const obstacle = {
                left: button.x - 4,
                top: button.y - 4,
                right: button.x + 17,
                bottom: button.y + 17,
              };
              const result = positionTooltip(
                anchor,
                grid,
                tooltip,
                preferred,
                10,
                8,
                [obstacle],
              );
              const box = boxOf(result, tooltip);
              if (box.right <= box.left || box.bottom <= box.top) continue;
              expect(intersects(box, obstacle)).toBe(false);
              expect(intersects(box, anchor)).toBe(false);
            }
  });
});

describe("tooltip arrow", () => {
  // An obstacle in the gap, where the arrow is drawn, only moves the tooltip
  // when an arrow is drawn there.
  test("counts the arrow as part of the tooltip around obstacles", () => {
    const anchor = { left: 100, right: 140, top: 200, bottom: 220 };
    const boundary = { width: 600, height: 400 };
    const size = { width: 80, height: 40 };
    const obstacle = { left: 110, right: 130, top: 186, bottom: 196 };
    expect(
      positionTooltip(anchor, boundary, size, "top", 18, 8, [obstacle]).top,
    ).toBe(200 - 18 - 40);
    expect(
      positionTooltip(anchor, boundary, size, "top", 18, 8, [obstacle], 8).top,
    ).toBe(186 - 18 - 40);
  });
});
