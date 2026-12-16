import { describe, expect, test, vi } from "bun:test";
import { Effort } from "@oh-my-pi/pi-ai";
import { Settings } from "@oh-my-pi/pi-coding-agent/config/settings";
import { parseAgentFields } from "@oh-my-pi/pi-coding-agent/discovery/helpers";
import { resolveBuiltinToolPlan, type ToolSession } from "@oh-my-pi/pi-coding-agent/tools";
import { AUTO_THINKING } from "@oh-my-pi/pi-coding-agent/thinking/levels";
import { logger } from "@oh-my-pi/pi-utils";

const parse = (fields: Record<string, unknown>) => parseAgentFields({ name: "agent", description: "desc", ...fields });

describe("parseAgentFields", () => {
	test.each(["main", " Main ", "sub", " Sub "])("rejects the reserved agent name %p", name => {
		expect(parseAgentFields({ name, description: "desc" })).toBeNull();
	});

	test.each<[string, Record<string, unknown>, unknown]>([
		["blocking", { blocking: true }, true],
		["blocking", { blocking: "false" }, false],
		["blocking", { blocking: "sometimes" }, undefined],
		["thinkingLevel", { thinking: "medium" }, Effort.Medium],
		["thinkingLevel", { thinking: "minimal", thinkingLevel: Effort.High }, Effort.High],
		["thinkingLevel", { thinkingLevel: "auto" }, AUTO_THINKING],
		["thinkingLevel", { thinkingLevel: "turbo" }, undefined],
		["tools", {}, undefined],
		["tools", { tools: null }, undefined],
		["tools", { tools: [] }, []],
		// Malformed declarations become an empty built-in allowlist, never the defaults.
		["tools", { tools: "" }, []],
		["tools", { tools: 42 }, []],
		["tools", { tools: [1, 2] }, []],
		["tools", { tools: [1, "Read", true, "Search"] }, ["read", "grep"]],
		["tools", { tools: ["Find", "Glob", "Search", "Grep"] }, ["find", "glob", "grep"]],
		// `mcp`: absent/`*`/`true` inherit every server; `none`/`false`/`[]` none; malformed grants none, never all.
		["mcp", {}, undefined],
		["mcp", { mcp: "*" }, undefined],
		["mcp", { mcp: true }, undefined],
		["mcp", { mcp: "none" }, []],
		["mcp", { mcp: false }, []],
		["mcp", { mcp: [] }, []],
		["mcp", { mcp: null }, []],
		["mcp", { mcp: 42 }, []],
		["mcp", { mcp: "jira, github" }, ["jira", "github"]],
		["mcp", { mcp: [" jira ", 1, "github"] }, ["jira", "github"]],
		["autoloadSkills", { autoloadSkills: ["skill-a", "skill-b"] }, ["skill-a", "skill-b"]],
		["autoloadSkills", { autoloadSkills: "skill-a, skill-b" }, ["skill-a", "skill-b"]],
		["autoloadSkills", { autoloadSkills: [] }, undefined],
		["autoloadSkills", {}, undefined],
		// Only an absent or null `skills` inherits every parent skill; any other declaration is an allowlist.
		["skills", {}, undefined],
		["skills", { skills: null }, undefined],
		["skills", { skills: [] }, []],
		["skills", { skills: "" }, []],
		["skills", { skills: 42 }, []],
		["skills", { skills: [" review-* ", 1, "lint"] }, ["review-*", "lint"]],
		["skills", { skills: "review-*, lint" }, ["review-*", "lint"]],
		["readSummarize", { readSummarize: false }, false],
		["readSummarize", { readSummarize: true }, true],
		["readSummarize", { readSummarize: "false" }, false],
		["readSummarize", { readSummarize: "nope" }, undefined],
		["readSummarize", {}, undefined],
		["memory", { memory: false }, false],
		["memory", { memory: "false" }, false],
		["memory", {}, undefined],
		["prewalk", { prewalk: true }, true],
		["prewalk", { prewalk: "false" }, false],
		["prewalk", { prewalk: " @smol " }, "@smol"],
		["prewalk", { prewalk: "openai/gpt-5-mini" }, "openai/gpt-5-mini"],
		["prewalk", { prewalk: "  " }, undefined],
		["prewalk", {}, undefined],
		["advisor", { advisor: false }, false],
		["advisor", { advisor: "true" }, true],
		["advisor", { advisor: " moonshot/k3 " }, "moonshot/k3"],
		["advisor", { advisor: "@smol:high" }, "@smol:high"],
		["advisor", { advisor: "  " }, undefined],
		["advisor", {}, undefined],
	])("%s from %j → %j", (key, fields, expected) => {
		const parsed = parse(fields);
		if (!parsed) throw new Error("agent fields did not parse");
		expect(parsed[key as keyof typeof parsed]).toEqual(expected);
	});

	test("gives a malformed tools declaration only the required child yield tool, not default built-ins", async () => {
		const plan = await resolveBuiltinToolPlan(
			{
				cwd: "/tmp",
				hasUI: false,
				getSessionFile: () => null,
				getSessionSpawns: () => "",
				settings: Settings.isolated(),
				taskDepth: 1,
				requireYieldTool: true,
				enableLsp: false,
				skipPythonPreflight: true,
			},
			parse({ tools: 42 })?.tools,
		);
		expect(plan.names).toEqual(["yield"]);
	});

	test("maps legacy search alias to grep and keeps find canonical", () => {
		const fields = parseAgentFields({
			name: "reviewer",
			description: "desc",
			tools: ["Find", "Glob", "Search", "Grep"],
		});

		expect(fields?.tools).toEqual(["find", "glob", "grep"]);
	});

	test("parses autoloadSkills from array frontmatter", () => {
		const fields = parseAgentFields({
			name: "oracle",
			description: "desc",
			autoloadSkills: ["user-created-skill-a", "user-created-skill-b"],
		});

		expect(fields).toBeDefined();
		expect(fields?.autoloadSkills).toEqual(["user-created-skill-a", "user-created-skill-b"]);
	});

	test("parses autoloadSkills from CSV string", () => {
		const fields = parseAgentFields({
			name: "oracle",
			description: "desc",
			autoloadSkills: "user-created-skill-a, user-created-skill-b",
		});

		expect(fields).toBeDefined();
		expect(fields?.autoloadSkills).toEqual(["user-created-skill-a", "user-created-skill-b"]);
	});

	test("returns undefined autoloadSkills when field absent", () => {
		const fields = parseAgentFields({
			name: "oracle",
			description: "desc",
		});

		expect(fields).toBeDefined();
		expect(fields?.autoloadSkills).toBeUndefined();
	});

	test("returns undefined autoloadSkills for empty array", () => {
		const fields = parseAgentFields({
			name: "oracle",
			description: "desc",
			autoloadSkills: [],
		});

		expect(fields).toBeDefined();
		expect(fields?.autoloadSkills).toBeUndefined();
	});

	test("parses skills allowlist from array frontmatter", () => {
		const fields = parseAgentFields({
			name: "worker",
			description: "desc",
			skills: ["alpha", "beta-*"],
		});

		expect(fields).toBeDefined();
		expect(fields?.skills).toEqual(["alpha", "beta-*"]);
	});

	test("parses skills allowlist from CSV string", () => {
		const fields = parseAgentFields({
			name: "worker",
			description: "desc",
			skills: "alpha, beta-*",
		});

		expect(fields).toBeDefined();
		expect(fields?.skills).toEqual(["alpha", "beta-*"]);
	});

	test("keeps empty skills allowlist as an empty array", () => {
		const fields = parseAgentFields({
			name: "worker",
			description: "desc",
			skills: [],
		});

		expect(fields).toBeDefined();
		expect(fields?.skills).toEqual([]);
	});

	test("treats skills none as an empty allowlist", () => {
		const fields = parseAgentFields({
			name: "worker",
			description: "desc",
			skills: "none",
		});

		expect(fields).toBeDefined();
		expect(fields?.skills).toEqual([]);
	});

	test("treats padded and cased none as the empty-allowlist sentinel", () => {
		// The sentinel trims and case-folds: " none ", "None", and "NONE" all
		// list nothing, like the exact "none".
		for (const sentinel of [" none ", "None", "NONE"]) {
			expect(parseAgentFields({ name: "worker", description: "desc", skills: sentinel })?.skills).toEqual([]);
		}
	});
	test("returns undefined skills when field absent", () => {
		const fields = parseAgentFields({
			name: "worker",
			description: "desc",
		});

		expect(fields).toBeDefined();
		expect(fields?.skills).toBeUndefined();
	});

	test("treats a blank skills value as an empty allowlist", () => {
		// Only an absent or null field inherits every parent skill. A present
		// but blank declaration is an allowlist with no usable names, so it
		// lists nothing — the fail-closed reading `tools`/`mcp` already use,
		// rather than silently granting every skill.
		for (const blank of ["", "   ", ["", "  "]]) {
			expect(parseAgentFields({ name: "worker", description: "desc", skills: blank })?.skills).toEqual([]);
		}
		// A CSV that pairs the sentinel with a real name is a name list, not the
		// sentinel: only an exact `"none"` lists nothing.
		expect(parseAgentFields({ name: "worker", description: "desc", skills: "none, git-*" })?.skills).toEqual([
			"none",
			"git-*",
		]);
	});

	test("keeps brace expansions whole in the visibility fields' CSV form", () => {
		// Commas inside `{...}` do not split: `"{alpha,beta}"` is one glob,
		// matching both names.
		expect(parseAgentFields({ name: "worker", description: "desc", skills: "{alpha,beta}" })?.skills).toEqual([
			"{alpha,beta}",
		]);
		expect(
			parseAgentFields({ name: "worker", description: "desc", hideSkills: "{alpha,beta}, gamma" })?.hideSkills,
		).toEqual(["{alpha,beta}", "gamma"]);
		expect(
			parseAgentFields({ name: "worker", description: "desc", unhideSkills: "delta, {eps,zeta}" })?.unhideSkills,
		).toEqual(["delta", "{eps,zeta}"]);
	});

	test("treats blank hideSkills/unhideSkills values as absent", () => {
		for (const blank of ["", "   ", ["", "  "]]) {
			expect(
				parseAgentFields({ name: "worker", description: "desc", hideSkills: blank })?.hideSkills,
			).toBeUndefined();
			expect(
				parseAgentFields({ name: "worker", description: "desc", unhideSkills: blank })?.unhideSkills,
			).toBeUndefined();
		}
	});

	test("parses hideSkills and unhideSkills from frontmatter", () => {
		const fields = parseAgentFields({
			name: "worker",
			description: "desc",
			hideSkills: ["internal-*"],
			unhideSkills: ["internal-tools"],
		});

		expect(fields).toBeDefined();
		expect(fields?.hideSkills).toEqual(["internal-*"]);
		expect(fields?.unhideSkills).toEqual(["internal-tools"]);
	});

	test("treats array-form none as a literal skill name, not the sentinel", () => {
		// Only the exact string "none" lists nothing; ["none"] is one glob.
		expect(parseAgentFields({ name: "worker", description: "desc", skills: ["none"] })?.skills).toEqual(["none"]);
	});

	test("keeps an unclosed brace group whole in the visibility CSV form", () => {
		// splitGlobCSV suppresses splitting once a group opens without
		// closing, so the malformed pattern stays one glob.
		expect(parseAgentFields({ name: "worker", description: "desc", skills: "{alpha, beta" })?.skills).toEqual([
			"{alpha, beta",
		]);
	});

	test("treats wrong-typed visibility values as an empty skills allowlist and absent hide/unhide", () => {
		// Numbers, objects, and arrays without strings are never meaningful
		// glob lists. For the `skills` allowlist they fail closed (list
		// nothing, with a warning); `hideSkills`/`unhideSkills` are not
		// allowlists, so they still read as absent.
		const warnSpy = vi.spyOn(logger, "warn").mockImplementation(() => {});
		try {
			for (const bad of [5, true, { globs: "*" }, [123], [null]]) {
				warnSpy.mockClear();
				expect(parseAgentFields({ name: "worker", description: "desc", skills: bad })?.skills).toEqual([]);
				expect(warnSpy).toHaveBeenCalledWith(
					expect.stringContaining("skills declaration is not a string or string array"),
					expect.objectContaining({ agent: "worker" }),
				);
				expect(
					parseAgentFields({ name: "worker", description: "desc", hideSkills: bad })?.hideSkills,
				).toBeUndefined();
				expect(
					parseAgentFields({ name: "worker", description: "desc", unhideSkills: bad })?.unhideSkills,
				).toBeUndefined();
			}
		} finally {
			warnSpy.mockRestore();
		}
	});

	test("parses readSummarize from boolean frontmatter", () => {
		expect(parseAgentFields({ name: "scout", description: "desc", readSummarize: false })?.readSummarize).toBe(false);
		expect(parseAgentFields({ name: "scout", description: "desc", readSummarize: true })?.readSummarize).toBe(true);
	});

	test("parses readSummarize from string frontmatter", () => {
		expect(parseAgentFields({ name: "scout", description: "desc", readSummarize: "false" })?.readSummarize).toBe(
			false,
		);
	});

	test("ignores invalid readSummarize values", () => {
		expect(
			parseAgentFields({ name: "scout", description: "desc", readSummarize: "nope" })?.readSummarize,
		).toBeUndefined();
	});

	test("returns undefined readSummarize when field absent", () => {
		expect(parseAgentFields({ name: "scout", description: "desc" })?.readSummarize).toBeUndefined();
	});
	test("parses prewalk from boolean frontmatter", () => {
		expect(parseAgentFields({ name: "worker", description: "desc", prewalk: true })?.prewalk).toBe(true);
		expect(parseAgentFields({ name: "worker", description: "desc", prewalk: false })?.prewalk).toBe(false);
	});

	test("parses prewalk boolean strings as booleans", () => {
		expect(parseAgentFields({ name: "worker", description: "desc", prewalk: "true" })?.prewalk).toBe(true);
		expect(parseAgentFields({ name: "worker", description: "desc", prewalk: "false" })?.prewalk).toBe(false);
	});

	test("parses prewalk model pattern strings", () => {
		expect(parseAgentFields({ name: "worker", description: "desc", prewalk: " @smol " })?.prewalk).toBe("@smol");
		expect(parseAgentFields({ name: "worker", description: "desc", prewalk: "openai/gpt-5-mini" })?.prewalk).toBe(
			"openai/gpt-5-mini",
		);
	});

	test("ignores empty and absent prewalk values", () => {
		expect(parseAgentFields({ name: "worker", description: "desc", prewalk: "  " })?.prewalk).toBeUndefined();
		expect(parseAgentFields({ name: "worker", description: "desc" })?.prewalk).toBeUndefined();
	});
	test("parses advisor from boolean frontmatter and boolean strings", () => {
		expect(parseAgentFields({ name: "worker", description: "desc", advisor: true })?.advisor).toBe(true);
		expect(parseAgentFields({ name: "worker", description: "desc", advisor: false })?.advisor).toBe(false);
		expect(parseAgentFields({ name: "worker", description: "desc", advisor: "true" })?.advisor).toBe(true);
		expect(parseAgentFields({ name: "worker", description: "desc", advisor: "false" })?.advisor).toBe(false);
	});

	test("parses advisor model pattern strings and ignores empty/absent values", () => {
		expect(parseAgentFields({ name: "worker", description: "desc", advisor: " moonshot/k3 " })?.advisor).toBe(
			"moonshot/k3",
		);
		expect(parseAgentFields({ name: "worker", description: "desc", advisor: "@smol:high" })?.advisor).toBe(
			"@smol:high",
		);
		expect(parseAgentFields({ name: "worker", description: "desc", advisor: "  " })?.advisor).toBeUndefined();
		expect(parseAgentFields({ name: "worker", description: "desc" })?.advisor).toBeUndefined();
	});
});
