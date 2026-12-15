/**
 * `/skills diagnostics`: a fullscreen list and inspector over the session's shared
 * {@link SkillDiagnosticController}, as an {@link ExtensionRows} view the host draws as a canvas. Each row is a
 * skill name; the inspector shows the selected row's issues, copies, provenance and its current and previous
 * model result together.
 *
 * The panel only reads controller state and cancels work that is already running. Anything that sends
 * files to a model or writes a decision needs its own consent dialog, so those keys close the panel with
 * a typed result for the host (`slash-commands/skill-diagnostics-panel.ts`) to confirm and perform before
 * reopening it. Opening and navigating never call a model.
 */
import { decodeInput } from "@oh-my-pi/pi-tui/driver/input/decoder";
import { truncate, visibleWidth, wrap } from "@oh-my-pi/pi-tui/text/width";
import type { KeybindingsManager } from "../../config/keybindings/keybindings";
import { matchesSelectCancel, selectKeyId } from "../../config/keybindings/matchers";
import type { ExtensionRows, ExtensionTheme, ExtensionUiHost } from "../../extensibility/extensions/render-types";
import { sanitizeDisplaySingleLine as line } from "../../extensibility/inventory/display-text";
import type {
	SkillAnalysisStatus,
	SkillDiagnosticAnalysisRecord,
	SkillDiagnosticController,
	SkillDiagnosticIssue,
	SkillDiagnosticItem,
} from "../../extensibility/skill-diagnostic-controller";
import type { SkillDiagnosticEntry } from "../../extensibility/skill-diagnostics";
import { actionKey, formatKeyHint } from "../../ui/keys/hints";
import {
	hubFrameRows,
	hubGeometry,
	hubSidebarRows,
	type HubSidebarEntry,
	type HubSidebarStyle,
} from "../../ui/styles/pickers/hub-frame";
import { shortenPath } from "../../utils/render-utils";
import { SELECTION_REASONS } from "../utils/skill-diagnostics";

/** How the panel closed; analyze and apply are performed by the host after its consent dialogs. */
export type SkillDiagnosticsPanelResult =
	| { readonly action: "close"; readonly selected: string | undefined }
	| {
			readonly action: "analyze";
			readonly selected: string;
			/** A plan some other client prepared; it is consented to and started as is. */
			readonly prepared: SkillDiagnosticAnalysisRecord | undefined;
	  }
	| { readonly action: "apply"; readonly selected: string; readonly record: SkillDiagnosticAnalysisRecord };

/** A one-off message shown above the inspector until the next key. */
export interface SkillDiagnosticsPanelNotice {
	readonly tone: "info" | "success" | "error";
	readonly text: string;
}

export interface SkillDiagnosticsPanelOptions {
	/** Skill name to select first; falls back to the first row when it is gone. */
	readonly initialName?: string;
	readonly notice?: SkillDiagnosticsPanelNotice;
	readonly done: (result: SkillDiagnosticsPanelResult) => void;
}

type Tone = "text" | "muted" | "dim" | "accent" | "success" | "warning" | "error";

/** One inspector paragraph, wrapped to the pane; the same model feeds the text and native surfaces. */
interface Para {
	readonly text: string;
	readonly tone: Tone;
	readonly strong?: boolean;
	/** Columns of indent, kept on wrapped rows. */
	readonly indent?: number;
}

type AddPara = (value: string, tone?: Tone, extra?: { strong?: boolean; indent?: number }) => void;

const SIDEBAR_BOUNDS = { min: 24, max: 46 } as const;
const BODY_MIN_WIDTH = 36;
const MAX_NOTICE_LINES = 5;
const MAX_OMISSIONS_SHOWN = 4;

