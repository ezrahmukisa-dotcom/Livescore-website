const matchesContainer = document.querySelector("#matches");
const searchInput = document.querySelector("#teamSearch");
const clearSearch = document.querySelector("#clearSearch");
const matchCount = document.querySelector("#matchCount");
const sectionTitle = document.querySelector("#sectionTitle");
const dateInput = document.querySelector("#matchDate");

const detailsSection = document.querySelector("#matchDetails");
const detailsContent = document.querySelector("#detailsContent");

let allMatches = [];
let selectedPage = "home";
let selectedLeague = "all";

function localDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

dateInput.value = localDate();

function formatTime(value) {
    if (!value) return "--:--";

    const date = new Date(value.replace(" ", "T"));

    return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

async function loadMatches() {
    matchesContainer.innerHTML =
        '<div class="loading">Loading football matches...</div>';

    try {
        const response = await fetch(
            `/api/fixtures?date=${dateInput.value}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.error || "Unable to load matches");
        }

        allMatches = Array.isArray(result.data) ? result.data : [];

        renderMatches();

    } catch (error) {
        console.error(error);

        matchesContainer.innerHTML =
            `<div class="empty">${error.message}. Please try again.</div>`;

        matchCount.textContent = "Error";
    }
}

function getFilteredMatches() {
    let matches = [...allMatches];

    if (selectedPage === "live") {
        matches = matches.filter(m => m.status === "LIVE");
    }

    if (selectedPage === "fixtures") {
        matches = matches.filter(m => m.status === "Scheduled");
    }

    if (selectedPage === "results") {
        matches = matches.filter(m =>
            ["FT", "AET", "PENS"].includes(m.status)
        );
    }

    if (selectedLeague !== "all") {
        matches = matches.filter(m =>
            m.league_name.toLowerCase().includes(
                selectedLeague.toLowerCase()
            )
        );
    }

    const search = searchInput.value.trim().toLowerCase();

    if (search) {
        matches = matches.filter(m =>
            (m.home_team || "").toLowerCase().includes(search) ||
            (m.away_team || "").toLowerCase().includes(search) ||
            (m.league_name || "").toLowerCase().includes(search)
        );
    }

    return matches;
}

function logo(teamId) {
    return `/api/teams/${teamId}/logo`;
}

function renderMatches() {
    const matches = getFilteredMatches();

    matchCount.textContent = `${matches.length} matches`;

    matchesContainer.innerHTML = "";

    if (matches.length === 0) {
        matchesContainer.innerHTML =
            '<div class="empty">No matches found for this selection.</div>';
        return;
    }

    const groups = {};

    matches.forEach(match => {
        const league = match.league_name || "Other Matches";

        if (!groups[league]) groups[league] = [];

        groups[league].push(match);
    });

    Object.keys(groups).sort().forEach(league => {
        const heading = document.createElement("div");
        heading.className = "league-title";
        heading.textContent = "🏆 " + league;

        matchesContainer.appendChild(heading);

        groups[league].forEach(match => {
            const card = document.createElement("div");
            card.className = "match-card";

            const isLive = match.status === "LIVE";
            const isFinished = ["FT", "AET", "PENS"].includes(match.status);

            const statusText = isLive
                ? (match.minute || "LIVE")
                : isFinished
                    ? match.status
                    : "Scheduled";

            const score = match.home_score !== null &&
                match.away_score !== null
                ? `${match.home_score} - ${match.away_score}`
                : "-";

            card.innerHTML = `
                <div class="match-time">
                    ${formatTime(match.datetime)}
                </div>

                <div class="teams">
                    <div class="team">
                        <img src="${logo(match.home_id)}"
                             alt=""
                             onerror="this.style.visibility='hidden'">
                        <span>${match.home_team || "Home"}</span>
                    </div>

                    <div class="team">
                        <img src="${logo(match.away_id)}"
                             alt=""
                             onerror="this.style.visibility='hidden'">
                        <span>${match.away_team || "Away"}</span>
                    </div>
                </div>

                <div class="score-area">
                    <div class="score">${score}</div>
                    <div class="status ${isLive ? "live" : ""}">
                        ${statusText}
                    </div>
                </div>
            `;

            card.addEventListener("click", () => showDetails(match));

            matchesContainer.appendChild(card);
        });
    });
}

function showDetails(match) {
    detailsSection.hidden = false;

    const score = match.home_score !== null &&
        match.away_score !== null
        ? `${match.home_score} - ${match.away_score}`
        : "VS";

    detailsContent.innerHTML = `
        <h2>${match.league_name || "Football Match"}</h2>

        <div class="detail-team">
            <img src="${logo(match.home_id)}"
                 onerror="this.style.visibility='hidden'">
            <h3>${match.home_team}</h3>
        </div>

        <div class="detail-score">${score}</div>

        <div class="detail-team">
            <img src="${logo(match.away_id)}"
                 onerror="this.style.visibility='hidden'">
            <h3>${match.away_team}</h3>
        </div>

        <p style="text-align:center;margin-top:20px">
            ${match.status} · ${formatTime(match.datetime)}
        </p>
    `;

    detailsSection.scrollIntoView({ behavior: "smooth" });
}

document.querySelector("#closeDetails").addEventListener("click", () => {
    detailsSection.hidden = true;
});

document.querySelectorAll("nav a[data-page]").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();

        selectedPage = link.dataset.page;

        document.querySelectorAll("nav a").forEach(a =>
            a.classList.remove("active")
        );

        link.classList.add("active");

        const titles = {
            home: "Football Centre",
            live: "Live Scores",
            fixtures: "Upcoming Fixtures",
            results: "Football Results"
        };

        sectionTitle.textContent = titles[selectedPage];

        detailsSection.hidden = true;

        renderMatches();
    });
});

document.querySelectorAll(".leagues button").forEach(button => {
    button.addEventListener("click", () => {
        selectedLeague = button.dataset.league;

        document.querySelectorAll(".leagues button").forEach(b =>
            b.classList.remove("active")
        );

        button.classList.add("active");

        renderMatches();
    });
});

searchInput.addEventListener("input", renderMatches);

clearSearch.addEventListener("click", () => {
    searchInput.value = "";
    renderMatches();
});

dateInput.addEventListener("change", () => {
    detailsSection.hidden = true;
    loadMatches();
});

document.querySelector("#previousDate").addEventListener("click", () => {
    const date = new Date(dateInput.value + "T12:00:00");
    date.setDate(date.getDate() - 1);
    dateInput.value = localDate(date);
    loadMatches();
});

document.querySelector("#nextDate").addEventListener("click", () => {
    const date = new Date(dateInput.value + "T12:00:00");
    date.setDate(date.getDate() + 1);
    dateInput.value = localDate(date);
    loadMatches();
});

document.querySelector("#todayDate").addEventListener("click", () => {
    dateInput.value = localDate();
    loadMatches();
});

// Initial load and automatic refresh every 60 seconds
loadMatches();
setInterval(loadMatches, 60000);