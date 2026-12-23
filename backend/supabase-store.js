import { randomUUID } from "node:crypto";

function unavailable() {
    return Object.assign(new Error("Не удалось связаться с хранилищем прогнозов. Попробуйте позже."), { status: 503 });
}

export function createSupabaseStore({ url, key, fetchImpl = fetch }) {
    let endpoint;
    try {
        endpoint = new URL("/rest/v1/predictions", url);
        if (endpoint.protocol !== "https:" || !key.startsWith("sb_secret_")) throw new Error("Invalid configuration");
    } catch {
        throw Object.assign(new Error("Хранилище прогнозов недоступно. Проверьте настройки сервера."), { status: 503 });
    }

    async function request(query, options = {}) {
        const address = new URL(endpoint);
        address.search = new URLSearchParams(query).toString();
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        try {
            const response = await fetchImpl(address, {
                ...options,
                headers: { apikey: key, "Content-Type": "application/json", ...options.headers },
                signal: controller.signal,
                cache: "no-store",
                redirect: "error",
            });
            if (!response.ok) throw unavailable();
            const rows = await response.json();
            if (!Array.isArray(rows) || !rows.every((row) =>
                typeof row?.id === "string" && typeof row.name === "string" &&
                Number.isInteger(row.match_id) && Number.isInteger(row.home_score) &&
                Number.isInteger(row.away_score) && typeof row.created_at === "string" &&
                Number.isFinite(Date.parse(row.created_at)))) throw unavailable();
            return rows.map((row) => ({
                id: row.id, matchId: row.match_id, name: row.name,
                homeScore: row.home_score, awayScore: row.away_score, createdAt: row.created_at,
            }));
        } catch {
            // Не отправляем в браузер ключи, ответы БД и внутренние адреса.
            throw unavailable();
        } finally {
            clearTimeout(timer);
        }
    }

    return {
        read() {
            return request({ select: "id,match_id,name,home_score,away_score,created_at", order: "created_at.desc,id.desc", limit: "100" });
        },
        async add(data) {
            const rows = await request({}, {
                method: "POST",
                headers: { Prefer: "return=representation" },
                body: JSON.stringify({
                    id: randomUUID(), match_id: data.matchId, name: data.name.trim(),
                    home_score: data.homeScore, away_score: data.awayScore,
                }),
            });
            if (rows.length !== 1) throw unavailable();
            return rows[0];
        },
    };
}
