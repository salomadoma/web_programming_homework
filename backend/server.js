import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { featuredMatch, matches } from "../hw-1/js/data.js";
import { createPredictionStore, validatePrediction } from "./predictions.js";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_ROOT = resolve(PROJECT_ROOT, "hw-1");
const MATCHES = [...matches, featuredMatch];
const MATCH_IDS = MATCHES.map((match) => match.id);
const BODY_LIMIT = 10 * 1024;
const CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
};

function sendJson(response, status, data, headers = {}) {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
    response.end(JSON.stringify(data));
}

function readJson(request) {
    return new Promise((resolveBody, reject) => {
        const chunks = [];
        let length = 0;
        request.on("data", (chunk) => {
            length += chunk.length;
            if (length <= BODY_LIMIT) chunks.push(chunk);
        });
        request.on("error", reject);
        request.on("end", () => {
            if (length > BODY_LIMIT) {
                reject(Object.assign(new Error("Слишком большой запрос."), { status: 413 }));
                return;
            }
            try {
                resolveBody(JSON.parse(Buffer.concat(chunks).toString("utf8")));
            } catch {
                reject(Object.assign(new Error("Некорректный JSON."), { status: 400 }));
            }
        });
    });
}

export function createApp({ dataFile = resolve(PROJECT_ROOT, "backend/data/predictions.json") } = {}) {
    const store = createPredictionStore(dataFile);

    return createServer(async (request, response) => {
        try {
            const url = new URL(request.url, "http://localhost");
            const pathname = url.pathname;

            if (pathname === "/api/matches") {
                if (request.method !== "GET") {
                    sendJson(response, 405, { error: "Метод не поддерживается." }, { Allow: "GET" });
                } else {
                    sendJson(response, 200, { matches: MATCHES });
                }
                return;
            }

            if (pathname === "/api/predictions") {
                if (request.method === "GET") {
                    const matchId = url.searchParams.has("matchId") ? Number(url.searchParams.get("matchId")) : null;
                    if (matchId !== null && !MATCH_IDS.includes(matchId)) {
                        sendJson(response, 400, { error: "Укажите существующий матч." });
                        return;
                    }
                    const predictions = await store.read();
                    sendJson(response, 200, { predictions: predictions.filter((item) => matchId === null || item.matchId === matchId) });
                    return;
                }

                if (request.method === "POST") {
                    if (request.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
                        request.resume();
                        sendJson(response, 415, { error: "Отправьте данные в формате application/json." });
                        return;
                    }
                    const data = await readJson(request);
                    const error = validatePrediction(data, MATCH_IDS);
                    if (error) {
                        sendJson(response, 400, { error });
                        return;
                    }
                    const prediction = await store.add(data);
                    sendJson(response, 201, { prediction });
                    return;
                }

                sendJson(response, 405, { error: "Метод не поддерживается." }, { Allow: "GET, POST" });
                return;
            }

            if (pathname.startsWith("/api/")) {
                sendJson(response, 404, { error: "API-маршрут не найден." });
                return;
            }

            if (request.method !== "GET" && request.method !== "HEAD") {
                sendJson(response, 405, { error: "Метод не поддерживается." }, { Allow: "GET, HEAD" });
                return;
            }
            if (pathname === "/favicon.ico") {
                response.writeHead(204).end();
                return;
            }

            let decodedPath;
            try {
                decodedPath = decodeURIComponent(pathname);
            } catch {
                sendJson(response, 400, { error: "Некорректный адрес." });
                return;
            }
            const filePath = resolve(PUBLIC_ROOT, `.${decodedPath === "/" ? "/index.html" : decodedPath}`);
            const fileRelative = relative(PUBLIC_ROOT, filePath);
            const contentType = CONTENT_TYPES[extname(filePath)];
            if (fileRelative === ".." || fileRelative.startsWith(`..${sep}`) || isAbsolute(fileRelative) || !contentType) {
                sendJson(response, 404, { error: "Файл не найден." });
                return;
            }
            try {
                const file = await readFile(filePath);
                response.writeHead(200, { "Content-Type": contentType });
                response.end(request.method === "HEAD" ? undefined : file);
            } catch (error) {
                if (error.code !== "ENOENT" && error.code !== "EISDIR") throw error;
                sendJson(response, 404, { error: "Файл не найден." });
            }
        } catch (error) {
            sendJson(response, error.status || 500, {
                error: error.status ? error.message : "Сервер не смог обработать запрос. Попробуйте позже.",
            });
        }
    });
}

// При импорте в тестах сервер не запускается автоматически.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const port = Number(process.env.PORT || 3000);
    const server = createApp();
    server.on("error", (error) => {
        console.error(error.code === "EADDRINUSE" ? `Порт ${port} уже занят. Закройте другой сервер или выберите другой PORT.` : error.message);
        process.exitCode = 1;
    });
    server.listen(port, "127.0.0.1", () => console.log(`KickBoard: http://127.0.0.1:${port}`));
}
