import { afterEach, describe, expect, it } from "bun:test";
import { currentTheme } from "@oh-my-pi/pi-tui/theme/runtime";
import { KeybindingsManager } from "@oh-my-pi/pi-coding-agent/config/keybindings/keybindings";
import type { ResourceAnalysis } from "@oh-my-pi/pi-coding-agent/extensibility/resource-analysis";
import type {
	SkillAnalysisCandidate,
	SkillAnalysisStatus,
	SkillDiagnosticAnalysisRecord,
	SkillDiagnosticController,
	SkillDiagnosticItem,
} from "@oh-my-pi/pi-coding-agent/extensibility/skill-diagnostic-controller";
import type { SkillDiagnosticEntry } from "@oh-my-pi/pi-coding-agent/extensibility/skill-diagnostics";
import {
	SkillDiagnosticsPanel,
	type SkillDiagnosticsPanelResult,
} from "@oh-my-pi/pi-coding-agent/modes/components/skill-diagnostics-panel";
import { extensionTheme } from "../src/ui/extensions/render-output";

// The real panel as the host mounts it (an ExtensionRows view), driven by raw key bytes. The controller is a
// recording double whose billing and writing methods fail the test if the panel ever calls them: the panel may
// only read items, subscribe and cancel running work; everything else must come back to its host as a typed result.
const KEYS = {
	up: "\x1b[A",
	down: "\x1b[B",
	pageDown: "\x1b[6~",
	home: "\x1b[H",
	end: "\x1b[F",
	tab: "\t",
	enter: "\r",
	escape: "\x1b",
} as const;

const entry = (name: string, filePath: string, extra: Partial<SkillDiagnosticEntry> = {}): SkillDiagnosticEntry => ({
	name,
	filePath,
	source: "custom:user",
	...extra,
});

const candidate = (id: string, root: string, extra: Partial<SkillAnalysisCandidate> = {}): SkillAnalysisCandidate => ({
	id,
	name: "review",
	filePath: `${root}/SKILL.md`,
	root,
	fingerprint: "f".repeat(64),
	complete: true,
	files: ["SKILL.md"],
	omissions: [],
	...extra,
});

const advice: ResourceAnalysis = {
	relationship: "overlap",
	evidence: [
		{ candidateId: "skill-1", file: "SKILL.md", quote: "description: Review code", explanation: "same purpose" },
	],
	differences: ["the second adds checklists"],
	recommendation: { action: "prefer", preferredId: "skill-1", reason: "the first is a superset" },
	limitations: [],
};

const record = (
	status: SkillAnalysisStatus,
	extra: Partial<SkillDiagnosticAnalysisRecord> = {},
): SkillDiagnosticAnalysisRecord => ({
	id: "plan-1",
	name: "review",
	status,
	model: "anthropic/claude-test",
	bytes: 2048,
	candidates: [candidate("skill-1", "/skills/a/review"), candidate("skill-2", "/skills/b/review")],
	disclosure: "Files are treated as data.",
	createdAt: 1_700_000_000_000,
	applied: false,
	...extra,
});

const group = (name: string, extra: Partial<SkillDiagnosticItem> = {}): SkillDiagnosticItem => ({
	name,
	issues: ["conflict"],
	skills: [entry(name, `/skills/a/${name}/SKILL.md`), entry(`b/${name}`, `/skills/b/${name}/SKILL.md`)],
	duplicates: [],
	reason: "source-order",
	canAnalyze: true,
	...extra,
});

const lone = (name: string): SkillDiagnosticItem => ({
	name,
	issues: ["missing-provenance"],
	skills: [entry(name, `/skills/solo/${name}/SKILL.md`)],
	duplicates: [],
	canAnalyze: false,
	unavailableReason: "Only one loaded copy is available; relationship analysis needs comparable variants.",
});

/** A real panel on a fake host, with the recording controller double behind it. */
interface View {
	readonly panel: SkillDiagnosticsPanel;
	readonly calls: string[];
	readonly results: SkillDiagnosticsPanelResult[];
	readonly listeners: Set<() => void>;
	/** The footer hint row, where the panel offers its actions. */
	hints(): string;
	screen(): string;
	press(data: string): Promise<void>;
	change(next: SkillDiagnosticItem[]): Promise<void>;
}

