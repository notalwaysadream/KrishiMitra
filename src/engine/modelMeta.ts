import type { ModelMetadata } from "../types/soil";

let cachedMetadata: ModelMetadata | null = null;

export async function loadModelMetadataOnly(): Promise<ModelMetadata> {
  if (cachedMetadata) return cachedMetadata;
  const resp = await fetch("./models/model_metadata.json");
  if (!resp.ok) {
    throw new Error(`Failed to load model metadata (${resp.status})`);
  }
  cachedMetadata = (await resp.json()) as ModelMetadata;
  return cachedMetadata;
}
