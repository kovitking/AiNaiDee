import { describe, expect, it } from "vitest";
import { models, getDefaultQuantIndex, getEvaluationOptions, getLicenseTier, getLineageSuccessor, getRankingParamsBillions, isCommercialLicense, isCurrentInLineage } from "../src/data/models";
import { getLicenseByName } from "../src/data/licenses";
import { evaluateModelComplete, type HardwareInfo } from "../src/lib/hardware";

function makeHW(overrides: Partial<HardwareInfo> = {}): HardwareInfo {
  return {
    gpuRenderer: null,
    gpuVendor: null,
    gpuCores: null,
    ramGB: null,
    deviceMemoryRaw: null,
    estimatedVRAM: null,
    memoryBandwidth: null,
    systemRAM: null,
    webgpu: false,
    webgpuDevice: null,
    webgpuArch: null,
    isAppleSilicon: false,
    totalUsableRAM: null,
    platform: null,
    cpuBenchmark: null,
    isMobile: false,
    deviceName: null,
    ...overrides,
  };
}

const RTX_4090 = makeHW({ deviceName: "NVIDIA RTX 4090", estimatedVRAM: 24, memoryBandwidth: 1008 });

describe("Nemotron 3.5 Bolt 74B-A9B", () => {
  const model = models.find((m) => m.id === "nemotron-3.5-bolt-74b-a9b")!;

  it("is in the catalog as a 74B MoE with 9B active", () => {
    expect(model).toBeDefined();
    expect(model.architecture).toBe("moe");
    expect(getEvaluationOptions(model).activeParamsBillions).toBe(9);
  });

  // NVIDIA packs the 2-bit checkpoint to stay "below 24 GB".
  // https://huggingface.co/nvidia/NVIDIA-Nemotron-3.5-Bolt-74B-A9B-24GB
  it("runs at its lowest quant on the 24 GB card it is packed for", () => {
    const lowest = model.quants[0]!;
    const { status } = evaluateModelComplete(
      lowest.vramGB,
      RTX_4090,
      model.paramsBillions,
      getEvaluationOptions(model),
    );
    expect(status).not.toBe("cannot-run");
  });

  it("uses the permissive OpenMDW 1.1 license", () => {
    expect(getLicenseByName(model.license!)).toBeDefined();
    expect(getLicenseTier(model.license)).toBe("open");
    expect(isCommercialLicense(model.license)).toBe(true);
  });
});

function byId(id: string) {
  const model = models.find((m) => m.id === id);
  if (!model) throw new Error(`missing model ${id}`);
  return model;
}

describe("DeepSeek V4.1 Flash", () => {
  const model = byId("deepseek-v4.1-flash");

  // 552B backbone + 196B Engram memory, 763.2B in the checkpoint.
  // https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash
  it("is a 763B multimodal MoE with 16B active on decode", () => {
    expect(model.architecture).toBe("moe");
    expect(model.paramsBillions).toBe(763);
    expect(getEvaluationOptions(model).activeParamsBillions).toBe(16);
    expect(model.useCase).toContain("vision");
    expect(model.contextLength).toBe(1048576);
  });

  it("does not hide V4 Flash, which is far smaller", () => {
    const v4 = byId("deepseek-v4-flash");
    expect(v4.paramsBillions).toBe(284);
    expect(isCurrentInLineage(v4, models)).toBe(true);
  });
});

describe("new releases supersede their predecessors", () => {
  it.each([
    ["ornith-1.0-9b", "ornith-1.5-9b"],
    ["ornith-1.0-35b", "ornith-1.5-35b-a3b"],
    ["lfm2-24b", "lfm2.5-24b-a2b"],
    ["nemotron-nano-30b", "nemotron-3.5-lightning-30b-a3b"],
    ["minimax-m3", "minimax-m3.1-flash"],
  ])("%s -> %s", (older, newer) => {
    expect(getLineageSuccessor(byId(older), models)?.id).toBe(newer);
    expect(isCurrentInLineage(byId(newer), models)).toBe(true);
  });
});

describe("new licenses", () => {
  it.each([
    ["qwen3.8-flash-next", "Qwen Community 1.0"],
    ["mistral-large-4", "Mistral Ecosystem"],
    ["muse-spark-open", "Muse"],
    ["mistral-5-nano-preview", "Mistral 5 Ecosystem"],
    ["glm-5.3", "GLM-5.3"],
    ["glm-5.4", "GLM-5.4"],
    ["hy4.1-flash", "Tencent Hy"],
    ["kimi-k2", "Modified MIT"],
    ["kimi-k2.6", "Modified MIT"],
    ["kimi-k2.7-code", "Modified MIT"],
    ["kimi-k3", "Kimi K3"],
    ["kimi-k3.1-pro", "Kimi K3.1 Pro"],
    ["minimax-m3", "MiniMax Community"],
    ["seallm-v3-7b", "SeaLLMs"],
  ])("%s ships under %s, a commercial license with conditions", (id, license) => {
    const model = byId(id);
    expect(model.license).toBe(license);
    expect(getLicenseByName(license)).toBeDefined();
    expect(getLicenseTier(license)).toBe("partial");
    expect(isCommercialLicense(license)).toBe(true);
  });

  it.each([
    ["minimax-h3", "MiniMax H3 Community"],
    ["minimax-h3-image", "MiniMax-H3-Image Community"],
  ])("%s ships under %s, restricted by territory", (id, license) => {
    expect(byId(id).license).toBe(license);
    expect(getLicenseTier(license)).toBe("restricted");
  });

  // Rows link to /license/<slug>, so a license without a page is a 404.
  it("every license in the catalog has a page that agrees on its tier", () => {
    for (const license of new Set(models.map((m) => m.license!))) {
      expect(getLicenseByName(license)?.tier, license).toBe(getLicenseTier(license));
    }
  });
});