const ISSUE_WORD: Record<SkillDiagnosticIssue, string> = {
	conflict: "conflict",
	redundancy: "redundant",
	"missing-provenance": "no origin",
};
const ISSUE_TEXT: Record<SkillDiagnosticIssue, string> = {
	conflict: "Conflict: several active variants share this name; only one is the default.",
	redundancy: "Redundant: identical or same-origin copies exist and are not loaded.",
	"missing-provenance": "Provenance is missing: a copy does not declare where it came from.",
};
/** Per-status word, row/heading tone and status glyph key (`theme.symbols.symbol`). */
const RESULT: Record<SkillAnalysisStatus, { word: string; tone: Tone; icon: string }> = {
	prepared: { word: "prepared", tone: "warning", icon: "status.pending" },
	running: { word: "analyzing", tone: "accent", icon: "status.running" },
	complete: { word: "analyzed", tone: "success", icon: "status.success" },
	failed: { word: "failed", tone: "error", icon: "status.error" },
	cancelled: { word: "cancelled", tone: "dim", icon: "status.aborted" },
	applied: { word: "applied", tone: "success", icon: "status.success" },
	stale: { word: "stale", tone: "warning", icon: "status.warning" },
};
const NOTICE_TONE: Record<SkillDiagnosticsPanelNotice["tone"], Tone> = {
	info: "accent",
	success: "success",
	error: "error",
};

const EMPTY_PARAS: readonly Para[] = [{ text: "No skills are loaded in this session.", tone: "dim" }];

/** A plain letter key in either case, as a decoded key id (`a`, or `shift+a` for the capital). */
const isLetter = (id: string, letter: "a" | "c"): boolean => id === letter || id === `shift+${letter}`;

/** The lead issue's word, plus how many more the row has: `conflict +2`. */
function issueWord(item: SkillDiagnosticItem): string | undefined {
	const [lead] = item.issues;
	if (lead === undefined) return undefined;
	return item.issues.length === 1 ? ISSUE_WORD[lead] : `${ISSUE_WORD[lead]} +${item.issues.length - 1}`;
}

/** Icon, tone and the short annotation of a row: issues or clean, plus the latest result state. */
function rowState(item: SkillDiagnosticItem, theme: ExtensionTheme): { tone: Tone; icon: string; word: string } {
	const record = item.analysis ?? item.lastAnalysis;
	const word = issueWord(item) ?? "clean";
	if (record) {
		return {
			tone: RESULT[record.status].tone,
			icon: theme.symbols.symbol(RESULT[record.status].icon),
			word: `${word === "clean" ? "" : `${word} · `}${RESULT[record.status].word}`,
		};
	}
	// Only comparable groups call for action; a lone copy's missing origin stays quiet.
	return item.canAnalyze
		? { tone: "warning", icon: theme.symbols.symbol("status.warning"), word }
		: { tone: "dim", icon: theme.symbols.symbol("status.enabled"), word };
}

const NOTHING_TO_APPLY = "Nothing to apply: analyze first (Enter). Nothing is applied automatically.";

/** Why `record` must not be applied, or undefined when it may be offered for confirmation. */
function applyBlocker(record: SkillDiagnosticAnalysisRecord): string | undefined {
	switch (record.status) {
		case "applied":
			// A reload that failed after the choice was saved is retried by applying again.
			return record.error
				? undefined
				: "Nothing to apply: this recommendation is already applied. Restore with: omp config reset diagnostics.resourceExclusions";
		case "running":
			return "Nothing to apply yet: an analysis is running. Wait for it to finish, or press C to cancel it.";
		case "prepared":
			return "Nothing to apply: this analysis has not run yet. Enter asks for consent first.";
		case "failed":
			return "Nothing to apply: the analysis failed. Analyze again (Enter).";
		case "cancelled":
			return "Nothing to apply: the analysis was cancelled. Analyze again (Enter).";
		case "stale":
			return "Nothing to apply: the files or session changed, so this result can no longer be applied. Analyze again (Enter).";
		case "complete":
			break;
	}
	const recommendation = record.result?.recommendation;
	if (!recommendation) return NOTHING_TO_APPLY;
	if (recommendation.action !== "prefer" || recommendation.preferredId === undefined) {
		return "The analysis recommends keeping every copy; there is nothing to apply.";
	}
	if (record.candidates.some(candidate => !candidate.complete)) {
		return "Coverage was incomplete, so this result is advisory and cannot be used to hide a copy.";
	}
	if (!record.candidates.some(candidate => candidate.id === recommendation.preferredId)) {
		return "The recommendation names a copy that was not reviewed, so it cannot be applied.";
	}
	return undefined;
}

/**
 * The current result an Apply would act on, or why there is none. Applying hides copies in OMP, so only a
 * finished, fully covered analysis that names one of its own copies qualifies, or an applied one whose session
 * reload failed (applying again retries it). Superseded results stay viewable but the controller only applies
 * its current plan, so they are never offered. The controller re-checks the contents and session when the host
 * applies it.
 */