describe("skill diagnostics panel", () => {
	const opened: SkillDiagnosticsPanel[] = [];

	afterEach(() => {
		for (const panel of opened.splice(0)) panel.dispose();
	});

	async function open(initial: SkillDiagnosticItem[], size: { columns?: number; rows?: number } = {}): Promise<View> {
		let items = initial;
		const listeners = new Set<() => void>();
		const calls: string[] = [];
		const results: SkillDiagnosticsPanelResult[] = [];
		const controller = {
			items: () => items,
			subscribe: (listener: () => void) => {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
			cancel: (id: string) => {
				calls.push(`cancel:${id}`);
				return record("cancelled", { id });
			},
			prepare: () => {
				throw new Error("the panel must not prepare an analysis");
			},
			start: () => {
				throw new Error("the panel must not start an analysis");
			},
			apply: () => {
				throw new Error("the panel must not apply a recommendation");
			},
		} as unknown as SkillDiagnosticController;
		const columns = size.columns ?? 140;
		const rows = size.rows ?? 40;
		const ui = {
			requestRender: () => {},
			size: () => ({ columns, rows }),
			suspend: async <R>(run: () => Promise<R>): Promise<R> => run(),
		};
		const panel = new SkillDiagnosticsPanel(
			ui,
			extensionTheme(currentTheme()),
			KeybindingsManager.inMemory(),
			controller,
			{ done: result => results.push(result) },
		);
		opened.push(panel);
		const screen = (): string =>
			panel
				.render(columns)
				.map(row => Bun.stripANSI(row))
				.join("\n");
		return {
			panel,
			calls,
			results,
			listeners,
			hints: () => screen().split("\n").at(-2) ?? "",
			screen,
			/** Type one key, as the host delivers its raw bytes. */
			async press(data: string): Promise<void> {
				panel.handleInput(data);
			},
			/** The controller changed state, as a background analysis or an RPC client would cause. */
			async change(next: SkillDiagnosticItem[]): Promise<void> {
				items = next;
				for (const listener of listeners) listener();
			},
		};
	}

	it("draws names, paths, provenance and model text without letting them act as terminal controls", async () => {
		const hostile = "\x1b]0;spoofed title\x07design\nINJECTED\r\t";
		const view = await open([
			group(hostile, {
				skills: [
					entry(hostile, `/skills/\x1b[2Jwipe/${hostile}/SKILL.md`, {
						pluginName: hostile,
						repository: hostile,
						version: hostile,
					}),
					entry(`fork/${hostile}`, "/skills/fork/SKILL.md"),
				],
				analysis: record("complete", {
					model: hostile,
					result: {
						...advice,
						evidence: [{ candidateId: "skill-1", file: hostile, quote: hostile, explanation: hostile }],
						differences: [hostile],
						limitations: [hostile],
						recommendation: { action: "keep-all", reason: hostile },
					},
				}),
				lastAnalysis: record("failed", { id: "old", error: hostile }),
			}),
		]);
		const rows = view.panel.render(140).map(row => row.replace(/\x1b\[[0-9;:]*m/g, ""));
		for (const row of rows) expect(row).not.toMatch(/[\x1b\x07\r\t]/);
		const text = rows.join("\n");
		expect(text).toContain("design INJECTED");
		expect(text).not.toContain("spoofed title");
		expect(text).not.toContain("[2J");
		expect(view.screen()).toContain("design INJECTED");
	});

	it("selects rows with the keys and scrolls the inspector only when it has focus, never asking for work", async () => {
		const review = group("review", {
			skills: [
				entry("review", "/skills/a/review/SKILL.md"),
				...Array.from({ length: 5 }, (_, index) =>
					entry(`fork-${index}/review`, `/skills/fork-${index}/review/SKILL.md`),
				),
			],
		});
		const view = await open([review, group("testing"), lone("solo")], { rows: 24 });
		expect(view.screen()).toContain("/skills/a/review/SKILL.md");

		await view.press(KEYS.down);
		expect(view.screen()).toContain("/skills/a/testing/SKILL.md");
		expect(view.screen()).not.toContain("/skills/a/review/SKILL.md");

		await view.press(KEYS.end);
		expect(view.screen()).toContain("Unavailable:");
		expect(view.screen()).toContain("Only one loaded copy");
		await view.press(KEYS.up);
		await view.press(KEYS.home);
		expect(view.screen()).toContain("/skills/a/review/SKILL.md");
		await view.press(KEYS.pageDown);
		expect(view.screen()).toContain("Unavailable:");
		await view.press(KEYS.home);

		// The inspector overflows this short terminal: Tab moves focus to it and Down/End scroll it in place.
		expect(view.screen()).not.toContain("skill://<name>");
		await view.press(KEYS.tab);
		await view.press(KEYS.end);
		expect(view.screen()).toContain("skill://<name>");
		await view.press(KEYS.tab);
		await view.press(KEYS.down);
		expect(view.screen()).toContain("/skills/a/testing/SKILL.md");

		expect(view.calls).toEqual([]);
		expect(view.results).toEqual([]);
	});

	it("Enter returns a typed request only for comparable rows; a lone copy says why and nothing is requested", async () => {
		const first = await open([group("review"), lone("solo")]);
		await first.press(KEYS.down);
		await first.press(KEYS.enter);
		expect(first.screen()).toContain("Nothing to analyze");
		expect(first.results).toEqual([]);
		await first.press(KEYS.up);
		await first.press(KEYS.enter);
		expect(first.results).toEqual([{ action: "analyze", selected: "review", prepared: undefined }]);
		// A closed panel ignores further keys.
		await first.press(KEYS.enter);
		await first.press(KEYS.escape);
		expect(first.results).toHaveLength(1);
		expect(first.calls).toEqual([]);
	});

	it("Esc closes with the selected row so the host can reopen on it", async () => {
		const view = await open([group("review"), group("testing")]);
		await view.press(KEYS.down);
		await view.press(KEYS.escape);
		expect(view.results).toEqual([{ action: "close", selected: "testing" }]);
	});

	it("hands an already prepared plan to the host as is, and refuses to restart a running one", async () => {
		const prepared = record("prepared");
		const first = await open([group("review", { analysis: prepared })]);
		await first.press(KEYS.enter);
		expect(first.results).toEqual([{ action: "analyze", selected: "review", prepared }]);

		const second = await open([group("review", { analysis: record("running") })]);
		await second.press(KEYS.enter);
		expect(second.results).toEqual([]);
		expect(second.screen()).toContain("already running");
		expect(second.calls).toEqual([]);
	});

	it("C cancels only a running analysis", async () => {
		const idle = await open([group("review")]);
		await idle.press("c");
		expect(idle.screen()).toContain("No analysis is running");
		expect(idle.calls).toEqual([]);

		const running = await open([group("review", { analysis: record("running") })]);
		expect(running.screen()).toContain("Sending the listed files to anthropic/claude-test");
		await running.press("c");
		expect(running.calls).toEqual(["cancel:plan-1"]);
		expect(running.screen()).toContain("Analysis cancelled.");
		expect(running.results).toEqual([]);
	});

	it("A returns the current completed recommendation and explains every case where it is not offered", async () => {
		const ready = record("complete", { result: advice });
		const offered = await open([group("review", { analysis: ready })]);
		expect(offered.screen()).toContain("Relationship: overlap");
		expect(offered.screen()).toContain("Reason (model-generated): the first is a superset");
		await offered.press("a");
		expect(offered.results).toEqual([{ action: "apply", selected: "review", record: ready }]);

		const partial = await open([
			group("review", {
				analysis: record("complete", {
					result: advice,
					candidates: [
						candidate("skill-1", "/skills/a/review"),
						candidate("skill-2", "/skills/b/review", { complete: false, omissions: ["links are skipped"] }),
					],
				}),
			}),
		]);
		expect(partial.screen()).toContain("PARTIAL");
		await partial.press("a");
		expect(partial.screen()).toContain("Coverage was incomplete");
		expect(partial.results).toEqual([]);

		const keepAll = await open([
			group("review", {
				analysis: record("complete", {
					result: { ...advice, recommendation: { action: "keep-all", reason: "they differ" } },
				}),
			}),
		]);
		await keepAll.press("a");
		expect(keepAll.screen()).toContain("keeping every copy");
		expect(keepAll.results).toEqual([]);

		const none = await open([group("review")]);
		await none.press("a");
		expect(none.screen()).toContain("Nothing to apply");
		expect(none.results).toEqual([]);
	});

	it("keeps a superseded result viewable but never offers to apply it", async () => {
		const view = await open([
			group("review", {
				analysis: record("cancelled", { id: "plan-2" }),
				lastAnalysis: record("complete", { result: advice }),
			}),
		]);
		expect(view.screen()).toContain("Current: cancelled");
		expect(view.screen()).toContain("Previous result: analyzed");
		expect(view.screen()).toContain("Relationship: overlap");
		await view.press("a");
		expect(view.screen()).toContain("Nothing to apply");
		expect(view.results).toEqual([]);
	});

	it("shows model failures next to the issues instead of hiding them", async () => {
		const view = await open([
			group("review", { analysis: record("failed", { error: "provider rejected the request" }) }),
		]);
		expect(view.screen()).toContain("Error: provider rejected the request");
		expect(view.screen()).toContain("failed");
		expect(view.screen()).toContain("Conflict:");
	});

	it("explains defaults, namespaced variants, redundant copies and declared origins from the controller's rows", async () => {
		const plugin = (name: string, filePath: string, repository: string, version: string): SkillDiagnosticEntry =>
			entry(name, filePath, { source: "omp-plugins:user", repository, version });
		const kept = plugin("review", "/plugins/new/SKILL.md", "github.com/acme/tools", "2.0.0");
		const view = await open(
			[
				group("testing", {
					reason: "custom-directory",
					skills: [
						entry("first/testing", "/skill-store/first/SKILL.md"),
						entry("second/testing", "/skill-store/second/SKILL.md"),
					],
				}),
				group("review", {
					issues: ["redundancy"],
					skills: [kept],
					duplicates: [
						{
							skill: plugin("review", "/plugins/old/SKILL.md", "github.com/acme/tools", "1.0.0"),
							retained: kept,
							match: "origin",
						},
						{ skill: entry("review", "/skill-store/mirror/SKILL.md"), retained: kept, match: "content" },
					],
				}),
				group("brainstorm", {
					skills: [
						plugin("brainstorm", "/plugins/upstream/SKILL.md", "github.com/acme/tools", "2.0.0"),
						plugin("fork/brainstorm", "/plugins/fork/SKILL.md", "github.com/acme/tools", "1.9.0"),
						plugin("other/brainstorm", "/plugins/other/SKILL.md", "github.com/else/kit", "1.0.0"),
					],
				}),
			],
			{ rows: 60, columns: 180 },
		);
		const testing = view.screen();
		expect(testing).toMatch(/Selection:.*[Cc]ustom directory/);
		expect(testing).toContain("No bare default");
		expect(testing).toContain("Variant: first/testing");
		expect(testing).toContain("Variant: second/testing");
		expect(testing).not.toContain("Default: testing");

		await view.press(KEYS.down);
		const review = view.screen();
		expect(review).toContain("Same-origin variant: review");
		expect(review).toContain("Hidden in favor of: review (/plugins/new/SKILL.md)");
		expect(review).toContain("Redundant copy: review");
		expect(review).toContain("Identical to: review (/plugins/new/SKILL.md)");
		expect(review).toContain("Origin: github.com/acme/tools 2.0.0");

		await view.press(KEYS.down);
		const brainstorm = view.screen();
		expect(brainstorm).toContain("Origin: github.com/acme/tools 2.0.0");
		expect(brainstorm).toContain("Origin: github.com/acme/tools 1.9.0");
		// Only the variant sharing the default's origin is flagged as hideable.
		expect(brainstorm.match(/skills\.dedupeSameOrigin would hide/g)).toHaveLength(1);
		expect(brainstorm).toMatch(/Variant: fork\/brainstorm[\s\S]*would hide[\s\S]*Variant: other\/brainstorm/);
	});

	it("redraws from controller updates, keeps the selection by name, and stops listening once disposed", async () => {
		const view = await open([group("alpha"), group("beta"), lone("solo")]);
		await view.press(KEYS.down);
		expect(view.screen()).toContain("/skills/a/beta/SKILL.md");

		await view.change([
			group("alpha"),
			group("beta", { analysis: record("running", { name: "beta" }) }),
			lone("solo"),
		]);
		expect(view.screen()).toContain("analyzing");
		expect(view.screen()).toContain("Sending the listed files");

		await view.change([
			group("alpha"),
			group("aardvark"),
			group("beta", {
				analysis: record("complete", { name: "beta", result: advice }),
			}),
			lone("solo"),
		]);
		expect(view.screen()).toContain("Relationship: overlap");
		expect(view.screen()).toContain("/skills/a/beta/SKILL.md");

		await view.change([group("alpha"), lone("solo")]);
		expect(view.screen()).toContain("Unavailable:");

		expect(view.listeners.size).toBe(1);
		view.panel.dispose();
		expect(view.listeners.size).toBe(0);
		expect(view.calls).toEqual([]);
	});

	it("says so when no skills are loaded and ignores the action keys", async () => {
		const view = await open([]);
		expect(view.screen()).toContain("No skills are loaded");
		for (const key of [KEYS.enter, "a", "c", KEYS.down, KEYS.tab, KEYS.end]) await view.press(key);
		expect(view.results).toEqual([]);
		expect(view.calls).toEqual([]);
	});

	// The rows surface has no native action bar: the footer hint is where the panel offers its
	// actions, and the keys are how they are requested. These pin what is offered and what each
	// key requests, including refusing actions that are not offered.
	it("selects rows with the keys and Enter requests analysis of the selected row only", async () => {
		const view = await open([group("review"), group("testing"), lone("solo")]);
		expect(view.screen()).toContain("/skills/a/review/SKILL.md");
		await view.press(KEYS.down);
		expect(view.screen()).toContain("/skills/a/testing/SKILL.md");

		// A lone copy is selected but requests nothing.
		await view.press(KEYS.end);
		expect(view.screen()).toContain("Unavailable:");
		await view.press(KEYS.enter);
		expect(view.results).toEqual([]);

		await view.press(KEYS.home);
		await view.press(KEYS.enter);
		expect(view.results).toEqual([{ action: "analyze", selected: "review", prepared: undefined }]);

		// A closed panel ignores further keys.
		await view.press(KEYS.down);
		await view.press(KEYS.enter);
		expect(view.results).toHaveLength(1);
		expect(view.calls).toEqual([]);
	});

	it("offers analyze, apply and cancel in the footer hint only where they can act", async () => {
		const reloadFailed = record("applied", { applied: true, result: advice, error: "reload failed" });
		const cases: [string, SkillDiagnosticItem, string[]][] = [
			["nothing analyzed", group("review"), ["analyze", "close"]],
			["lone copy", lone("solo"), ["close"]],
			["running", group("review", { analysis: record("running") }), ["cancel analysis", "close"]],
			[
				"apply-ready",
				group("review", { analysis: record("complete", { result: advice }) }),
				["analyze", "apply", "close"],
			],
			[
				"keep all",
				group("review", {
					analysis: record("complete", {
						result: { ...advice, recommendation: { action: "keep-all", reason: "they differ" } },
					}),
				}),
				["analyze", "close"],
			],
			[
				"superseded result",
				group("review", {
					analysis: record("cancelled", { id: "plan-2" }),
					lastAnalysis: record("complete", { result: advice }),
				}),
				["analyze", "close"],
			],
			[
				"applied",
				group("review", { analysis: record("applied", { applied: true, result: advice }) }),
				["analyze", "close"],
			],
			["applied but reload failed", group("review", { analysis: reloadFailed }), ["analyze", "apply", "close"]],
		];
		for (const [label, item, offered] of cases) {
			const view = await open([item]);
			const hints = view.hints();
			for (const action of ["analyze", "apply", "cancel analysis", "close"]) {
				expect({ label, action, offered: hints.includes(action) }).toEqual({
					label,
					action,
					offered: offered.includes(action),
				});
			}
		}
	});

	it("keys request analysis, apply and cancel, and refuse them when not offered", async () => {
		const idle = await open([group("review")]);
		await idle.press("a");
		await idle.press("c");
		expect(idle.results).toEqual([]);
		expect(idle.calls).toEqual([]);
		await idle.press(KEYS.enter);
		expect(idle.results).toEqual([{ action: "analyze", selected: "review", prepared: undefined }]);

		const prepared = record("prepared");
		const handedOver = await open([group("review", { analysis: prepared })]);
		await handedOver.press(KEYS.enter);
		expect(handedOver.results).toEqual([{ action: "analyze", selected: "review", prepared }]);

		const ready = record("complete", { result: advice });
		const applying = await open([group("review", { analysis: ready })]);
		await applying.press("a");
		expect(applying.results).toEqual([{ action: "apply", selected: "review", record: ready }]);
		expect(applying.calls).toEqual([]);

		const running = await open([group("review", { analysis: record("running") })]);
		await running.press(KEYS.enter);
		await running.press("a");
		expect(running.results).toEqual([]);
		expect(running.calls).toEqual([]);
		await running.press("c");
		expect(running.calls).toEqual(["cancel:plan-1"]);
		expect(running.results).toEqual([]);

		const closing = await open([group("review"), group("testing")]);
		await closing.press(KEYS.down);
		await closing.press(KEYS.escape);
		expect(closing.results).toEqual([{ action: "close", selected: "testing" }]);
	});

	it("detail focus scrolls the inspector; selecting another row restarts it at the top", async () => {
		const many = (name: string): SkillDiagnosticItem =>
			group(name, {
				skills: [
					entry(name, `/skills/a/${name}/SKILL.md`),
					...Array.from({ length: 5 }, (_, index) =>
						entry(`fork-${index}/${name}`, `/skills/fork-${index}/${name}/SKILL.md`),
					),
				],
			});
		const view = await open([many("review"), many("testing"), many("other")], { rows: 24 });
		expect(view.screen()).not.toContain("skill://<name>");

		await view.press(KEYS.tab);
		await view.press(KEYS.end);
		expect(view.screen()).toContain("skill://<name>");
		// Focus is on the inspector, so Down scrolls instead of selecting.
		await view.press(KEYS.down);
		expect(view.screen()).toContain("skill://<name>");

		await view.press(KEYS.tab);
		await view.press(KEYS.down);
		expect(view.screen()).toContain("/skills/a/testing/SKILL.md");
		expect(view.screen()).not.toContain("skill://<name>");
		expect(view.results).toEqual([]);
		expect(view.calls).toEqual([]);
	});

	it("A names why a running or applied result is not applied, and retries an applied one whose reload failed", async () => {
		const running = await open([group("review", { analysis: record("running") })]);
		await running.press("a");
		expect(running.screen()).toContain("is running");
		expect(running.screen()).not.toContain("analyze first");
		expect(running.results).toEqual([]);

		const applied = await open([group("review", { analysis: record("applied", { applied: true, result: advice }) })]);
		await applied.press("a");
		expect(applied.screen()).toContain("already applied");
		expect(applied.screen()).not.toContain("analyze first");
		expect(applied.results).toEqual([]);

		const reloadFailed = record("applied", { applied: true, result: advice, error: "reload failed" });
		const retry = await open([group("review", { analysis: reloadFailed })]);
		await retry.press("a");
		expect(retry.results).toEqual([{ action: "apply", selected: "review", record: reloadFailed }]);
	});
});
