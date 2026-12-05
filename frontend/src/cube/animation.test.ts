import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";
import { createAnimation } from "./animation";
import { faceOrientation } from "../rotation";

function setup(reduced = false) {
  const frames = new Map<number, FrameRequestCallback>();
  let nextId = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("document", new EventTarget());
  const reduceMotion = Object.assign(new EventTarget(), {
    matches: reduced,
  }) as MediaQueryList;
  const draw = vi.fn();
  const cube = new THREE.Group();
  const blockLines = new Map<string, THREE.LineSegments>();
  const glyphs = new Map<string, THREE.Mesh[]>();
  const animation = createAnimation({
    cube,
    camera: new THREE.PerspectiveCamera(34, 1, 0.1, 100),
    blockLines,
    glyphs,
    reduceMotion,
    update: vi.fn(),
    draw,
    needsFrame: () => false,
  });
  function frame(now: number) {
    const entry = frames.entries().next().value!;
    frames.delete(entry[0]);
    entry[1](now);
  }
  return { animation, frames, frame, draw, reduceMotion, blockLines, glyphs };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("coalesces render requests and stops requesting frames when idle", () => {
  const { animation, frames, frame, draw } = setup();
  animation.schedule();
  animation.schedule();
  expect(frames.size).toBe(1);
  frame(100);
  expect(draw).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
  animation.dispose();
});

it("runs transitions to completion and cancels work when disposed", () => {
  vi.spyOn(performance, "now").mockReturnValue(0);
  const { animation, frames, frame } = setup();
  const update = vi.fn(),
    finish = vi.fn();
  animation.transition(update, finish, 100);
  expect(update).toHaveBeenLastCalledWith(0);
  frame(50);
  expect(update).toHaveBeenLastCalledWith(0.5);
  expect(frames.size).toBe(1);
  frame(100);
  expect(update).toHaveBeenLastCalledWith(1);
  expect(finish).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
  animation.schedule();
  animation.dispose();
  animation.schedule();
  expect(frames.size).toBe(0);
});

it("finishes transitions immediately for reduced motion without scheduling animation", () => {
  const { animation, frames } = setup(true);
  const update = vi.fn(),
    finish = vi.fn();
  animation.transition(update, finish);
  expect(update).toHaveBeenCalledExactlyOnceWith(1);
  expect(finish).toHaveBeenCalledOnce();
  expect(frames.size).toBe(0);
  animation.dispose();
});

it("runs puzzle celebrations independently of the duration slider and cleans up", () => {
  vi.spyOn(performance, "now").mockReturnValue(0);
  const { animation, frames, frame } = setup();
  animation.setDuration(0.2);
  animation.celebratePuzzle();
  frame(500);
  expect(frames.size).toBe(1);
  frame(5000);
  expect(frames.size).toBe(1);
  frame(7000);
  expect(frames.size).toBe(0);
  animation.celebratePuzzle();
  animation.dispose();
  expect(frames.size).toBe(0);
});

it("skips puzzle motion for reduced motion and cancels it when the preference changes", () => {
  const reduced = setup(true);
  reduced.animation.celebratePuzzle();
  expect(reduced.frames.size).toBe(0);
  reduced.animation.dispose();
  const active = setup();
  active.animation.celebratePuzzle();
  Object.assign(active.reduceMotion, { matches: true });
  active.reduceMotion.dispatchEvent(new Event("change"));
  active.frame(100);
  expect(active.frames.size).toBe(0);
  active.animation.dispose();
});

it("bounces letters along each face's up direction and restores their whole position", () => {
  vi.spyOn(performance, "now").mockReturnValue(0);
  const { animation, frame, glyphs, blockLines } = setup();
  const front = new THREE.Mesh(),
    top = new THREE.Mesh();
  front.quaternion.copy(faceOrientation("Front"));
  top.quaternion.copy(faceOrientation("Top"));
  front.position.set(0, 2, 0.471);
  top.position.set(0, 2.471, 0);
  for (const glyph of [front, top])
    glyph.userData.basePosition = glyph.position.clone();
  glyphs.set("0,0,0", [front, top]);
  const cells: [number, number, number][] = Array.from(
    { length: 5 },
    (_, i) => [i, 0, 0],
  );
  cells.forEach((cell) =>
    blockLines.set(cell.join(","), new THREE.LineSegments()),
  );
  animation.celebrate([{ id: "word", cells }]);
  frame(200);
  expect(front.position.y).toBeCloseTo(2.12);
  expect(front.position.z).toBeCloseTo(0.471);
  expect(top.position.y).toBeCloseTo(2.471);
  expect(top.position.z).toBeCloseTo(-0.12);
  frame(1000);
  expect(front.position.equals(front.userData.basePosition)).toBe(true);
  expect(top.position.equals(top.userData.basePosition)).toBe(true);
  animation.dispose();
});
