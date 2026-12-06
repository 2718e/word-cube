export interface PuzzleTheme {
  title: string;
  words: string[];
  titleStyle: { pattern: "solid" | "stripes"; colors: string[] };
  celebrationShape: "star" | "skull" | "cat" | "paw";
}
export interface PuzzleMetadata {
  name?: string;
  releaseDate?: string;
  collection?: "regular";
  theme?: PuzzleTheme;
}
export function parsePuzzleMetadata(
  raw: Record<string, unknown>,
  answers: Set<string>,
): PuzzleMetadata {
  const { name, releaseDate, theme } = raw;
  if (name !== undefined && (typeof name !== "string" || !name.trim()))
    throw new Error("name must be nonempty");
  if (
    releaseDate !== undefined &&
    (typeof releaseDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ||
      !Number.isFinite(Date.parse(releaseDate)) ||
      new Date(releaseDate).toISOString().slice(0, 10) !== releaseDate)
  )
    throw new Error("releaseDate must be YYYY-MM-DD");
  if (raw.collection !== undefined && raw.collection !== "regular")
    throw new Error("collection must be regular");
  if (theme !== undefined) {
    if (!theme || typeof theme !== "object") throw new Error("invalid theme");
    const t = theme as Record<string, unknown>;
    if (
      typeof t.title !== "string" ||
      !t.title.trim() ||
      !Array.isArray(t.words) ||
      !t.words.length ||
      !t.words.every(
        (w: unknown) =>
          typeof w === "string" && /^[A-Z]{5}$/.test(w) && answers.has(w),
      ) ||
      new Set(t.words).size !== t.words.length
    )
      throw new Error("theme words must be unique uppercase puzzle answers");
    const style = t.titleStyle as Record<string, unknown> | undefined;
    if (
      !style ||
      !["solid", "stripes"].includes(String(style.pattern)) ||
      !Array.isArray(style.colors) ||
      style.colors.length !== (style.pattern === "solid" ? 1 : 2) ||
      !style.colors.every(
        (c: unknown) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c),
      ) ||
      !["star", "skull", "cat", "paw"].includes(String(t.celebrationShape))
    )
      throw new Error("invalid theme presentation");
  }
  return {
    name: name as string | undefined,
    releaseDate: releaseDate as string | undefined,
    collection: "regular",
    theme: theme as PuzzleTheme | undefined,
  };
}
