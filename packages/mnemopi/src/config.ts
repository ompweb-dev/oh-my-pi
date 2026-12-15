import { homedir } from "node:os";
import { join } from "node:path";
import { type Env, envBool, envDisabled, envFloat, envInt, envOptionalString, envString } from "./util/env";

export type { Env };
export { envBool, envDisabled, envFloat, envInt, envOptionalString, envString };

export const DEFAULT_DATA_DIR = join(homedir(), ".hermes", "mnemopi", "data");
export const DEFAULT_DB_FILENAME = "mnemopi.db";
export const FASTEMBED_CACHE_DIR = join(homedir(), ".hermes", "cache", "fastembed");
export const MODEL_CACHE_DIR = join(homedir(), ".hermes", "mnemopi", "models");

export const DEFAULT_EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5";
export const DEFAULT_EMBEDDING_API_URL = "https://openrouter.ai/api/v1";
export const DEFAULT_LLM_MODEL_REPO = "TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF";
export const DEFAULT_LLM_MODEL_FILE = "tinyllama-1.1b-chat-v1.0.Q4_K_M.gguf";
export const HOST_LLM_TIMEOUT_SECONDS = 15.0;
/**
 * Newest visible rows per tier that recall scores by embedding similarity. Older rows are reachable only
 * through keyword search, so a small cap hides semantically relevant memories once a bank outgrows it.
 */
export const DENSE_CANDIDATE_LIMIT = 10_000;

export type VecType = "float32" | "int8" | "bit";

export const EMBEDDING_DIMS: Readonly<Record<string, number>> = {
	"BAAI/bge-small-en-v1.5": 384,
	"BAAI/bge-base-en-v1.5": 768,
	"BAAI/bge-large-en-v1.5": 1024,
	"BAAI/bge-small-zh-v1.5": 512,
	"BAAI/bge-base-zh-v1.5": 768,
	"BAAI/bge-large-zh-v1.5": 1024,
	"intfloat/multilingual-e5-small": 384,
	"intfloat/multilingual-e5-base": 768,
	"intfloat/multilingual-e5-large": 1024,
	"BAAI/bge-m3": 1024,
	"BAAI/bge-multilingual-gemma2": 3584,
	"openai/text-embedding-3-small": 1536,
	"openai/text-embedding-3-large": 3072,
	"text-embedding-3-small": 1536,
	"text-embedding-3-large": 3072,
	"jina-embeddings-v5-omni-nano": 768,
	"jina-embeddings-v5-omni-small": 1024,
};

export const VERACITY_WEIGHT_DEFAULTS = {
	stated: 1.0,
	inferred: 0.7,
	tool: 0.5,
	imported: 0.6,
	unknown: 0.8,
} as const;

export function dataDir(env: Env = process.env): string {
	return envOptionalString("MNEMOPI_DATA_DIR", env) ?? DEFAULT_DATA_DIR;
}

export function dbPath(env: Env = process.env): string {
	return join(dataDir(env), DEFAULT_DB_FILENAME);
}

export function maxEpisodeChars(env: Env = process.env): number {
	return Math.max(1, envInt("MNEMOPI_MAX_EPISODE_CHARS", 100000, env));
}

/** Recall-time score multiplier for an episodic row still at degradation tier 1. */
export function tier1Weight(env: Env = process.env): number {
	return envFloat("MNEMOPI_TIER1_WEIGHT", 1.0, env);
}

/** Recall-time score multiplier for an episodic row degraded to tier 2. */
export function tier2Weight(env: Env = process.env): number {
	return envFloat("MNEMOPI_TIER2_WEIGHT", 0.85, env);
}

/** Recall-time score multiplier for an episodic row degraded to tier 3 or beyond. */
export function tier3Weight(env: Env = process.env): number {
	return envFloat("MNEMOPI_TIER3_WEIGHT", 0.7, env);
}

