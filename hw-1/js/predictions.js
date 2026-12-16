import { getMatches, getPredictions, createPrediction } from "./api.js";
import { featuredMatch } from "./data.js";

function renderPredictions(list, predictions) {
    list.replaceChildren();
    if (predictions.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-state";
        empty.textContent = "Прогнозов пока нет. Оставьте первый!";
        list.append(empty);
        return;
    }

    predictions.slice(0, 10).forEach((prediction) => {
        const item = document.createElement("li");
        item.className = "prediction";
        const name = document.createElement("span");
        name.className = "prediction__name";
        name.textContent = prediction.name;
        const score = document.createElement("strong");
        score.className = "prediction__score";
        score.textContent = `${prediction.homeScore} : ${prediction.awayScore}`;
        const time = document.createElement("time");
        time.className = "prediction__time";
        time.dateTime = prediction.createdAt;
        time.textContent = new Date(prediction.createdAt).toLocaleString("ru-RU");
        item.append(name, score, time);
        list.append(item);
    });
}

export function initPredictions() {
    const section = document.querySelector('[data-js="predictions"]');
    if (!section) return;

    const form = section.querySelector("form");
    const list = section.querySelector('[data-js="predictions-list"]');
    const status = section.querySelector('[data-js="predictions-status"]');
    const submit = form.querySelector('[type="submit"]');
    const reload = section.querySelector('[data-js="reload-predictions"]');
    const count = section.querySelector('[data-js="predictions-count"]');
    let predictions = [];
    let busy = false;
    let ready = false;

    function showStatus(message, isError = false) {
        status.textContent = message;
        status.classList.toggle("predictions__status--error", isError);
    }

    function render() {
        renderPredictions(list, predictions);
        count.textContent = `В списке: ${predictions.length}`;
    }

    function setBusy(value) {
        busy = value;
        submit.disabled = value || !ready;
        reload.disabled = value;
        section.setAttribute("aria-busy", String(value));
    }

    async function load() {
        if (busy) return;
        setBusy(true);
        showStatus("Загружаем матчи и прогнозы…");
        try {
            const [matches, saved] = await Promise.all([getMatches(), getPredictions(featuredMatch.id)]);
            const match = matches.find((item) => item.id === featuredMatch.id);
            if (!match) throw new Error("Матч не найден на сервере.");
            section.querySelector('[data-js="prediction-home"]').textContent = match.home.name;
            section.querySelector('[data-js="prediction-away"]').textContent = match.away.name;
            predictions = saved;
            ready = true;
            render();
            showStatus("Прогнозы загружены с сервера.");
        } catch (error) {
            showStatus(error.message, true);
        } finally {
            setBusy(false);
        }
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (busy || !ready || !form.reportValidity()) return;

        const nameInput = form.elements.namedItem("name");
        const name = nameInput.value.trim();
        if (name.length < 2) {
            showStatus("Введите имя: не менее двух символов без пробелов по краям.", true);
            nameInput.focus();
            return;
        }
        const prediction = {
            matchId: featuredMatch.id,
            name,
            homeScore: Number(form.elements.namedItem("homeScore").value),
            awayScore: Number(form.elements.namedItem("awayScore").value),
        };

        setBusy(true);
        showStatus("Сохраняем прогноз…");
        try {
            const saved = await createPrediction(prediction);
            predictions = [saved, ...predictions].slice(0, 100);
            render();
            form.reset();
            showStatus("Прогноз сохранён на сервере.");
        } catch (error) {
            // Сохраняем введённые значения, чтобы пользователь мог повторить отправку.
            showStatus(error.message, true);
        } finally {
            setBusy(false);
        }
    });

    reload.addEventListener("click", load);
    load();
}
