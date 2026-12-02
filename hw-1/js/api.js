// Все запросы к собственному backend собраны в одном модуле.
async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
        const response = await fetch(`/api/${path}`, {
            cache: "no-store",
            ...options,
            signal: controller.signal,
        });
        if (!response.headers.get("content-type")?.includes("application/json")) {
            throw new Error("Сервис прогнозов недоступен. Попробуйте обновить список позже.");
        }
        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error("Не удалось прочитать ответ сервера. Попробуйте ещё раз.");
        }
        if (!response.ok) {
            throw new Error(typeof data?.error === "string" ? data.error : "Ошибка сервера. Попробуйте позже.");
        }
        return data;
    } catch (error) {
        if (error.name === "AbortError") throw new Error("Сервер долго не отвечает. Попробуйте ещё раз.");
        if (error instanceof TypeError) throw new Error("Нет связи с сервером. Проверьте подключение и повторите запрос.");
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

function isPrediction(item) {
    return typeof item?.id === "string" && typeof item.name === "string" &&
        Number.isInteger(item.matchId) &&
        [item.homeScore, item.awayScore].every((score) => Number.isInteger(score) && score >= 0 && score <= 30) &&
        typeof item.createdAt === "string" && Number.isFinite(Date.parse(item.createdAt));
}

export async function getMatches() {
    const data = await request("matches");
    if (!Array.isArray(data?.matches) || !data.matches.every((match) =>
        Number.isInteger(match?.id) && typeof match.home?.name === "string" && typeof match.away?.name === "string")) {
        throw new Error("Сервер вернул некорректный список матчей.");
    }
    return data.matches;
}

export async function getPredictions(matchId) {
    const data = await request(`predictions?matchId=${encodeURIComponent(matchId)}`);
    if (!Array.isArray(data?.predictions) || !data.predictions.every(isPrediction)) {
        throw new Error("Сервер вернул некорректный список прогнозов.");
    }
    return data.predictions;
}

export async function createPrediction(prediction) {
    const data = await request("predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prediction),
    });
    if (!isPrediction(data?.prediction)) throw new Error("Сервер не подтвердил сохранение прогноза.");
    return data.prediction;
}