describe("December 2026 sync", () => {
  // Totals from the safetensors index on Hugging Face, active counts from the cards.
  it.each([
    ["qwen4-35b-a3b", 56.8, 3],
    ["inkling-2-mini", 26.4, 5.4], // looped layers: 3.4B weights, 5.4B reads per token
    ["nemotron-cascade-3-30b-a3b", 31.6, 3],
    ["mistral-5-nano-preview", 95.2, 6.7],
    ["mistral-5-flash-preview", 422.1, 24.1],
    ["hy4.1-flash", 220, 12],
    ["glm-5.4", 754, 32],
    ["deepseek-v4.1-flash-1214", 763, 16],
    ["kimi-k2.7-code", 1027, 32],
    ["kimi-k3.1-pro", 2780, 104],
  ])("%s is a %dB MoE scored on %dB active", (id, total, active) => {
    const model = byId(id);
    expect(model.paramsBillions).toBe(total);
    expect(getEvaluationOptions(model).activeParamsBillions).toBe(active);
  });

  it("grades Bonsai 27B on its only published level, the 1-bit file", () => {
    const model = byId("bonsai-27b");
    expect(model.quants[getDefaultQuantIndex(model)]).toMatchObject({ name: "Q1_0", vramGB: 4.4 });
  });

  it("has no duplicate ids", () => {
    expect(new Set(models.map((m) => m.id)).size).toBe(models.length);
  });
});

// Upstream checks these through its /models/[category] pages and companies.ts,
// neither of which this fork has. What matters here is the tagging that the
// home-page picker (ModelListContent's renderPicks) relies on to skip them.
describe("decision models", () => {
  const ids = [
    "clef", "clef-flash", "clef-omni", "pplx-decider-v1.2", "pplx-decider-flash-v1.2",
    "d1-2b", "d1-omni-2b", "jev-35b", "jev-27b-vl", "laya",
    "strands-decider-2b", "strands-decider-e2b", "strands-decider-e4b", "strands-decider-12b", "strands-decider-26b-a4b",
  ];

  it.each(ids)("%s is tagged decision and never as chat, code or reasoning", (id) => {
    const model = byId(id);
    expect(model.useCase).toContain("decision");
    for (const tag of ["chat", "code", "reasoning"]) expect(model.useCase).not.toContain(tag);
  });

  it("only the decision models carry the tag", () => {
    const tagged = models.filter((m) => m.useCase.includes("decision")).map((m) => m.id).sort();
    expect(tagged).toEqual([...ids].sort());
  });
});

describe("Thai builds and OCR models", () => {
  it("points every variantOf at a different model in the catalog", () => {
    const variants = models.filter((m) => m.variantOf);
    expect(variants.map((m) => m.id).sort()).toEqual([
      "muse-glimmer-1.5-30b-th", "openthai2.2-35b-a3b-wisp", "qwen4-35b-a3b-cyber-th", "qwen4-35b-a3b-th",
    ]);
    for (const m of variants) {
      expect(m.variantOf).not.toBe(m.id);
      expect(byId(m.variantOf!).paramsBillions, m.id).toBe(m.paramsBillions);
    }
  });

  it("offers only the levels these repos publish", () => {
    const levels = (id: string) => byId(id).quants.map((q) => q.name);
    expect(levels("muse-glimmer-1.5-30b-th")).toEqual(["Q4_K"]);
    expect(levels("qwen4-35b-a3b-th")).toEqual(["Q4_K_M"]);
    expect(levels("openthai2.2-35b-a3b-wisp")).toEqual(["Q4_K_M"]);
    expect(levels("qwen4-35b-a3b-cyber-th")).toEqual(["Q4_K_M"]);
    expect(levels("typhoon-ocr2-2b")).toEqual(["Q4_K_M", "Q8_0", "F16"]);
  });

  // The n-gram table is most of the gap: on disk, but never loaded into VRAM.
  it.each([
    "qwen4-35b-a3b", "openthai2.2-35b-a3b", "openthai2.2-35b-a3b-wisp", "qwen4-35b-a3b-th", "qwen4-35b-a3b-cyber-th",
  ])("%s fits a 24 GB card although its file does not", (id) => {
    const model = byId(id);
    const q4 = model.quants[getDefaultQuantIndex(model)]!;
    expect(q4.diskGB).toBeGreaterThan(30);
    const { status } = evaluateModelComplete(
      q4.vramGB, makeHW({ estimatedVRAM: 24, systemRAM: 32, memoryBandwidth: 1008 }), model.paramsBillions, getEvaluationOptions(model),
    );
    expect(["can-run", "tight"]).toContain(status);
  });

  it("tags OCR models as vision but never as chat, and prefers the newer one", () => {
    const ocr = models.filter((m) => m.useCase.includes("ocr"));
    expect(ocr.map((m) => m.id).sort()).toEqual(["typhoon-ocr1.5-2b", "typhoon-ocr2-2b"]);
    for (const m of ocr) {
      expect(m.useCase).toContain("vision");
      expect(m.useCase).not.toContain("chat");
    }
    expect(isCurrentInLineage(byId("typhoon-ocr2-2b"), models)).toBe(true);
    expect(isCurrentInLineage(byId("typhoon-ocr1.5-2b"), models)).toBe(false);
  });
});

