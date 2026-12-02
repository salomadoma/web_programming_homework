import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export function validatePrediction(data, matchIds) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        return "Ожидается объект с прогнозом.";
    }
    if (!matchIds.includes(data.matchId)) return "Матч не найден.";
    if (typeof data.name !== "string" || data.name.trim().length < 2 || data.name.trim().length > 40) {
        return "Имя должно содержать от 2 до 40 символов.";
    }
    if (![data.homeScore, data.awayScore].every((score) => Number.isInteger(score) && score >= 0 && score <= 30)) {
        return "Счёт каждой команды должен быть целым числом от 0 до 30.";
    }
    return "";
}

export function createPredictionStore(filePath) {
    let writeQueue = Promise.resolve();

    async function read() {
        try {
            const data = JSON.parse(await readFile(filePath, "utf8"));
            if (!Array.isArray(data) || !data.every((item) =>
                typeof item?.id === "string" && typeof item.name === "string" &&
                Number.isInteger(item.matchId) && Number.isInteger(item.homeScore) &&
                Number.isInteger(item.awayScore) && typeof item.createdAt === "string" &&
                Number.isFinite(Date.parse(item.createdAt)))) {
                throw new Error("Invalid saved predictions");
            }
            return data;
        } catch (error) {
            // На первом запуске файл ещё не создан. Повреждённый файл не перезаписываем.
            if (error.code === "ENOENT") return [];
            throw error;
        }
    }

    function add(data) {
        // Записи выполняются по очереди: одновременные запросы не теряют данные.
        const operation = writeQueue.then(async () => {
            const predictions = await read();
            const prediction = {
                id: randomUUID(),
                matchId: data.matchId,
                name: data.name.trim(),
                homeScore: data.homeScore,
                awayScore: data.awayScore,
                createdAt: new Date().toISOString(),
            };
            await mkdir(dirname(filePath), { recursive: true });
            const temporaryFile = `${filePath}.tmp`;
            await writeFile(temporaryFile, JSON.stringify([prediction, ...predictions].slice(0, 100), null, 2));
            await rename(temporaryFile, filePath);
            return prediction;
        });
        writeQueue = operation.catch(() => {});
        return operation;
    }

    return { read, add };
}
