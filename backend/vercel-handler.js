import { createApiHandler } from "./api.js";
import { selectPredictionStore } from "./store.js";

export function createVercelHandler({ env = process.env, fetchImpl } = {}) {
    return createApiHandler({
        getStore: () => selectPredictionStore({ env: { ...env, VERCEL: "1" }, fetchImpl }),
    });
}

export default createVercelHandler();
