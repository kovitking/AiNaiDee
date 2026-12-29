#!/usr/bin/env -S pnpm exec tsx
/**
 * Fetches download counts and likes from HuggingFace API for all models.
 * Outputs src/data/hf-stats.json consumed at build time.
 *
 * Usage: pnpm exec tsx --conditions=development scripts/fetch-hf-stats.ts
 * Without the condition it reads the catalog from the packages' last build and
 * misses models added since.
 */

import { models } from "../src/data/models";
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";

interface HFStats {
  downloads: number;
  likes: number;
}

const RATE_LIMIT_MS = 100; // Be polite to HF API
const WORKERS = 4;
const OUT_PATH = join(import.meta.dirname, "../src/data/hf-stats.json");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchStats(hfUrl: string): Promise<HFStats | null> {
  // Extract repo id from URL like https://huggingface.co/meta-llama/Llama-3.1-8B-Instruct
  const match = hfUrl.match(/huggingface\.co\/([^/]+\/[^/]+)/);
  if (!match) return null;

  try {
    const res = await fetch(`https://huggingface.co/api/models/${match[1]}`, {
      headers: { "User-Agent": "hf-stats-fetcher/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.warn(`${match[1]}: HTTP ${res.status}`);
      return null;
    }
    const data = await res.json();
    return {
      downloads: data.downloads || 0,
      likes: data.likes || 0,
    };
  } catch (error) {
    console.warn(`${match[1]}: ${error}`);
    return null;
  }
}

async function main() {
  const previous: Record<string, HFStats> = JSON.parse(readFileSync(OUT_PATH, "utf8"));
  const fetched: Record<string, HFStats> = {};
  const queue = [...models];

  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let model = queue.shift(); model; model = queue.shift()) {
      const result = await fetchStats(model.url);
      if (result) {
        fetched[model.id] = result;
        console.log(`${model.id}: ${formatNum(result.downloads)} downloads, ${result.likes} likes`);
      }
      await sleep(RATE_LIMIT_MS);
    }
  }));

  // Catalog order keeps diffs readable. A failed fetch keeps the last known
  // numbers instead of dropping the model.
  const stats: Record<string, HFStats> = {};
  for (const { id } of models) {
    const entry = fetched[id] ?? previous[id];
    if (entry) stats[id] = entry;
  }

  writeFileSync(OUT_PATH, JSON.stringify(stats, null, 2));
  const failed = models.filter(({ id }) => !fetched[id]).map(({ id }) => id);
  console.log(`\nFetched ${Object.keys(fetched).length}/${models.length}, wrote ${Object.keys(stats).length} entries`);
  if (failed.length) console.warn(`Not fetched: ${failed.join(", ")}`);
}

function formatNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

main();
