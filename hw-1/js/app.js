import { matches, matchEvents, players, standings } from "./data.js";
import { initFavorites, refreshFavorites } from "./favorites.js";
import {
    renderMatchGroups,
    renderMatchRows,
    renderPlayers,
    renderStandings,
    renderTimeline,
} from "./ui.js";
import { leagues } from "./data.js";
import { initPredictions } from "./predictions.js";

function initDashboard() {
    const recentMatches = document.querySelector('[data-js="recent-matches"]');
    if (recentMatches) {
        const completedMatches = matches.filter((match) => match.score !== null).slice(0, 3);
        renderMatchRows(recentMatches, completedMatches);
    }

    const topTeams = document.querySelector('[data-js="top-teams"]');
    if (topTeams) {
        const leaders = [...standings].sort((a, b) => b.points - a.points).slice(0, 4);
        renderStandings(topTeams, leaders, { compact: true });
    }
}

function initMatches() {
    const container = document.querySelector('[data-js="matches-list"]');
    const buttons = document.querySelectorAll("[data-match-filter]");
    if (!container || buttons.length === 0) return;

    const applyFilter = (filter) => {
        buttons.forEach((button) => {
            const selected = button.dataset.matchFilter === filter;
            button.classList.toggle("filter--active", selected);
            button.setAttribute("aria-pressed", String(selected));
        });
        const filteredMatches = filter === "all"
            ? matches
            : matches.filter((match) => match.day === filter);

        renderMatchGroups(container, filteredMatches, { withFavorites: true });
        refreshFavorites();
    };

    buttons.forEach((button) => {
        button.addEventListener("click", () => {
            applyFilter(button.dataset.matchFilter);
        });
    });

    applyFilter("today");
}

function initStandings() {
    const tableBody = document.querySelector('[data-js="standings-body"]');
    const form = document.querySelector('[data-js="team-search-form"]');
    const input = document.querySelector('[data-js="team-search-input"]');
    const leagueButtons = document.querySelectorAll("[data-league-id]");
    const leagueTitle = document.querySelector('[data-js="standings-league"]');
    if (!tableBody || !form || !input) return;
    let activeLeague = leagues[0];

    const filterTeams = () => {
        const query = input.value.trim().toLowerCase();
        const filteredTeams = activeLeague.teams.filter((team) =>
            team.name.toLowerCase().includes(query),
        );
        renderStandings(tableBody, filteredTeams);
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        filterTeams();
    });

    input.addEventListener("input", filterTeams);
    leagueButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const selectedLeague = leagues.find((league) => league.id === button.dataset.leagueId);
            if (!selectedLeague) return;
            activeLeague = selectedLeague;
            leagueButtons.forEach((item) => {
                const selected = item === button;
                item.classList.toggle("filter--active", selected);
                item.setAttribute("aria-pressed", String(selected));
            });
            if (leagueTitle) leagueTitle.textContent = activeLeague.name;
            filterTeams();
        });
    });
    filterTeams();
}

function initMatch() {
    const timeline = document.querySelector('[data-js="timeline"]');
    if (!timeline) return;
    renderTimeline(timeline, matchEvents);
    initPredictions();
}

function initPlayers() {
    const container = document.querySelector('[data-js="players-list"]');
    const form = document.querySelector('[data-js="player-search-form"]');
    const input = document.querySelector('[data-js="player-search-input"]');
    const message = document.querySelector('[data-js="player-search-message"]');
    if (!container || !form || !input || !message) return;

    const searchPlayers = () => {
        const query = input.value.trim().toLowerCase();
        const filteredPlayers = players.filter((player) =>
            `${player.name} ${player.club}`.toLowerCase().includes(query),
        );

        renderPlayers(container, filteredPlayers);
        message.textContent = query
            ? `Найдено игроков: ${filteredPlayers.length}`
            : `Всего игроков: ${players.length}`;
    };

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        searchPlayers();
    });

    input.addEventListener("input", searchPlayers);
    renderPlayers(container, players);
    message.textContent = `Всего игроков: ${players.length}`;
}

const pageInitializers = {
    dashboard: initDashboard,
    matches: initMatches,
    standings: initStandings,
    match: initMatch,
    players: initPlayers,
};

const currentPage = document.body.dataset.page;
initFavorites();
pageInitializers[currentPage]?.();
