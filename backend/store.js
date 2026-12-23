import { fileURLToPath } from "node:url";
import { createPredictionStore } from "./predictions.js";
import { createSupabaseStore } from "./supabase-store.js";

export function selectPredictionStore({ env = process.env, dataFile, fetchImpl } = {}) {
    const url = env.SUPABASE_URL;
    const key = env.SUPABASE_SECRET_KEY;
    if (url && key) return createSupabaseStore({ url, key, fetchImpl });
    if (env.VERCEL || url || key) {
        // В облаке нельзя незаметно переключаться на временный JSON-файл.
        throw Object.assign(new Error("Хранилище прогнозов недоступно. Проверьте настройки сервера."), { status: 503 });
    }
    return createPredictionStore(dataFile || env.DATA_FILE || fileURLToPath(new URL("./data/predictions.json", import.meta.url)));
}
