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