function applicability(
	item: SkillDiagnosticItem,
): { readonly record: SkillDiagnosticAnalysisRecord } | { readonly reason: string } {
	const record = item.analysis;
	if (!record) return { reason: NOTHING_TO_APPLY };
	const reason = applyBlocker(record);
	return reason === undefined ? { record } : { reason };
}

function describeEntry(entry: SkillDiagnosticEntry, add: AddPara): void {
	add(`File: ${shortenPath(entry.filePath)}`, "text", { indent: 2 });
	add(`Source: ${entry.source}${entry.pluginName ? `; package ${entry.pluginName}` : ""}`, "muted", { indent: 2 });
	add(
		entry.repository
			? `Origin: ${entry.repository}${entry.version ? ` ${entry.version}` : ""}`
			: "Origin: not declared",
		"muted",
		{ indent: 2 },
	);
}

function describeRecord(record: SkillDiagnosticAnalysisRecord, label: string, add: AddPara, current: boolean): void {
	const candidate = (id: string): string => {
		const found = record.candidates.find(entry => entry.id === id);
		return found ? `${id} (${shortenPath(found.root)})` : id;
	};
	add(`${label}: ${RESULT[record.status].word}`, RESULT[record.status].tone, { strong: true });
	add(
		`${record.model} · ${(record.bytes / 1024).toFixed(1)} KiB · ${new Date(record.createdAt).toLocaleString()}`,
		"dim",
		{ indent: 2 },
	);
	for (const entry of record.candidates) {
		add(
			`${entry.id}  ${shortenPath(entry.root)} · ${entry.files.length} file${entry.files.length === 1 ? "" : "s"} · ${entry.complete ? "complete" : "PARTIAL"}`,
			entry.complete ? "muted" : "warning",
			{ indent: 2 },
		);
		for (const omission of entry.omissions.slice(0, MAX_OMISSIONS_SHOWN)) {
			add(`not inspected: ${omission}`, "dim", { indent: 6 });
		}
		if (entry.omissions.length > MAX_OMISSIONS_SHOWN) {
			add(`… ${entry.omissions.length - MAX_OMISSIONS_SHOWN} more not inspected`, "dim", { indent: 6 });
		}
	}
	switch (record.status) {
		case "prepared":
			add("Prepared. Nothing has been sent; Enter asks for consent first.", "warning", { indent: 2 });
			break;
		case "running":
			add(`Sending the listed files to ${record.model}. Press C to cancel.`, "accent", { indent: 2 });
			break;
		case "cancelled":
			add("Cancelled. This result is not kept.", "dim", { indent: 2 });
			break;
		case "stale":
			add(
				"The files or session changed after this analysis was prepared, so it cannot be applied. Analyze again.",
				"warning",
				{ indent: 2 },
			);
			break;
		case "applied":
			add(
				record.error
					? "Your choice is saved, but reloading skills in this session failed, so the other copies may still be active here. Press A to retry. Restore with: omp config reset diagnostics.resourceExclusions"
					: "Applied by you: the other copies are hidden in OMP. Files remain installed for other harnesses. Restore with: omp config reset diagnostics.resourceExclusions",
				record.error ? "warning" : "success",
				{ indent: 2 },
			);
			break;
		case "failed":
		case "complete":
			break;
	}
	if (record.error) add(`Error: ${record.error}`, "error", { indent: 2 });
	const { result } = record;
	if (!result) return;
	add(`Relationship: ${result.relationship}`, "text", { indent: 2 });
	const { recommendation } = result;
	add(
		recommendation.action === "prefer" && recommendation.preferredId !== undefined
			? `Recommendation: prefer ${candidate(recommendation.preferredId)}; the others could be hidden in OMP once you confirm`
			: "Recommendation: keep all copies",
		"accent",
		{ indent: 2 },
	);
	add(`Reason (model-generated): ${recommendation.reason}`, "text", { indent: 2 });
	if (result.evidence.length > 0) add("Evidence", "text", { strong: true, indent: 2 });
	for (const item of result.evidence) {
		add(
			`- ${candidate(item.candidateId)} ${item.file}: "${item.quote}"${item.explanation ? ` — ${item.explanation}` : ""}`,
			"muted",
			{ indent: 4 },
		);
	}
	if (result.differences.length > 0) add("Differences", "text", { strong: true, indent: 2 });
	for (const item of result.differences) add(`- ${item}`, "muted", { indent: 4 });
	if (result.limitations.length > 0) add("Limitations", "text", { strong: true, indent: 2 });
	for (const item of result.limitations) add(`- ${item}`, "muted", { indent: 4 });
	add("Advisory and model-generated; it compares file content only, not authorship, origin or trust.", "dim", {
		indent: 2,
	});
	if (current && record.status === "complete") {
		add(applyBlocker(record) ?? "Apply is a separate action (A) with its own confirmation.", "muted", { indent: 2 });
	}
}