describe("default quant", () => {
  it("is Q4_K_M for every model that offers it, whatever its position", () => {
    for (const model of models) {
      const offered = model.quants.some((q) => q.name === "Q4_K_M");
      const picked = model.quants[getDefaultQuantIndex(model)]!;
      expect(picked.name, model.id).toBe(offered ? "Q4_K_M" : model.quants[0]!.name);
    }
  });

  it("falls back to the first level when Q4_K_M is not offered", () => {
    const [first] = models[0]!.quants;
    expect(getDefaultQuantIndex({ quants: [{ ...first!, name: "Q1_0" }] })).toBe(0);
  });

  it("ranks 1-bit weights below a full-size model of the same parameter count", () => {
    const rank = (id: string) => getRankingParamsBillions(models.find((m) => m.id === id)!);
    expect(rank("bonsai-27b")).toBeLessThan(rank("gemma3-12b"));
    const bonsai = byId("bonsai-27b");
    expect(getRankingParamsBillions(bonsai, [bonsai])).toBeCloseTo(6.75);
  });

  it("halves the ranking size of a model two years behind the newest one", () => {
    const at = (releaseDate: string) =>
      getRankingParamsBillions({ ...byId("gemma3-12b"), paramsBillions: 40, releaseDate }, [{ releaseDate: "2026-12" }]);
    expect(at("2026-12")).toBe(40);
    expect(at("2024-12")).toBeCloseTo(20, 1);
    expect(at("2022-12")).toBeCloseTo(10, 1);
  });

  it("ranks recent models over larger old ones, but not over much larger recent ones", () => {
    const rank = (id: string) => getRankingParamsBillions(byId(id));
    expect(rank("mixtral-8x7b")).toBeLessThan(rank("qwen3.6-35b-a3b"));
    expect(rank("command-r-35b")).toBeLessThan(rank("qwen3.8-27b"));
    expect(rank("gemma4-12b-it")).toBeGreaterThan(rank("gemma3-12b"));
    expect(rank("nemotron-dory-2.0-4b")).toBeLessThan(rank("gemma4-12b-it"));
  });

  // These list only Q4_K_M/Q6_K/Q8_0, so the third level is Q8_0. Grading that
  // one told RTX 4090 owners these models were too heavy.
  it.each(["qwen3.5-27b", "gemma4-31b-it", "gemma4-26b-a4b-it"])("%s fits on an RTX 4090", (id) => {
    const model = models.find((m) => m.id === id)!;
    const quant = model.quants[getDefaultQuantIndex(model)]!;
    const { status, grade } = evaluateModelComplete(
      quant.vramGB, RTX_4090, model.paramsBillions, getEvaluationOptions(model),
    );
    expect(status).toBe("can-run");
    expect(["S", "A", "B"]).toContain(grade);
  });
});

describe("tokens/s is only reported when it means something", () => {
  it("is null for models that do not run", () => {
    const model = models.find((m) => m.id === "deepseek-r1")!;
    const quant = model.quants[getDefaultQuantIndex(model)]!;
    const result = evaluateModelComplete(
      quant.vramGB, RTX_4090, model.paramsBillions, getEvaluationOptions(model),
    );
    expect(result).toMatchObject({ status: "cannot-run", grade: "F", toksPerSec: null });
  });

  it("is null for single-pass decision models, which are graded on fit", () => {
    const decision = models.filter((m) => m.useCase.includes("decision"));
    expect(decision.length).toBeGreaterThan(0);
    for (const model of decision) {
      const quant = model.quants[getDefaultQuantIndex(model)]!;
      const result = evaluateModelComplete(
        quant.vramGB, RTX_4090, model.paramsBillions, getEvaluationOptions(model),
      );
      expect(result.toksPerSec, model.id).toBeNull();
      if (result.status === "can-run") expect(["A", "B"], model.id).toContain(result.grade);
    }
  });
});
