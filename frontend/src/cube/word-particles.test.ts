import { expect, it } from "vitest";
import { puzzle } from "../puzzle";
import { completionShape, particleTexture } from "./word-particles";
import type { Slot } from "../guesses";

it("selects explicit theme membership using slot order, independently of the submitted word", () => {
  const custom = structuredClone(puzzle);
  const slot = custom.slots[0] as Slot;
  const answer = slot.cells
    .map(
      (p) => custom.cells.find((c) => c.position.join() === p.join())!.letter,
    )
    .join("");
  expect(completionShape(custom, slot)).toBe("spark");
  custom.theme = {
    title: "Theme",
    words: [answer],
    titleStyle: { pattern: "solid", colors: ["#ff8000"] },
    celebrationShape: "star",
  };
  expect(completionShape(custom, slot)).toBe("star");
  custom.theme.celebrationShape = "skull";
  expect(completionShape(custom, slot)).toBe("skull");
});
it("creates distinct transparent spark, star and skull silhouettes", () => {
  const textures = ["spark", "star", "skull"].map((s) =>
    particleTexture(s as "spark" | "star" | "skull"),
  );
  expect(textures[0].image.data).not.toEqual(textures[1].image.data);
  expect(textures[1].image.data).not.toEqual(textures[2].image.data);
  for (const texture of textures) {
    expect(texture.image.data![3]).toBe(0);
    texture.dispose();
  }
});
