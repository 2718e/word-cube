// @vitest-environment happy-dom
import { expect, it } from "vitest";
import { showExpandedTile } from "./expanded-tile";

it("only shows dot axes lying in the inspected face, including crossing-word clues", () => {
  for (const face of ["Front", "Top", "Left"] as const) {
    const tile = showExpandedTile(
      document.createElement("div"),
      face,
      undefined,
      ["A"],
      new Map([["A", new Set([0, 1, 2])]]),
    );
    expect(tile.querySelectorAll(".letter-direction.horizontal")).toHaveLength(
      1,
    );
    expect(tile.querySelectorAll(".letter-direction.vertical")).toHaveLength(1);
  }
});