/** Everything the inspector shows for one row, as sanitized paragraphs. */
function inspect(item: SkillDiagnosticItem): Para[] {
	const paras: Para[] = [];
	// Names, paths, provenance and model text are untrusted: strip terminal controls before any styling.
	const add: AddPara = (value, tone = "text", extra = {}) => {
		paras.push({ text: line(value), tone, ...extra });
	};
	const gap = (): void => {
		paras.push({ text: "", tone: "text" });
	};

	add(item.name, "accent", { strong: true });
	if (item.issues.length === 0) add("Clean: no conflicting or redundant copies.", "success");
	for (const issue of item.issues) add(`• ${ISSUE_TEXT[issue]}`, "warning");
	if (item.reason) add(`Selection: ${SELECTION_REASONS[item.reason]}`, "muted");
	gap();
	add("AI analysis", "text", { strong: true });
	if (!item.canAnalyze) {
		add(
			`Unavailable: ${item.unavailableReason ?? "No competing variants to compare."} Enter sends nothing to a model for this skill.`,
			"muted",
		);
	} else if (item.analysis?.status !== "running") {
		add(
			"Enter asks for consent, then analyzes these copies with AI. Browsing this list never contacts a model.",
			"muted",
		);
	}
	const current = item.analysis;
	const previous = item.lastAnalysis && item.lastAnalysis.id !== current?.id ? item.lastAnalysis : undefined;
	if (!current && !previous) add("No analysis yet.", "dim");
	if (current) describeRecord(current, "Current", add, true);
	if (current && previous) gap();
	if (previous) describeRecord(previous, current ? "Previous result" : "Result", add, false);

	gap();
	add(`Copies (${item.skills.length + item.duplicates.length})`, "text", { strong: true });
	const bare = item.skills.find(skill => skill.name === item.name);
	if (!bare && item.skills.length > 0) {
		add("No bare default is included; invoke a namespaced variant explicitly.", "muted");
	}
	for (const skill of item.skills) {
		add(skill === bare ? `Default: ${skill.name}` : `Variant: ${skill.name}`, "text", { strong: true });
		describeEntry(skill, add);
		if (skill !== bare && bare?.repository !== undefined && skill.repository === bare.repository) {
			add("Same origin as the default; skills.dedupeSameOrigin would hide this variant.", "muted", { indent: 2 });
		}
	}
	for (const duplicate of item.duplicates) {
		const origin = duplicate.match === "origin";
		add(`${origin ? "Same-origin variant" : "Redundant copy"}: ${duplicate.skill.name}`, "text", { strong: true });
		describeEntry(duplicate.skill, add);
		add(
			`${origin ? "Hidden in favor of" : "Identical to"}: ${duplicate.retained.name} (${shortenPath(duplicate.retained.filePath)})`,
			"muted",
			{ indent: 2 },
		);
	}
	if (item.skills.length + item.duplicates.length > 1) {
		add(
			"Invoke a variant with /skill:<name> or skill://<name>. Same names do not imply the same skill lineage; Origin is the source repository a plugin declares.",
			"dim",
		);
	}
	return paras;
}

function paint(para: Para, theme: ExtensionTheme): string {
	const body = para.strong ? theme.bold(para.text) : para.text;
	return para.tone === "text" ? body : theme.fg(para.tone, body);
}

