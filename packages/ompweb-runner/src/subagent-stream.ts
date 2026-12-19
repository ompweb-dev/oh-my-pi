/**
 * Bandwidth limits for the `subagent_event` frames the roster forwards to the host.
 *
 * With `set_subagent_subscription level: "events"` every event of every child session is
 * mirrored to the host, and `message_update` carries the whole partial message (twice:
 * `message` and `assistantMessageEvent.partial`), so the bytes per child grow quadratically
 * with the reply length. A host that stops reading (backpressure) then backs those frames up
 * in this process until it runs out of memory (ompweb issue #617). The only host consumer
 * reads the child's id (a transcript revision tick) and the one-line activity label derived
 * from `tool_execution_start` / assistant `message_end` / `notice`; the transcript itself is
 * paged from disk, never from these frames. So the inner event is slimmed to those fields
 * before it is sent, and the streaming-only types that carry no label are rate-limited per
 * child (see {@link SUBAGENT_NOISY_EVENT_INTERVAL_MS}).
 *
 * This mirrors ompweb's `lib/subagent-stream.ts`, which re-slims idempotently downstream;
 * anything that changes what the host's transcript view shows must be added here and there.
 */
import { isRecord } from "@oh-my-pi/pi-utils";

/** Streaming-only child events (no activity label) tick a child's revision at most this often. */
export const SUBAGENT_NOISY_EVENT_INTERVAL_MS = 1000;
/** Same cut the host applies to an activity label. */
const LABEL_MAX = 140;
const ARG_KEYS_MAX = 3;

/** Child events that stream continuously and carry no activity label. */
const NOISY_EVENTS: Record<string, true> = {
	message_update: true,
	tool_stream_update: true,
	tool_execution_update: true,
};

export function isNoisySubagentEventType(type: unknown): boolean {
	return typeof type === "string" && NOISY_EVENTS[type] === true;
}

const asString = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

/** The child event reduced to what the host's activity label reads; anything else is just its type. */
export function slimSubagentInnerEvent(event: unknown): Record<string, unknown> {
	if (!isRecord(event)) return { type: "unknown" };
	const type = asString(event.type) ?? "unknown";
	switch (type) {
		case "tool_execution_start": {
			const slim: Record<string, unknown> = { type };
			const toolName = asString(event.toolName);
			if (toolName !== undefined) slim.toolName = toolName;
			const intent = asString(event.intent);
			// Deliberate deviation from ompweb's copy, which keeps `intent` whole: bounding every
			// forwarded field is the point of slimming here, and the label is cut to this length anyway.
			if (intent !== undefined) slim.intent = intent.slice(0, LABEL_MAX);
			if (isRecord(event.args)) {
				const args: Record<string, null> = {};
				for (const key of Object.keys(event.args).slice(0, ARG_KEYS_MAX)) args[key] = null;
				slim.args = args;
			}
			return slim;
		}
		case "message_end": {
			const message = isRecord(event.message) ? event.message : null;
			if (!message || message.role !== "assistant") return { type };
			const content = message.content;
			const text =
				typeof content === "string"
					? content
					: Array.isArray(content)
						? content
								.filter(
									(block): block is { type: "text"; text?: unknown } =>
										isRecord(block) && block.type === "text",
								)
								.map(block => (typeof block.text === "string" ? block.text : ""))
								.join("\n")
						: "";
			const label = text.trim().slice(0, LABEL_MAX);
			return label ? { type, message: { role: "assistant", content: [{ type: "text", text: label }] } } : { type };
		}
		case "notice": {
			const message = asString(event.message);
			return message ? { type, message: message.slice(0, LABEL_MAX) } : { type };
		}
		default:
			return { type };
	}
}
