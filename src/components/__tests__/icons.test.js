import { describe, expect, test } from "vitest";
import { getIcon, icons } from "../../index";
import { iconPaths } from "../../icons";

describe("icon exports", () => {
  test("icons holds every built-in drawing, read-only", () => {
    expect(Object.keys(icons)).toEqual(Object.keys(iconPaths));
    expect(icons.server.paths).toEqual(iconPaths.server);
    expect(Object.isFrozen(icons)).toBe(true);
    expect(Object.isFrozen(icons.server.paths)).toBe(true);
    expect(icons.server.paths).not.toBe(iconPaths.server);
  });

  test("includes the flame icon", () => {
    expect(icons.flame.paths).toEqual([
      "M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.621 -2.333 5.588c0 3.704 3.134 6.706 7 6.706s7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235",
    ]);
    expect(getIcon("flame")).toMatchObject({
      paths: icons.flame.paths,
      viewBox: "0 0 24 24",
    });
  });

  test("getIcon resolves names, paths and icon objects like the plan", () => {
    expect(getIcon("server")).toEqual({
      paths: iconPaths.server,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.44,
    });
    expect(getIcon("M0 0L10 10")).toMatchObject({ paths: ["M0 0L10 10"] });
    expect(
      getIcon({ paths: "M1 1h2", viewBox: "0 0 4 4", fill: "red" }),
    ).toMatchObject({ paths: ["M1 1h2"], viewBox: "0 0 4 4", fill: "red" });
    expect(getIcon("not-an-icon")).toBeNull();
    expect(getIcon(null)).toBeNull();
    // Each call returns a new object.
    getIcon("server").paths.push("M0 0");
    expect(getIcon("server").paths).toEqual(iconPaths.server);
  });
});
