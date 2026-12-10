import * as ort from "onnxruntime-web/wasm";
import type { ModelMetadata } from "../types/soil";
import { loadModelMetadataOnly } from "./modelMeta";

let cachedSession: ort.InferenceSession | null = null;

ort.env.wasm.wasmPaths =
  typeof document !== "undefined" ? new URL("ort/", document.baseURI).href : "./ort/";
ort.env.wasm.numThreads = 1;

export async function loadModelAssets(): Promise<{
  session: ort.InferenceSession;
  metadata: ModelMetadata;
}> {
  const metadata = await loadModelMetadataOnly();

  if (!cachedSession) {
    cachedSession = await ort.InferenceSession.create("./models/crop_model.onnx", {
      executionProviders: ["wasm"],
    });
  }

  return { session: cachedSession, metadata };
}

export async function predictCropProbabilities(
  features: Float32Array
): Promise<{ probabilities: Record<string, number>; metadata: ModelMetadata }> {
  const { session, metadata } = await loadModelAssets();
  const inputName = session.inputNames[0];
  const tensor = new ort.Tensor("float32", features, [1, features.length]);
  const outputs = await session.run({ [inputName]: tensor });

  const probOutputName = session.outputNames[1] ?? session.outputNames[0];
  const probData = outputs[probOutputName].data as Float32Array;

  const probabilities: Record<string, number> = {};
  metadata.classes.forEach((cropName, idx) => {
    probabilities[cropName] = Number(probData[idx] ?? 0);
  });

  return { probabilities, metadata };
}
