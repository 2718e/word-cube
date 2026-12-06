import { expect, it } from "vitest";
import { puzzle } from "../puzzle";
import { completionShape, particleTexture } from "./word-particles";
import type { Slot } from "../guesses";

it("selects explicit theme membership using slot order, independently of the submitted word", () => {
  const custom = structuredClone(puzzle);
  custom.theme = undefined;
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
it("creates distinct transparent spark, star, skull, cat and paw silhouettes", () => {
  const textures = ["spark", "star", "skull", "cat", "paw"].map((s) =>
    particleTexture(s as Parameters<typeof particleTexture>[0]),
  );
  expect(textures[0].image.data).not.toEqual(textures[1].image.data);
  expect(textures[1].image.data).not.toEqual(textures[2].image.data);
  expect(
    new Set(textures.map((t) => Array.from(t.image.data!).join(","))).size,
  ).toBe(5);
  for (const texture of textures) {
    expect(texture.image.data![3]).toBe(0);
    texture.dispose();
  }
});

it("places the paw toes above its pad in texture UV space", () => {
  const texture = particleTexture("paw");
  const alphaAt = (x: number, y: number) =>
    texture.image.data![(y * 64 + x) * 4 + 3];
  expect(alphaAt(24, 48)).toBe(255);
  expect(alphaAt(24, 8)).toBe(0);
  texture.dispose();
});
