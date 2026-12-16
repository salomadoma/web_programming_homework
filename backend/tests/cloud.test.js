import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createVercelHandler } from "../vercel-handler.js";
import { createSupabaseStore } from "../supabase-store.js";
import { selectPredictionStore } from "../store.js";
import health from "../../api/health.js";
import matches from "../../api/matches.js";
import predictions from "../../api/predictions.js";

const env = { SUPABASE_URL: "https://test.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_test_only" };
const valid = { matchId: 8, name: "  Болельщик  ", homeScore: 2, awayScore: 1 };

function fakeDatabase() {
    const rows = [];
    const calls = [];
    const fetchImpl = async (url, options) => {
        calls.push({ url: new URL(url), options });
        assert.equal(options.headers.apikey, env.SUPABASE_SECRET_KEY);
        assert.equal(options.headers.Authorization, undefined);
        assert.equal(new URL(url).pathname, "/rest/v1/predictions");
        if (options.method === "POST") {
            const row = { ...JSON.parse(options.body), created_at: new Date().toISOString() };
            rows.unshift(row);
            return Response.json([row], { status: 201 });
        }
        return Response.json(rows.slice(0, 100));
    };
    return { rows, calls, fetchImpl };
}

function invoke(handler, { path = "/api/predictions", method = "GET", body, bodyError = false } = {}) {
    return new Promise((resolve, reject) => {
        const request = {
            url: path,
            method,
            headers: { "content-type": "application/json" },
            resume() {},
            get body() {
                if (bodyError) throw new SyntaxError("Vercel JSON parser error");
                return body;
            },
        };
        let status;
        let headers;
        const response = {
            writeHead(code, values) { status = code; headers = values; },
            end(text) { resolve({ status, headers, data: JSON.parse(text) }); },
        };
        Promise.resolve(handler(request, response)).catch(reject);
    });
}

test("Supabase сохраняет POST и читает запись в новом экземпляре хранилища", async () => {
    const db = fakeDatabase();
    const first = createSupabaseStore({ url: env.SUPABASE_URL, key: env.SUPABASE_SECRET_KEY, fetchImpl: db.fetchImpl });
    const saved = await first.add(valid);
    assert.equal(saved.name, "Болельщик");
    assert.equal(saved.matchId, 8);
    assert.ok(saved.id);
    const second = createSupabaseStore({ url: env.SUPABASE_URL, key: env.SUPABASE_SECRET_KEY, fetchImpl: db.fetchImpl });
    assert.deepEqual(await second.read(), [saved]);
    assert.equal(db.calls[0].options.headers.Prefer, "return=representation");
    assert.equal(db.calls[1].url.searchParams.get("limit"), "100");
    assert.equal(db.calls[1].url.searchParams.get("order"), "created_at.desc,id.desc");
});

test("ошибки Supabase, сети и неверные ответы не раскрывают секреты", async () => {
    for (const fetchImpl of [
        async () => new Response(env.SUPABASE_SECRET_KEY, { status: 401 }),
        async () => new Response("table is missing", { status: 404 }),
        async () => { throw new Error(env.SUPABASE_SECRET_KEY); },
        async () => new Response("broken JSON"),
        async () => Response.json({ unexpected: true }),
        async () => Response.json([{ id: "invalid" }]),
    ]) {
        const store = createSupabaseStore({ url: env.SUPABASE_URL, key: env.SUPABASE_SECRET_KEY, fetchImpl });
        await assert.rejects(store.read(), (error) => error.status === 503 && !error.message.includes(env.SUPABASE_SECRET_KEY));
    }
    const emptyInsert = createSupabaseStore({ url: env.SUPABASE_URL, key: env.SUPABASE_SECRET_KEY, fetchImpl: async () => Response.json([]) });
    await assert.rejects(emptyInsert.add(valid), { status: 503 });
});

test("в Vercel нет перехода к временному JSON при отсутствующих настройках", async () => {
    for (const config of [{}, { SUPABASE_URL: env.SUPABASE_URL }, { ...env, SUPABASE_SECRET_KEY: "sb_publishable_wrong" }]) {
        const handler = createVercelHandler({ env: config });
        const response = await invoke(handler);
        assert.equal(response.status, 503);
        assert.equal((await invoke(handler, { path: "/api/health" })).status, 200);
        assert.equal((await invoke(handler, { path: "/api/matches" })).status, 200);
    }
    assert.throws(() => selectPredictionStore({ env: { SUPABASE_SECRET_KEY: env.SUPABASE_SECRET_KEY } }), { status: 503 });
});

test("обработчик Vercel принимает разобранный JSON, проверяет ввод и фильтрует GET", async () => {
    const db = fakeDatabase();
    const handler = createVercelHandler({ env, fetchImpl: db.fetchImpl });
    const saved = await invoke(handler, { method: "POST", body: valid });
    assert.equal(saved.status, 201);
    assert.equal(saved.headers["Cache-Control"], "no-store");
    assert.equal(JSON.stringify(saved).includes(env.SUPABASE_SECRET_KEY), false);
    const nextInstance = createVercelHandler({ env, fetchImpl: db.fetchImpl });
    const loaded = await invoke(nextInstance, { path: "/api/predictions?matchId=8" });
    assert.deepEqual(loaded.data.predictions, [saved.data.prediction]);
    assert.deepEqual((await invoke(handler, { path: "/api/predictions?matchId=1" })).data.predictions, []);
    assert.equal((await invoke(handler, { path: "/api/predictions?matchId=abc" })).status, 400);
    assert.equal((await invoke(handler, { method: "POST", body: { ...valid, homeScore: -1 } })).status, 400);
    assert.equal((await invoke(handler, { method: "POST", body: null })).status, 400);
    assert.equal((await invoke(handler, { method: "POST", bodyError: true })).status, 400);
    assert.equal((await invoke(handler, { method: "POST", body: { ...valid, name: "x".repeat(12000) } })).status, 413);
    assert.equal(db.rows.length, 1);
});

test("обработчик Vercel также принимает настоящий HTTP-поток JSON", async (context) => {
    const db = fakeDatabase();
    const server = createServer(createVercelHandler({ env, fetchImpl: db.fetchImpl }));
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    context.after(() => new Promise((resolve) => server.close(resolve)));
    const base = `http://127.0.0.1:${server.address().port}`;
    const response = await fetch(`${base}/api/predictions`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(valid),
    });
    assert.equal(response.status, 201);
    assert.equal((await (await fetch(`${base}/api/predictions`)).json()).predictions.length, 1);
});

test("входы Vercel используют общий API, а конфигурация публикует только dist", async () => {
    assert.equal(typeof health, "function");
    assert.equal(health, matches);
    assert.equal(matches, predictions);
    const config = JSON.parse(await readFile(new URL("../../vercel.json", import.meta.url), "utf8"));
    assert.equal(config.outputDirectory, "dist");
    assert.equal(config.buildCommand, "npm run build");
    const sql = await readFile(new URL("../../supabase/schema.sql", import.meta.url), "utf8");
    assert.match(sql, /enable row level security/i);
    assert.match(sql, /revoke all .* from anon, authenticated/i);
});
