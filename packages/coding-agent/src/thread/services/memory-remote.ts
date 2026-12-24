/**
 * Worker-side proxies of the main thread's memory objects. A subagent alias built on a
 * worker reads its parent through these, so retains, recalls, bank confirmations, and
 * Mnemopi writes land in main's live client, bank set, and SQLite banks.
 */
import type { HindsightBankSet } from "../../hindsight/bank";
import type { HindsightClientApi } from "../../hindsight/client";
import type { HindsightSessionStateApi } from "../../hindsight/state";
import type { MnemopiBackendConfig } from "../../mnemopi/config";
import type {
	MnemopiBankStats,
	MnemopiBankTarget,
	MnemopiConsolidateOptions,
	MnemopiMemoryEditOperation,
	MnemopiMemoryEditOptions,
	MnemopiMemoryEditResult,
	MnemopiRememberInput,
	MnemopiRememberOptions,
	MnemopiScopedMemoryHit,
	MnemopiSessionStateApi,
} from "../../mnemopi/state";
import type { MnemosyneOssSessionStateApi, MnemosyneOssWorkerLike } from "../../mnemosyne-oss/state";
import type { RecallResult } from "@oh-my-pi/pi-mnemopi";
import { remoteClass, type RemoteObject } from "../rpc";
import type {
	HindsightClientProtocol,
	HindsightSessionStateProtocol,
	MnemopiSessionStateProtocol,
	MnemosyneOssSessionStateProtocol,
} from "./memory-protocol";

/** Main's Hindsight client, as seen from a worker; every request runs on main. */
export class RemoteHindsightClient
	extends remoteClass<HindsightClientProtocol>()({
		retain: "call",
		retainBatch: "call",
		recall: "call",
		reflect: "call",
		createBank: "call",
		listMemories: "call",
		listDocuments: "call",
		getDocument: "call",
		updateDocument: "call",
		deleteDocument: "call",
		getOperation: "call",
		listMentalModels: "call",
		getMentalModel: "call",
		createMentalModel: "call",
		refreshMentalModel: "call",
		deleteMentalModel: "call",
		getMentalModelHistory: "call",
	})
	implements HindsightClientApi {}

/** Main's confirmed-bank set of one parent state; each operation runs synchronously on main's `Set`. */
export class RemoteHindsightBankSet
	extends remoteClass<HindsightSessionStateProtocol>()({ size: "get", has: "callSync", delete: "callSync" }, "banks.")
	implements HindsightBankSet
{
	readonly #remote: RemoteObject<HindsightSessionStateProtocol>;

	constructor(remote: RemoteObject<HindsightSessionStateProtocol>) {
		super(remote);
		this.#remote = remote;
	}

	add(bankId: string): this {
		this.#remote.callSync("banks.add", bankId);
		return this;
	}

	[Symbol.iterator](): Iterator<string> {
		return this.#remote.callSync("banks.list")[Symbol.iterator]();
	}
}

/** A main-thread parent Hindsight state, as seen from a worker; fields read main's current values. */
export class RemoteHindsightSessionState
	extends remoteClass<HindsightSessionStateProtocol>()({
		client: "get",
		bankId: "get",
		retainTags: "get",
		recallTags: "get",
		recallTagsMatch: "get",
		config: "get",
		lastRecallSnippet: "get",
		mentalModelsSnippet: "get",
	})
	implements HindsightSessionStateApi
{
	readonly banksSet: RemoteHindsightBankSet;

	constructor(remote: RemoteObject<HindsightSessionStateProtocol>) {
		super(remote);
		this.banksSet = new RemoteHindsightBankSet(remote);
	}
}

/** A main-thread parent Mnemopi state, as seen from a worker; every bank operation runs on main's banks. */
export class RemoteMnemopiSessionState implements MnemopiSessionStateApi {
	readonly #remote: RemoteObject<MnemopiSessionStateProtocol>;

	constructor(remote: RemoteObject<MnemopiSessionStateProtocol>) {
		this.#remote = remote;
	}

	get sessionId(): string {
		return this.#remote.callSync("sessionId");
	}

	get config(): MnemopiBackendConfig {
		return this.#remote.callSync("config");
	}

	get hasRecalledForFirstTurn(): boolean {
		return this.#remote.callSync("hasRecalledForFirstTurn");
	}

	get lastRecallSnippet(): string | undefined {
		return this.#remote.callSync("lastRecallSnippet");
	}

