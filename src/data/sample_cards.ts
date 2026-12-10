import type { ParsedShcResult } from "../types/soil";

export interface SampleCardPreset {
  id: string;
  title: string;
  regionLabel: string;
  summary: string;
  recommendedSeason: "kharif" | "rabi" | "zaid" | "perennial";
  recommendedIrrigation: "rainfed" | "limited" | "full";
  parsed: ParsedShcResult;
}

export const SAMPLE_SOIL_CARDS: SampleCardPreset[] = [
  {
    id: "punjab-alluvial",
    title: "Ludhiana, Punjab (Alluvial)",
    regionLabel: "Indo-Gangetic Plain • Kharif",
    summary: "Med N (340), Med P (18), Med K (210), pH 7.4, Low OC & Zn",
    recommendedSeason: "kharif",
    recommendedIrrigation: "full",
    parsed: {
      sourceName: "Sample SHC — Ludhiana, Punjab",
      sourceType: "sample",
      detectedState: "Punjab",
      detectedDistrict: "Ludhiana",
      detectedDate: "2026-05-18",
      sampleId: "SHC/PB/LDH/2026/0419",
      matchedFields: ["ph", "ec", "oc", "n", "p", "k", "s", "zn", "fe", "cu", "mn", "b"],
      warnings: [],
      values: {
        ph: 7.4,
        ec: 0.34,
        oc: 0.42,
        n: 340,
        p: 18.4,
        k: 210,
        s: 12.5,
        zn: 0.48,
        fe: 5.8,
        cu: 0.41,
        mn: 3.1,
        b: 0.56,
      },
    },
  },
  {
    id: "vidarbha-black",
    title: "Nagpur, Maharashtra (Black Soil)",
    regionLabel: "Vidarbha Deccan • Rainfed Kharif",
    summary: "Low N (215), Low P (8.5), High K (325), pH 7.8, Low S & Zn",
    recommendedSeason: "kharif",
    recommendedIrrigation: "rainfed",
    parsed: {
      sourceName: "Sample SHC — Nagpur, Maharashtra",
      sourceType: "sample",
      detectedState: "Maharashtra",
      detectedDistrict: "Nagpur",
      detectedDate: "2026-06-02",
      sampleId: "SHC/MH/NGP/2026/1182",
      matchedFields: ["ph", "ec", "oc", "n", "p", "k", "s", "zn", "fe", "cu", "mn", "b"],
      warnings: [],
      values: {
        ph: 7.8,
        ec: 0.28,
        oc: 0.46,
        n: 215,
        p: 8.5,
        k: 325,
        s: 8.2,
        zn: 0.51,
        fe: 4.1,
        cu: 0.36,
        mn: 2.8,
        b: 0.44,
      },
    },
  },
  {
    id: "hassan-red",
    title: "Hassan, Karnataka (Red Loam)",
    regionLabel: "Southern Plateau • Rabi / Zaid",
    summary: "Med N (295), Med P (15), Med K (175), Acidic pH 5.8, Good OC",
    recommendedSeason: "rabi",
    recommendedIrrigation: "limited",
    parsed: {
      sourceName: "Sample SHC — Hassan, Karnataka",
      sourceType: "sample",
      detectedState: "Karnataka",
      detectedDistrict: "Hassan",
      detectedDate: "2026-09-24",
      sampleId: "SHC/KA/HSN/2026/0873",
      matchedFields: ["ph", "ec", "oc", "n", "p", "k", "s", "zn", "fe", "cu", "mn", "b"],
      warnings: [],
      values: {
        ph: 5.8,
        ec: 0.19,
        oc: 0.68,
        n: 295,
        p: 15.2,
        k: 175,
        s: 11.4,
        zn: 0.72,
        fe: 9.4,
        cu: 0.52,
        mn: 4.6,
        b: 0.39,
      },
    },
  },
];
