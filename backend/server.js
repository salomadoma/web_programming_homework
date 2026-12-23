import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createApiHandler, sendJson } from "./api.js";
import { selectPredictionStore } from "./store.js";
import { createPredictionStore } from "./predictions.js";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_ROOT = resolve(PROJECT_ROOT, "hw-1");
const CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
};

export function createApp({ dataFile, store } = {}) {
    let predictionStore = store;
    const handleApi = createApiHandler({
        getStore: () => predictionStore ??= dataFile ? createPredictionStore(dataFile) : selectPredictionStore(),
    });

    return createServer(async (request, response) => {
        try {
            const url = new URL(request.url, "http://localhost");
            const pathname = url.pathname;

            if (await handleApi(request, response)) return;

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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const port = Number(process.env.PORT || 3000);
    const host = process.env.HOST || "0.0.0.0";
    const server = createApp();
    server.on("error", (error) => {
        console.error(error.code === "EADDRINUSE" ? `Порт ${port} уже занят. Закройте другой сервер или выберите другой PORT.` : error.message);
        process.exitCode = 1;
    });
    server.listen(port, host, () => console.log(`KickBoard listening on ${host}:${server.address().port}`));
}
