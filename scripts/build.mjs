import { cp, mkdir } from "node:fs/promises";

const source = new URL("../hw-1/", import.meta.url);
const output = new URL("../dist/", import.meta.url);
await mkdir(output, { recursive: true });
for (const file of ["index.html", "matches.html", "standings.html", "match.html", "players.html", "css", "images", "js"]) {
    await cp(new URL(file, source), new URL(file, output), { recursive: true });
}
console.log("Страницы и ресурсы готовы в dist/. API собирает Vercel из api/.");