	get aliasOf(): MnemopiSessionStateApi | undefined {
		return this.#remote.callSync("aliasOf");
	}

	getScopedRetainTarget(): MnemopiBankTarget {
		return this.#remote.callSync("getScopedRetainTarget");
	}

	getScopedRecallTargets(): readonly MnemopiBankTarget[] {
		return this.#remote.callSync("getScopedRecallTargets");
	}

	getGlobalRetainTarget(): MnemopiBankTarget {
		return this.#remote.callSync("getGlobalRetainTarget");
	}

	getScopedMemory(id: string): Promise<MnemopiScopedMemoryHit | null> {
		return this.#remote.call("getScopedMemory", id);
	}

	editScopedMemory(
		op: MnemopiMemoryEditOperation,
		id: string,
		options?: MnemopiMemoryEditOptions,
	): Promise<MnemopiMemoryEditResult> {
		return this.#remote.call("editScopedMemory", op, id, options);
	}

	collectScopedRecallResults(query: string): Promise<RecallResult[]> {
		return this.#remote.call("collectScopedRecallResults", query);
	}

	recallResultsScoped(query: string): Promise<RecallResult[]> {
		return this.#remote.call("collectScopedRecallResults", query);
	}

	formatScopedRecallContext(
		results: readonly RecallResult[],
		format?: "bullet" | "json",
	): Promise<string | undefined> {
		return this.#remote.call("formatScopedRecallContext", results, format);
	}

	rememberScoped(
		memory: MnemopiRememberInput,
		options?: MnemopiRememberOptions,
		target?: MnemopiBankTarget,
	): Promise<string> {
		return this.#remote.call("rememberScoped", memory, options, target);
	}

	getScopedStats(): Promise<MnemopiBankStats[]> {
		return this.#remote.call("getScopedStats");
	}

	consolidate(options?: MnemopiConsolidateOptions): Promise<void> {
		return this.#remote.call("consolidate", options);
	}
}

/** Main's Mnemosyne state; aliases never start or own another Python worker. */
export class RemoteMnemosyneOssSessionState implements MnemosyneOssSessionStateApi {
	readonly #remote: RemoteObject<MnemosyneOssSessionStateProtocol>;
	readonly worker: MnemosyneOssWorkerLike;

	constructor(remote: RemoteObject<MnemosyneOssSessionStateProtocol>) {
		this.#remote = remote;
		this.worker = {
			request: <T>(...args: Parameters<MnemosyneOssWorkerLike["request"]>) =>
				remote.call("workerRequest", ...args) as Promise<T>,
			shutdown: () => remote.call("workerShutdown"),
		};
	}

	get config() {
		return this.#remote.callSync("config");
	}
	get aliasOf(): MnemosyneOssSessionStateApi | undefined {
		return this.#remote.callSync("aliasOf");
	}
	get lastRecallSnippet() {
		return this.#remote.callSync("lastRecallSnippet");
	}
	get lastRecallAt() {
		return this.#remote.callSync("lastRecallAt");
	}
	set lastRecallAt(value: string | undefined) {
		this.#remote.callSync("setLastRecallAt", value);
	}
	get lastWriteAt() {
		return this.#remote.callSync("lastWriteAt");
	}
	set lastWriteAt(value: string | undefined) {
		this.#remote.callSync("setLastWriteAt", value);
	}
	recall(...args: Parameters<MnemosyneOssSessionStateApi["recall"]>) {
		return this.#remote.call("recall", ...args);
	}
	remember(...args: Parameters<MnemosyneOssSessionStateApi["remember"]>) {
		return this.#remote.call("remember", ...args);
	}
	save(...args: Parameters<MnemosyneOssSessionStateApi["save"]>) {
		return this.#remote.call("save", ...args);
	}
	get(...args: Parameters<MnemosyneOssSessionStateApi["get"]>) {
		return this.#remote.call("get", ...args);
	}
	edit(...args: Parameters<MnemosyneOssSessionStateApi["edit"]>) {
		return this.#remote.call("edit", ...args);
	}
	capabilities() {
		return this.#remote.call("capabilities");
	}
	status() {
		return this.#remote.call("status");
	}
	clearAndRehydrate() {
		return this.#remote.call("clearAndRehydrate");
	}
	retain(...args: Parameters<MnemosyneOssSessionStateApi["retain"]>) {
		return this.#remote.call("retain", ...args);
	}
}
