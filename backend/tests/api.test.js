import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

let directory;
let file;
let server;
let base;

async function start() {
    server = createApp({ dataFile: file });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
}

async function stop() {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

const valid = { matchId: 8, name: "Семён", homeScore: 2, awayScore: 1 };
const post = (body, options = {}) => fetch(`${base}/api/predictions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...options,
});

before(async () => {
    directory = await mkdtemp(join(tmpdir(), "kickboard-api-"));
    file = join(directory, "predictions.json");
    await start();
});

after(async () => {
    await stop();
    await rm(directory, { recursive: true, force: true });
});

test("GET возвращает матчи и пустое хранилище первого запуска", async () => {
    const matches = await fetch(`${base}/api/matches`);
    assert.equal(matches.status, 200);
    const data = await matches.json();
    assert.ok(data.matches.find((match) => match.id === 8 && match.home.name === "Arsenal"));
    const predictions = await fetch(`${base}/api/predictions?matchId=8`);
    assert.deepEqual(await predictions.json(), { predictions: [] });
});

test("POST сохраняет прогноз, GET читает его с сервера", async () => {
    const response = await post({ ...valid, name: "  Семён  " });
    assert.equal(response.status, 201);
    const { prediction } = await response.json();
    assert.ok(prediction.id);
    assert.equal(prediction.name, "Семён");
    const data = await (await fetch(`${base}/api/predictions?matchId=8`)).json();
    assert.equal(data.predictions[0].id, prediction.id);
    assert.equal(data.predictions[0].homeScore, 2);
    assert.equal((await (await fetch(`${base}/api/predictions?matchId=1`)).json()).predictions.length, 0);
});

test("сервер отклоняет неверные данные без добавления записи", async () => {
    const invalid = [
        null, [], {},
        { ...valid, name: " " }, { ...valid, name: "A".repeat(41) },
        { ...valid, matchId: 999 }, { ...valid, matchId: "8" },
        { ...valid, homeScore: -1 }, { ...valid, awayScore: 31 },
        { ...valid, homeScore: 1.5 }, { ...valid, awayScore: "2" },
    ];
    for (const body of invalid) {
        const response = await post(body);
        assert.equal(response.status, 400);
        assert.equal(typeof (await response.json()).error, "string");
    }
    assert.equal((await (await fetch(`${base}/api/predictions`)).json()).predictions.length, 1);
});

test("обработаны неверный JSON, тип содержимого и слишком большой запрос", async () => {
    assert.equal((await post(null, { body: "{broken" })).status, 400);
    assert.equal((await post(valid, { headers: { "Content-Type": "text/plain" } })).status, 415);
    assert.equal((await post({ ...valid, name: "X".repeat(12000) })).status, 413);
});

test("неизвестные маршруты, методы и параметры возвращают понятные статусы", async () => {
    assert.equal((await fetch(`${base}/api/unknown`)).status, 404);
    assert.equal((await fetch(`${base}/api/predictions?matchId=abc`)).status, 400);
    assert.equal((await fetch(`${base}/api/predictions`, { method: "DELETE" })).status, 405);
    assert.equal((await fetch(`${base}/api/matches`, { method: "POST" })).status, 405);
    assert.equal((await fetch(`${base}/%E0%A4%A`)).status, 400);
    assert.equal((await fetch(`${base}/backend/data/predictions.json`)).status, 404);
    assert.equal((await fetch(`${base}/.git/config`)).status, 404);
    assert.equal((await fetch(`${base}/`)).status, 200);
    assert.match((await fetch(`${base}/js/api.js`)).headers.get("content-type"), /javascript/);
});

test("одновременные POST не теряют прогнозы", async () => {
    const responses = await Promise.all(Array.from({ length: 10 }, (_, index) => post({ ...valid, name: `Болельщик ${index}` })));
    assert.ok(responses.every((response) => response.status === 201));
    const { predictions } = await (await fetch(`${base}/api/predictions?matchId=8`)).json();
    assert.equal(predictions.length, 11);
    assert.equal(new Set(predictions.map((item) => item.id)).size, 11);
});

test("данные остаются после перезапуска сервера", async () => {
    await stop();
    await start();
    const { predictions } = await (await fetch(`${base}/api/predictions?matchId=8`)).json();
    assert.equal(predictions.length, 11);
});

test("повреждённое хранилище возвращает 500 и не перезаписывается", async () => {
    const backup = await readFile(file, "utf8");
    try {
        await writeFile(file, "broken");
        assert.equal((await fetch(`${base}/api/predictions`)).status, 500);
        assert.equal((await post(valid)).status, 500);
        assert.equal(await readFile(file, "utf8"), "broken");
    } finally {
        await writeFile(file, backup);
    }
});
