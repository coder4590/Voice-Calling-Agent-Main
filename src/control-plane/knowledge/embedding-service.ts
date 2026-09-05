import { GoogleGenAI } from "@google/genai";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (client) return client;

  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is required for knowledge embeddings",
    );
  }

  client = new GoogleGenAI({
    apiKey,
  });

  return client;
}

export async function createEmbedding(
  text: string,
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
): Promise<number[]> {
  const normalized = text.trim();

  if (!normalized) {
    throw new Error("Cannot embed empty text");
  }

  const result = await getClient().models.embedContent({
    model: EMBEDDING_MODEL,
    contents: normalized,
    config: {
      taskType,
      outputDimensionality: EMBEDDING_DIMENSIONS,
    },
  });

  const values = result.embeddings?.[0]?.values;

  if (!values || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Invalid embedding returned by Gemini: expected ${EMBEDDING_DIMENSIONS} dimensions`,
    );
  }

  return values;
}

export function chunkText(
  text: string,
  options?: {
    maxCharacters?: number;
    overlapCharacters?: number;
  },
): string[] {
  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) {
    return [];
  }

  const maxCharacters =
    options?.maxCharacters ?? 1800;

  const overlapCharacters =
    options?.overlapCharacters ?? 250;

  if (maxCharacters <= overlapCharacters) {
    throw new Error(
      "maxCharacters must be greater than overlapCharacters",
    );
  }

  const chunks: string[] = [];

  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(
      start + maxCharacters,
      normalized.length,
    );

    if (end < normalized.length) {
      const paragraphBreak =
        normalized.lastIndexOf("\n\n", end);

      const sentenceBreak =
        normalized.lastIndexOf(". ", end);

      const whitespaceBreak =
        normalized.lastIndexOf(" ", end);

      const preferredBreak =
        paragraphBreak > start + maxCharacters * 0.55
          ? paragraphBreak
          : sentenceBreak > start + maxCharacters * 0.55
            ? sentenceBreak + 1
            : whitespaceBreak > start + maxCharacters * 0.55
              ? whitespaceBreak
              : end;

      end = preferredBreak;
    }

    const chunk = normalized
      .slice(start, end)
      .trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= normalized.length) {
      break;
    }

    start = Math.max(
      end - overlapCharacters,
      start + 1,
    );
  }

  return chunks;
}