export function statedWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_STATED_WEIGHT", VERACITY_WEIGHT_DEFAULTS.stated, env);
}

export function inferredWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_INFERRED_WEIGHT", VERACITY_WEIGHT_DEFAULTS.inferred, env);
}

export function toolWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_TOOL_WEIGHT", VERACITY_WEIGHT_DEFAULTS.tool, env);
}

export function importedWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_IMPORTED_WEIGHT", VERACITY_WEIGHT_DEFAULTS.imported, env);
}

export function unknownWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_UNKNOWN_WEIGHT", VERACITY_WEIGHT_DEFAULTS.unknown, env);
}

export function vectorWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_VEC_WEIGHT", 0.5, env);
}

export function ftsWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_FTS_WEIGHT", 0.3, env);
}

export function importanceWeight(env: Env = process.env): number {
	return envFloat("MNEMOPI_IMPORTANCE_WEIGHT", 0.2, env);
}

export function normalizedRecallWeights(
	vec = vectorWeight(),
	fts = ftsWeight(),
	importance = importanceWeight(),
): readonly [number, number, number] {
	const vw = Math.max(0, vec);
	const fw = Math.max(0, fts);
	const iw = Math.max(0, importance);
	const total = vw + fw + iw;
	if (total === 0) {
		return [0.5, 0.3, 0.2];
	}
	const epsilon = 1e-10;
	if (Math.abs(total - 1) < epsilon) {
		return [vw, fw, iw];
	}
	return [vw / total, fw / total, iw / total];
}

export interface RecallFeatureFlags {
	polyphonicRecall?: boolean;
	enhancedRecall?: boolean;
	proactiveLinking?: boolean;
}

let polyphonicRecallDefault = false;
let enhancedRecallDefault = false;
let proactiveLinkingDefault = false;

/**
 * Sets process-wide defaults for the env-gated recall features. Hosts that open
 * several memories with different policies should pass the per-instance
 * `polyphonicRecall` / `enhancedRecall` / `proactiveLinking` options instead
 * (`Mnemopi` / `BeamMemory` constructors), which take precedence over these
 * defaults. The `MNEMOPI_POLYPHONIC_RECALL` / `MNEMOPI_ENHANCED_RECALL` /
 * `MNEMOPI_PROACTIVE_LINKING` environment variables still win whenever they hold a boolean word.
 */
export function configureRecallFeatures(flags: RecallFeatureFlags): void {
	if (flags.polyphonicRecall !== undefined) polyphonicRecallDefault = flags.polyphonicRecall;
	if (flags.enhancedRecall !== undefined) enhancedRecallDefault = flags.enhancedRecall;
	if (flags.proactiveLinking !== undefined) proactiveLinkingDefault = flags.proactiveLinking;
}

/**
 * Resolves the polyphonic recall gate: the env var wins when it is a boolean word
 * (`1/true/yes/on`, `0/false/no/off`), then the per-instance `configured` value, then the process-wide default.
 */
export function polyphonicRecallEnabled(env: Env = process.env, configured?: boolean): boolean {
	return envBool("MNEMOPI_POLYPHONIC_RECALL", configured ?? polyphonicRecallDefault, env);
}

export function temporalHalflifeHours(env: Env = process.env): number {
	return envFloat("MNEMOPI_TEMPORAL_HALFLIFE_HOURS", 24, env);
}

/**
 * Resolves the enhanced recall (query result cache) gate: the env var wins when
 * it is a boolean word, then the per-instance `configured` value, then the process-wide default.
 */
export function enhancedRecallEnabled(env: Env = process.env, configured?: boolean): boolean {
	return envBool("MNEMOPI_ENHANCED_RECALL", configured ?? enhancedRecallDefault, env);
}

export function proactiveLinkingEnabled(env: Env = process.env, configured?: boolean): boolean {
	return envBool("MNEMOPI_PROACTIVE_LINKING", configured ?? proactiveLinkingDefault, env);
}
