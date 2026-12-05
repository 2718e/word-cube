import { feedbackPosition } from "./view";

// Shared by the cube's canvas textures and the help's SVG illustrations.
export const letterStyles = {
  green: { ink: "#c5ffda", glow: "#57ff8b", blur: 24 },
  yellow: { ink: "#fff0b0", glow: "#ffda57", blur: 12 },
  blue: { ink: "#55c8ff", glow: "#008cff", blur: 14 },
} as const;
export const clueDots = { horizontal: 0.38, vertical: 0.5, radius: 0.065 };
export function letterLayout(green: string | undefined, yellow: string[]) {
  const mixed = !!green && yellow.length > 0;
  return [
    ...(green
      ? [
          {
            letter: green,
            x: 128,
            y: 128,
            size: mixed ? 140 : 192,
            green: true,
          },
        ]
      : []),
    ...yellow.map((letter, i) => {
      const [x, y] = feedbackPosition(yellow.length, i, mixed);
      return {
        letter,
        x,
        y,
        size: mixed ? 72 : yellow.length > 1 ? 96 : 192,
        green: false,
      };
    }),
  ];
}
