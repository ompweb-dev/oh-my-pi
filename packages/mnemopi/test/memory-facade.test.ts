import { Database } from "bun:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "bun:test";
import {
	forget,
	get,
	getBank,
	getContext,
	getStats,
	Mnemopi,
	recall,
	recallEnhanced,
	remember,
	resetDefaultInstanceForTests,
	scratchpadClear,
	scratchpadRead,
	scratchpadWrite,
	setBank,
	sleep,
	sleepAllSessions,
	update,
} from "@oh-my-pi/pi-mnemopi/core/memory";
import { openDatabase } from "@oh-my-pi/pi-mnemopi/db";
import { environment, isolatedDataDir, owned } from "./helpers/Umnemopi1";

afterEach(resetDefaultInstanceForTests);

function tempRoot(): string {
	return mkdtempSync(join(tmpdir(), "mnemopi-facade-"));
}
isolatedDataDir();

describe("Mnemopi facade", () => {
	it("sets recall identity from the instance and applies updates and deletion", async () => {
		using memory = owned(
			new Mnemopi({
				dbPath: ":memory:",
				sessionId: "session-a",
				authorId: "author",
				authorType: "human",
				channelId: "team-a",
			}),
		);
		const id = memory.remember("Dark mode preference", { importance: 0.9 });
		const [match] = await memory.recall("dark", 5, { authorId: "author" });
		expect(match).toMatchObject({ id, author_id: "author", author_type: "human", channel_id: "team-a" });
		expect(await memory.recall("dark", 5, { authorId: "other" })).toEqual([]);
		expect(memory.getContext(1)).toMatchObject([{ id, content: "Dark mode preference" }]);
		expect(memory.getStats()).toMatchObject({ total_memories: 1, mode: "beam" });
		expect(memory.update(id, "Dark mode preference updated", 0.95)).toBe(true);
		expect(memory.get(id)).toMatchObject({ content: "Dark mode preference updated", importance: 0.95 });
		expect(memory.forget(id)).toBe(true);
		expect(memory.get(id)).toBeNull();
	});

	it("writes memories, annotations and the graph to the caller-owned DB", () => {
		using _settings = environment({ MNEMOPI_PROACTIVE_LINKING: "1" });
		using db = openDatabase(":memory:");
		let id: string;
		{
			using memory = owned(new Mnemopi({ db, sessionId: "external-db" }));
			id = memory.remember("Alice is a doctor at Acme", { source: "integration", extractEntities: true });
		}
		expect(db.query("SELECT content FROM working_memory WHERE id = ?").get(id)).toEqual({
			content: "Alice is a doctor at Acme",
		});
		const annotations = db.query("SELECT kind FROM annotations WHERE memory_id = ?").all(id);
		expect(annotations).toContainEqual({ kind: "occurred_on" });
		expect(annotations).toContainEqual({ kind: "has_source" });
		expect(db.query("SELECT id FROM gists WHERE memory_id = ?").get(id)).toEqual({ id: `gist_${id}` });
	});

	it("persists duplicate batch content under distinct ids", () => {
		using memory = owned(new Mnemopi({ dbPath: ":memory:" }));
		const item = { content: "Same batch content" };
		const ids = memory.beam.rememberBatch([item, item]);
		expect(new Set(ids).size).toBe(2);
		for (const id of ids) expect(memory.get(id)).toMatchObject(item);
	});

	it("reads a memory from an already-initialized bank opened read-only", async () => {
		const dbPath = join(tempRoot(), "mnemopi.db");
		const writer = new Mnemopi({ dbPath, noEmbeddings: true, reconcile: false });
		let id = "";
		try {
			id = writer.remember("readonly bank note");
			expect(writer.conn.query("SELECT id FROM memory_embedding_generation").get()).toEqual({ id: 1 });
			await writer.flushExtractions();
		} finally {
			writer.close();
		}

		const db = new Database(dbPath, { readonly: true });
		const reader = new Mnemopi({ db, reconcile: false });
		try {
			expect(reader.get(id)).toMatchObject({ id, content: "readonly bank note" });
			expect(reader.getStats()).toMatchObject({ total_memories: 1, mode: "beam" });
		} finally {
			reader.close();
			db.close();
		}
	});

	it("treats equivalent trigger formatting as current on a read-only open", () => {
		const dbPath = join(tempRoot(), "mnemopi.db");
		new Mnemopi({ dbPath, noEmbeddings: true, reconcile: false }).close();
		const writable = new Database(dbPath);
		try {
			writable.run("DROP TRIGGER facts_ad");
			writable.run(`create trigger facts_ad
				after delete on facts begin
				insert into fts_facts(fts_facts,rowid,subject,predicate,object)
				values ('delete',old.rowid,old.subject,old.predicate,old.object);
				end`);
		} finally {
			writable.close();
		}

		const db = new Database(dbPath, { readonly: true });
		const reader = new Mnemopi({ db, reconcile: false });
		try {
			expect(reader.getStats()).toMatchObject({ total_memories: 0, mode: "beam" });
		} finally {
			reader.close();
			db.close();
		}
	});

	it("replaces a stale trigger on a writable reopen", () => {
		const dbPath = join(tempRoot(), "mnemopi.db");
		new Mnemopi({ dbPath, noEmbeddings: true, reconcile: false }).close();
		const stale = new Database(dbPath);
		try {
			stale.run("DROP TRIGGER mem_emb_gen_ai");
			stale.run(`CREATE TRIGGER mem_emb_gen_ai AFTER INSERT ON memory_embeddings BEGIN
				SELECT 1;
			END`);
		} finally {
			stale.close();
		}

		const memory = new Mnemopi({ dbPath, noEmbeddings: true, reconcile: false });
		try {
			const before = memory.conn
				.query<{ gen: number }, []>("SELECT gen FROM memory_embedding_generation WHERE id = 1")
				.get();
			memory.conn.run(
				"INSERT INTO memory_embeddings (memory_id, embedding_json, model) VALUES ('trigger-check', '[]', 'test')",
			);
			const after = memory.conn
				.query<{ gen: number }, []>("SELECT gen FROM memory_embedding_generation WHERE id = 1")
				.get();
			expect(after?.gen).toBe((before?.gen ?? 0) + 1);
		} finally {
			memory.close();
		}
	});

	it("stores duplicate-content batch items with distinct ids", () => {
		const memory = new Mnemopi({ dbPath: join(tempRoot(), "mnemopi.db"), sessionId: "batch" });
		try {
			const ids = memory.beam.rememberBatch([{ content: "Same batch content" }, { content: "Same batch content" }]);

			expect(ids).toHaveLength(2);
			expect(new Set(ids).size).toBe(2);
			const row = memory.conn
				.query("SELECT COUNT(*) AS count FROM working_memory WHERE content = ?")
				.get("Same batch content") as { count: number };
			expect(row.count).toBe(2);
		} finally {
			memory.close();
		}
		expect(memory.beam.sessionId).toBe("aliases");
	});

	it("applies singleton operations to the active bank", async () => {
		const id = remember("Module-level memory");
		expect((await recall("module", 5)).map(row => row.id)).toEqual([id]);
		expect(getContext(1)).toMatchObject([{ id }]);
		expect(getStats()).toMatchObject({ total_memories: 1 });
		expect(update(id, "Module-level memory updated", 0.9)).toBe(true);
		expect(await recallEnhanced("updated", 5)).toMatchObject([{ id, content: "Module-level memory updated" }]);
		scratchpadWrite("module scratch");
		expect(scratchpadRead()).toMatchObject([{ content: "module scratch" }]);
		scratchpadClear();
		expect(scratchpadRead()).toEqual([]);
		expect(sleep(true).dry_run).toBe(true);
		expect(sleepAllSessions(true).dry_run).toBe(true);
		expect(forget(id)).toBe(true);
		expect(get(id)).toBeNull();
	});

	it("switches banks, supports per-call selection, and resets to the default", async () => {
		setBank("work");
		const work = remember("Work bank memory");
		const personal = remember("Personal bank memory", { bank: "personal" });
		expect(getBank()).toBe("personal");
		expect((await recall("personal", 5)).map(row => row.id)).toEqual([personal]);
		expect((await recall("work", 5, { bank: "work" })).map(row => row.id)).toEqual([work]);
		expect(get(work, "personal")).toBeNull();
		resetDefaultInstanceForTests();
		expect(getBank()).toBe("default");
	});
});
