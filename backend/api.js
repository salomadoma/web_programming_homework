import { featuredMatch, matches } from "../hw-1/js/data.js";
import { validatePrediction } from "./predictions.js";
import { selectPredictionStore } from "./store.js";

const MATCHES = [...matches, featuredMatch];
const MATCH_IDS = MATCHES.map((match) => match.id);
const BODY_LIMIT = 10 * 1024;

export function sendJson(response, status, data, headers = {}) {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
    response.end(JSON.stringify(data));
}

async function readJson(request) {
    // Vercel уже разбирает JSON; локальный Node.js передаёт поток байтов.
    let parsed;
    try {
        parsed = request.body;
    } catch {
        throw Object.assign(new Error("Некорректный JSON."), { status: 400 });
    }
    if (parsed !== undefined) {
        if (Buffer.byteLength(JSON.stringify(parsed)) > BODY_LIMIT) {
            throw Object.assign(new Error("Слишком большой запрос."), { status: 413 });
        }
        return parsed;
    }

    const chunks = [];
    let length = 0;
    for await (const chunk of request) {
        length += chunk.length;
        if (length <= BODY_LIMIT) chunks.push(chunk);
    }
    if (length > BODY_LIMIT) {
        throw Object.assign(new Error("Слишком большой запрос."), { status: 413 });
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw Object.assign(new Error("Некорректный JSON."), { status: 400 });
    }
}

export function createApiHandler({ getStore = () => selectPredictionStore() } = {}) {
    return async function handleApi(request, response) {
        const url = new URL(request.url, "http://localhost");
        if (!url.pathname.startsWith("/api/")) return false;

        try {
            if (url.pathname === "/api/health" || url.pathname === "/api/matches") {
                if (request.method !== "GET") {
                    sendJson(response, 405, { error: "Метод не поддерживается." }, { Allow: "GET" });
                } else {
                    sendJson(response, 200, url.pathname === "/api/health" ? { status: "ok" } : { matches: MATCHES });
                }
            } else if (url.pathname === "/api/predictions") {
                if (request.method === "GET") {
                    const matchId = url.searchParams.has("matchId") ? Number(url.searchParams.get("matchId")) : null;
                    if (matchId !== null && !MATCH_IDS.includes(matchId)) {
                        sendJson(response, 400, { error: "Укажите существующий матч." });
                    } else {
                        const predictions = await getStore().read();
                        sendJson(response, 200, { predictions: predictions.filter((item) => matchId === null || item.matchId === matchId) });
                    }
                } else if (request.method === "POST") {
                    if (request.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
                        request.resume();
                        sendJson(response, 415, { error: "Отправьте данные в формате application/json." });
                    } else {
                        const data = await readJson(request);
                        const error = validatePrediction(data, MATCH_IDS);
                        if (error) {
                            sendJson(response, 400, { error });
                        } else {
                            const prediction = await getStore().add(data);
                            sendJson(response, 201, { prediction });
                        }
                    }
                } else {
                    sendJson(response, 405, { error: "Метод не поддерживается." }, { Allow: "GET, POST" });
                }
            } else {
                sendJson(response, 404, { error: "API-маршрут не найден." });
            }
        } catch (error) {
            sendJson(response, error.status || 500, {
                error: error.status ? error.message : "Сервер не смог обработать запрос. Попробуйте позже.",
            });
        }
        return true;
    };
}