/** Wrap paragraphs to `width`; wrapped rows keep their paragraph's indent behind a one-column gutter. */
function renderParas(paras: readonly Para[], width: number, theme: ExtensionTheme): string[] {
	const rows: string[] = [];
	for (const para of paras) {
		if (para.text === "") {
			rows.push("");
			continue;
		}
		const indent = (para.indent ?? 0) + 1;
		const pad = " ".repeat(indent);
		for (const wrapped of wrap(paint(para, theme), Math.max(1, width - indent))) rows.push(pad + wrapped);
	}
	return rows;
}

export class SkillDiagnosticsPanel implements ExtensionRows {
	readonly #ui: ExtensionUiHost;
	readonly #theme: ExtensionTheme;
	readonly #keybindings: KeybindingsManager;
	readonly #controller: SkillDiagnosticController;
	readonly #done: (result: SkillDiagnosticsPanelResult) => void;
	#unsubscribe: () => void;
	#items: readonly SkillDiagnosticItem[] = [];
	#entries: HubSidebarEntry[] = [];
	#selected: string | undefined;
	#selectedIndex = 0;
	#focus: "list" | "detail" = "list";
	#notice: SkillDiagnosticsPanelNotice | undefined;
	#closed = false;
	/** First sidebar row drawn; adjusted at render so the selection stays in view. */
	#listScroll = 0;
	/** Inspector rows scrolled past; clamped to the last full page at render. */
	#detailScroll = 0;
	/** Inspector length and page height as last rendered, for the scroll keys. */
	#detailLength = 0;
	#detailViewport = 1;

