import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { TASK_SUBAGENT_EVENT_CHANNEL, TASK_SUBAGENT_LIFECYCLE_CHANNEL } from "@oh-my-pi/pi-coding-agent/task";
import { EventBus } from "@oh-my-pi/pi-coding-agent/utils/event-bus";
import { agentsCommands, watchSubagents } from "../src/commands/agents";
import type { CommandContext } from "../src/commands/types";
import { slimSubagentInnerEvent, SUBAGENT_NOISY_EVENT_INTERVAL_MS } from "../src/subagent-stream";

type Frame = { t: string } & Record<string, unknown>;
type InnerEvent = { type: string } & Record<string, unknown>;

let dispose: (() => void) | undefined;
let nowSpy: ReturnType<typeof spyOn> | undefined;

afterEach(() => {
	dispose?.();
	dispose = undefined;
	nowSpy?.mockRestore();
	nowSpy = undefined;
});

/** A roster on a fake bus, with only the session fields the roster reads. */
function roster() {
	const bus = new EventBus();
	const frames: Frame[] = [];
	const session = { sessionId: "session-1" };
	const ctx = { session, send: (frame: Frame) => frames.push(frame) } as unknown as CommandContext;
	dispose = watchSubagents(ctx, bus);
	const setLevel = (level: string) => agentsCommands.set_subagent_subscription(ctx, { level });
	const emitEvent = (id: string, event: Record<string, unknown>) =>
		bus.emit(TASK_SUBAGENT_EVENT_CHANNEL, { id, event });
	const events = () =>
		frames
			.filter(frame => frame.t === "subagent_event")
			.map(frame => frame.payload as { id: string; event: InnerEvent });
	return { bus, frames, session, setLevel, emitEvent, events };
}

describe("subagent_event forwarding", () => {
	it("slims a huge message_update to its type instead of forwarding the partial (#617)", async () => {
		const { setLevel, emitEvent, frames, events } = roster();
		await setLevel("events");
		const partial = { role: "assistant", content: [{ type: "text", text: "x".repeat(137_000) }] };
		emitEvent("child-1", {
			type: "message_update",
			message: partial,
			assistantMessageEvent: { type: "text_delta", delta: "x", partial },
		});
		expect(events()).toEqual([{ id: "child-1", event: { type: "message_update" } }]);
		expect(JSON.stringify(frames[0]).length).toBeLessThan(500);
	});

	it("rate-limits noisy events per child, dropping the burst and passing the next past the interval", async () => {
		const { setLevel, emitEvent, events } = roster();
		await setLevel("events");
		let now = 1_000_000;
		nowSpy = spyOn(Date, "now").mockImplementation(() => now);
		for (let i = 0; i < 5; i++)
			emitEvent("child-1", { type: "tool_execution_update", partialResult: "y".repeat(1000) });
		emitEvent("child-2", { type: "tool_execution_update" });
		expect(events().map(payload => payload.id)).toEqual(["child-1", "child-2"]);
		now += SUBAGENT_NOISY_EVENT_INTERVAL_MS - 1;
		emitEvent("child-1", { type: "message_update" });
		expect(events()).toHaveLength(2);
		now += 1;
		emitEvent("child-1", { type: "message_update" });
		expect(events().map(payload => payload.event.type)).toEqual([
			"tool_execution_update",
			"tool_execution_update",
			"message_update",
		]);
	});

	it("keeps the tool_execution_start label fields, capped, and does not rate-limit them", async () => {
		const { setLevel, emitEvent, events } = roster();
		await setLevel("events");
		const start = {
			type: "tool_execution_start",
			toolCallId: "call-1",
			toolName: "bash",
			intent: "i".repeat(500),
			args: { command: "ls", cwd: "/tmp", timeout: 5, env: {}, shell: "sh" },
		};
		emitEvent("child-1", start);
		emitEvent("child-1", start);
		emitEvent("child-1", start);
		expect(events()).toHaveLength(3);
		expect(events()[0]?.event).toEqual({
			type: "tool_execution_start",
			toolName: "bash",
			intent: "i".repeat(140),
			args: { command: null, cwd: null, timeout: null },
		});
	});

	it("caps assistant message_end text and notice messages at the label length", async () => {
		const { setLevel, emitEvent, events } = roster();
		await setLevel("events");
		emitEvent("child-1", {
			type: "message_end",
			message: { role: "assistant", content: [{ type: "text", text: `  ${"a".repeat(500)}` }] },
		});
		emitEvent("child-1", { type: "message_end", message: { role: "user", content: "u".repeat(500) } });
		emitEvent("child-1", { type: "notice", level: "warning", message: "n".repeat(500) });
		expect(events().map(payload => payload.event)).toEqual([
			{ type: "message_end", message: { role: "assistant", content: [{ type: "text", text: "a".repeat(140) }] } },
			{ type: "message_end" },
			{ type: "notice", message: "n".repeat(140) },
		]);
	});

	it("forwards nothing below the events level", async () => {
		const { setLevel, emitEvent, events } = roster();
		emitEvent("child-1", { type: "tool_execution_start", toolName: "bash" });
		await setLevel("progress");
		emitEvent("child-1", { type: "tool_execution_start", toolName: "bash" });
		expect(events()).toEqual([]);
		await setLevel("events");
		emitEvent("child-1", { type: "tool_execution_start", toolName: "bash" });
		expect(events()).toHaveLength(1);
	});

	it("drops events from a previous session's subagents", async () => {
		const { bus, session, setLevel, emitEvent, events } = roster();
		bus.emit(TASK_SUBAGENT_LIFECYCLE_CHANNEL, {
			id: "child-1",
			index: 0,
			agent: "task",
			agentSource: "builtin",
			status: "started",
		});
		// A new session clears the roster and marks the old ids stale.
		session.sessionId = "session-2";
		await setLevel("events");
		emitEvent("child-1", { type: "tool_execution_start", toolName: "bash" });
		emitEvent("child-2", { type: "tool_execution_start", toolName: "bash" });
		expect(events().map(payload => payload.id)).toEqual(["child-2"]);
	});

	it("slims non-record and unknown events to a bare type", () => {
		expect(slimSubagentInnerEvent(null)).toEqual({ type: "unknown" });
		expect(slimSubagentInnerEvent("message_update")).toEqual({ type: "unknown" });
		expect(slimSubagentInnerEvent({ type: "agent_end", messages: ["x".repeat(1000)] })).toEqual({
			type: "agent_end",
		});
	});
});