	constructor(
		ui: ExtensionUiHost,
		theme: ExtensionTheme,
		keybindings: KeybindingsManager,
		controller: SkillDiagnosticController,
		options: SkillDiagnosticsPanelOptions,
	) {
		this.#ui = ui;
		this.#theme = theme;
		this.#keybindings = keybindings;
		this.#controller = controller;
		this.#done = options.done;
		this.#selected = options.initialName;
		this.#notice = options.notice;
		this.#refresh();
		this.#unsubscribe = controller.subscribe(() => {
			if (this.#closed) return;
			this.#refresh();
			this.#touch();
		});
	}

	dispose(): void {
		this.#unsubscribeOnce();
	}

	render(width: number): readonly string[] {
		const theme = this.#theme;
		const contentRows = Math.max(1, this.#terminalRows() - 4);
		const geometry = hubGeometry(width, this.#entries, SIDEBAR_BOUNDS, BODY_MIN_WIDTH);
		this.#listScroll = Math.max(
			0,
			Math.min(this.#listScroll, Math.max(0, this.#entries.length - contentRows), this.#selectedIndex),
		);
		if (this.#selectedIndex >= this.#listScroll + contentRows) {
			this.#listScroll = this.#selectedIndex - contentRows + 1;
		}
		const sidebar = hubSidebarRows(
			theme,
			this.#entries,
			geometry.sidebar,
			contentRows,
			{ activeId: this.#selected ?? "", focused: this.#focus === "list", scroll: this.#listScroll },
			this.#sidebarStyle,
		);
		const body = this.#renderBody(geometry.body, contentRows);
		return hubFrameRows(theme, width, "Skill diagnostics", sidebar, body, this.#hint(), geometry.sidebar);
	}

	handleInput(data: string): void {
		if (this.#closed) return;
		this.#refresh();
		this.#notice = undefined;
		// The host hands over one key's raw bytes (or a bracketed paste, which
		// this panel ignores); decode to canonical key ids before matching.
		for (const event of decodeInput(data)) {
			if (this.#closed) break;
			if (event.type === "key" && event.key.kind !== "release") this.#handleKey(event.key.id);
		}
		this.#touch();
	}

	// ── Chrome ────────────────────────────────────────────────────────────────────────────────────

	#sidebarStyle = (entry: HubSidebarEntry, index: number): HubSidebarStyle => {
		const item = this.#items[index];
		if (!item) return { icon: " ", annotation: "" };
		const state = rowState(item, this.#theme);
		return {
			icon: this.#theme.fg(state.tone, state.icon),
			annotation: this.#theme.fg(state.tone, entry.annotation ?? ""),
			muted: !item.canAnalyze && !item.analysis && !item.lastAnalysis,
		};
	};

	#renderBody(width: number, rows: number): string[] {
		const head = this.#headLines(width);
		const item = this.#current();
		const detail = renderParas(item ? inspect(item) : EMPTY_PARAS, Math.max(1, width), this.#theme);
		const viewport = Math.max(1, rows - head.length - 1);
		this.#detailLength = detail.length;
		this.#detailViewport = viewport;
		this.#detailScroll = Math.max(0, Math.min(this.#detailScroll, Math.max(0, detail.length - viewport)));
		const lines = [...head, "", ...detail.slice(this.#detailScroll, this.#detailScroll + viewport)];
		while (lines.length < rows) lines.push("");
		return lines.slice(0, rows);
	}

	#summary(): string {
		const comparable = this.#items.filter(item => item.canAnalyze).length;
		const running = this.#items.filter(item => item.analysis?.status === "running").length;
		return `${this.#items.length} skill${this.#items.length === 1 ? "" : "s"} · ${comparable} comparable${running > 0 ? ` · ${running} analyzing` : ""}`;
	}

	#headLines(width: number): string[] {
		if (this.#notice) {
			const painted = this.#theme.fg(NOTICE_TONE[this.#notice.tone], ` ${line(this.#notice.text)}`);
			return wrap(painted, Math.max(1, width)).slice(0, MAX_NOTICE_LINES);
		}
		return [truncate(this.#theme.fg("muted", ` ${this.#summary()}`), width)];
	}

	#hint(): string {
		const { analyze, apply, cancel } = this.#actions();
		const analysis = this.#current()?.analysis;
		const up = actionKey("tui.select.up", this.#keybindings) || formatKeyHint("up");
		const down = actionKey("tui.select.down", this.#keybindings) || formatKeyHint("down");
		const close = actionKey("tui.select.cancel", this.#keybindings) || formatKeyHint("escape");
		const parts: (string | false)[] = [
			analyze &&
				`${formatKeyHint("enter")} ${analysis && analysis.status !== "prepared" ? "analyze again" : "analyze"}`,
			apply && `${formatKeyHint("a")} apply`,
			cancel && `${formatKeyHint("c")} cancel analysis`,
			`${up}/${down} select`,
			`${formatKeyHint("tab")} ${this.#focus === "list" ? "scroll details" : "back to list"}`,
			`${close} close`,
		];
		return parts.filter((part): part is string => part !== false).join(" · ");
	}

	// ── State ─────────────────────────────────────────────────────────────────────────────────────

	/** Re-read the controller; keep the selected row by name, else the nearest index. */
	#refresh(): void {
		// Comparable groups first; the sort is stable, so the controller's order holds within each group.
		const items = [...this.#controller.items()].sort((a, b) => Number(b.canAnalyze) - Number(a.canAnalyze));
		const found = items.findIndex(item => item.name === this.#selected);
		const index = found >= 0 ? found : Math.min(this.#selectedIndex, Math.max(0, items.length - 1));
		const name = items[index]?.name;
		if (name !== this.#selected) this.#detailScroll = 0;
		this.#items = items;
		this.#selectedIndex = index;
		this.#selected = name;
		this.#entries = items.map((item): HubSidebarEntry => {
			const word = rowState(item, this.#theme).word;
			// Pre-cut the label so the annotation always fits the widest sidebar.
			const room = Math.max(4, SIDEBAR_BOUNDS.max - 5 - visibleWidth(word));
			return { id: item.name, kind: "skill", label: truncate(line(item.name), room), annotation: word };
		});
	}

	#current(): SkillDiagnosticItem | undefined {
		return this.#items[this.#selectedIndex];
	}

	#actions(): { analyze: boolean; apply: boolean; cancel: boolean } {
		const item = this.#current();
		return {
			analyze: item?.canAnalyze === true && item.analysis?.status !== "running",
			apply: item !== undefined && "record" in applicability(item),
			cancel: item?.analysis?.status === "running",
		};
	}

	#touch(): void {
		this.#ui.requestRender();
	}

	#say(tone: SkillDiagnosticsPanelNotice["tone"], message: string): void {
		this.#notice = { tone, text: message };
	}

	#finish(result: SkillDiagnosticsPanelResult): void {
		if (this.#closed) return;
		this.#closed = true;
		// The host disposes the view on done, but never keep a finished panel subscribed to the session.
		this.#unsubscribeOnce();
		this.#done(result);
	}

	#unsubscribeOnce(): void {
		const unsubscribe = this.#unsubscribe;
		this.#unsubscribe = () => {};
		unsubscribe();
	}

	#terminalRows(): number {
		const rows = Math.floor(this.#ui.size().rows);
		return rows > 0 ? rows : 40;
	}

	// ── Keys and actions ──────────────────────────────────────────────────────────────────────────

	#handleKey(id: string): void {
		if (matchesSelectCancel(id, this.#keybindings)) {
			this.#finish({ action: "close", selected: this.#selected });
		} else if (id === "tab" || id === "shift+tab") {
			this.#focus = this.#focus === "list" ? "detail" : "list";
		} else if (id === "enter" || selectKeyId(id, this.#keybindings) === "enter") {
			this.#analyze();
		} else if (isLetter(id, "a")) {
			this.#apply();
		} else if (isLetter(id, "c")) {
			this.#cancelRunning();
		} else if (this.#focus === "detail") {
			this.#scrollDetail(id);
		} else {
			this.#navigate(id);
		}
	}

	/** Enter: ask the host to prepare and confirm an analysis. Rows with nothing to compare explain why instead. */
	#analyze(): void {
		const item = this.#current();
		if (!item) return;
		if (!item.canAnalyze) {
			this.#say(
				"info",
				`Nothing to analyze: ${item.unavailableReason ?? "No competing variants to compare."} No model is called.`,
			);
			return;
		}
		if (item.analysis?.status === "running") {
			this.#say("info", "An analysis is already running for this skill. Press C to cancel it.");
			return;
		}
		// A plan prepared elsewhere (an RPC client) is consented to and started as is, not prepared again.
		const prepared = item.analysis?.status === "prepared" ? item.analysis : undefined;
		this.#finish({ action: "analyze", selected: item.name, prepared });
	}

	/** A: ask the host to confirm and apply the completed recommendation. */
	#apply(): void {
		const item = this.#current();
		if (!item) return;
		const found = applicability(item);
		if ("reason" in found) {
			this.#say("info", found.reason);
			return;
		}
		this.#finish({ action: "apply", selected: item.name, record: found.record });
	}

	/** C: stop the selected row's running analysis. Needs no consent: it only withdraws work. */
	#cancelRunning(): void {
		const running = this.#current()?.analysis;
		if (running?.status !== "running") {
			this.#say("info", "No analysis is running for this skill.");
			return;
		}
		try {
			this.#controller.cancel(running.id);
			this.#say("info", "Analysis cancelled.");
		} catch (error) {
			this.#say("error", error instanceof Error ? error.message : String(error));
		}
		this.#refresh();
	}

	// ── Navigation ────────────────────────────────────────────────────────────────────────────────

	#navigate(id: string): void {
		const page = Math.max(1, this.#terminalRows() - 8);
		const key = selectKeyId(id, this.#keybindings);
		if (key === "up") this.#select(this.#selectedIndex - 1);
		else if (key === "down") this.#select(this.#selectedIndex + 1);
		else if (key === "pageUp") this.#select(this.#selectedIndex - page);
		else if (key === "pageDown") this.#select(this.#selectedIndex + page);
		else if (id === "home") this.#select(0);
		else if (id === "end") this.#select(this.#items.length - 1);
	}

	#select(index: number): void {
		const next = Math.max(0, Math.min(this.#items.length - 1, index));
		const item = this.#items[next];
		if (!item || next === this.#selectedIndex) return;
		this.#selectedIndex = next;
		this.#selected = item.name;
		this.#detailScroll = 0;
	}

	/** Detail focus: the arrow, page, Home and End keys scroll the inspector in place. */
	#scrollDetail(id: string): void {
		const key = selectKeyId(id, this.#keybindings);
		if (key === "up") this.#detailScroll -= 1;
		else if (key === "down") this.#detailScroll += 1;
		else if (key === "pageUp") this.#detailScroll -= this.#detailViewport;
		else if (key === "pageDown") this.#detailScroll += this.#detailViewport;
		else if (id === "home") this.#detailScroll = 0;
		else if (id === "end") this.#detailScroll = this.#detailLength;
		else return;
		this.#detailScroll = Math.max(0, this.#detailScroll);
	}
}
