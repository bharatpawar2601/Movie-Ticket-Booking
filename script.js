// ==========================================
// CinePulse — Real-Time Movie Booking Engine
// ==========================================

// Movie Database (preserves exact movies + enriched metadata)
const movies = {
    avengers: {
        name: "Avengers: Endgame",
        genre: "Action / Adventure",
        duration: "3 Hours 2 Minutes",
        rating: "8.4/10",
        language: "English / Hindi",
        cert: "UA 13+",
        format: "IMAX 3D",
        screen: "Screen 1 • Dolby Atmos",
        poster: "poster-avengers.jpg",
        synopsis: "The surviving heroes assemble one final time across space and time for an unforgettable cosmic showdown.",
        times: ["09:00 AM", "12:30 PM", "04:00 PM", "08:00 PM"]
    },
    avatar: {
        name: "Avatar: The Way of Water",
        genre: "Sci-Fi / Adventure",
        duration: "3 Hours 12 Minutes",
        rating: "7.5/10",
        language: "English / Hindi",
        cert: "UA 13+",
        format: "4DX 3D",
        screen: "Screen 2 • Laser 3D",
        poster: "poster-avatar.jpg",
        synopsis: "A family journeys beyond the forests into breathtaking bioluminescent ocean realms to protect their home.",
        times: ["10:00 AM", "01:30 PM", "05:00 PM", "09:00 PM"]
    },
    interstellar: {
        name: "Interstellar",
        genre: "Sci-Fi / Drama",
        duration: "2 Hours 49 Minutes",
        rating: "8.7/10",
        language: "English / Hindi",
        cert: "UA",
        format: "IMAX 70mm",
        screen: "Screen 1 • IMAX Laser",
        poster: "poster-interstellar.jpg",
        synopsis: "Explorers travel through a wormhole beyond our galaxy in a daring mission to secure humanity's future.",
        times: ["09:30 AM", "12:30 PM", "04:30 PM", "08:30 PM"]
    },
    jawan: {
        name: "Jawan",
        genre: "Action / Thriller",
        duration: "2 Hours 49 Minutes",
        rating: "7.0/10",
        language: "Hindi",
        cert: "UA",
        format: "DOLBY 2D",
        screen: "Screen 3 • Dolby Atmos",
        poster: "poster-jawan.jpg",
        synopsis: "A relentless vigilante sets out to right deep-rooted wrongs in a high-octane thriller packed with twists.",
        times: ["10:00 AM", "01:00 PM", "04:00 PM", "07:30 PM"]
    },
    dangal: {
        name: "Dangal",
        genre: "Sports / Drama",
        duration: "2 Hours 41 Minutes",
        rating: "8.3/10",
        language: "Hindi",
        cert: "U",
        format: "HD 2D",
        screen: "Screen 4 • Prime Hall",
        poster: "poster-dangal.jpg",
        synopsis: "An inspiring true story of grit, discipline, and triumph as a father trains his daughters into champions.",
        times: ["09:00 AM", "12:00 PM", "03:30 PM", "07:00 PM"]
    }
};

// Optional Snacks Catalog
const snacksCatalog = [
    { id: "salted", name: "Salted Popcorn", desc: "Regular warm buttered tub", price: 140, emoji: "🍿" },
    { id: "caramel", name: "Caramel Popcorn", desc: "Crunchy golden glaze", price: 180, emoji: "🍯" },
    { id: "nachos", name: "Nachos & Salsa", desc: "Crispy chips + cheese dip", price: 160, emoji: "🌮" },
    { id: "cola", name: "Chilled Cold Drink", desc: "Large 500ml fountain cup", price: 90, emoji: "🥤" },
    { id: "combo", name: "Cinema Duo Combo", desc: "Large popcorn + 2 drinks", price: 260, emoji: "🎁" }
];

// Theater Seat Layout (68 seats total — supports up to 20 selected tickets easily)
const seatLayout = [
    { tier: "Classic Rows • ₹Standard", rows: ["A", "B"], cols: 12, isRecliner: false },
    { tier: "Prime Center Rows", rows: ["C", "D", "E"], cols: 12, isRecliner: false },
    { tier: "Luxury Recliner Row", rows: ["F"], cols: 8, isRecliner: true }
];

// Booking State
const STORAGE_KEY = "cinepulse_bookings_v1";
let selectedTime = "";
let selectedSeats = [];
let activeGenre = "all";
let searchQuery = "";
let snackQuantities = {};
let holdSeconds = 600;
let holdInterval = null;

// DOM Refs
const dateInput = document.getElementById("bookingDate");
const citySelect = document.getElementById("citySelect");
const movieSelect = document.getElementById("movie");

// Helper: Local Today String (YYYY-MM-DD)
function getTodayString() {
    const now = new Date();
    return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0")
    ].join("-");
}

function getDateOffsetString(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
    ].join("-");
}

function formatReadableDate(dateStr) {
    if (!dateStr) return "—";
    return new Date(dateStr + "T00:00:00").toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

// Deterministic hash for stable per-show seat occupancy & availability status
function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

// Parse "04:30 PM" to minutes since midnight
function parseShowMinutes(timeStr) {
    const [clock, period] = timeStr.split(" ");
    let [hours, minutes] = clock.split(":").map(Number);
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    return hours * 60 + minutes;
}

// Toast Notification
function showToast(message, type = "info") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    const icon = type === "error" ? "⚠️" : type === "success" ? "✅" : "ℹ️";
    toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(20px)";
        toast.style.transition = "all 0.25s ease";
        setTimeout(() => toast.remove(), 260);
    }, 3200);
}

// Exact Age-Wise Pricing Rule (preserved 100% from original code)
function getTicketPricing(age) {
    if (age < 5) {
        return { price: 0, discount: 0, finalPrice: 0, category: "Free Ticket", tag: "FREE" };
    }
    if (age < 18) {
        const price = 120;
        const discount = price * 0.10;
        return { price, discount, finalPrice: price - discount, category: "Child Ticket", tag: "10% OFF" };
    }
    if (age <= 25) {
        const price = 200;
        const discount = price * 0.10;
        return { price, discount, finalPrice: price - discount, category: "Young Adult Ticket", tag: "10% OFF" };
    }
    if (age < 60) {
        return { price: 200, discount: 0, finalPrice: 200, category: "Adult Ticket", tag: "Standard" };
    }
    return { price: 150, discount: 0, finalPrice: 150, category: "Senior Citizen Ticket", tag: "Senior" };
}

// ==========================================
// Initialization
// ==========================================
function init() {
    const todayStr = getTodayString();
    dateInput.min = todayStr;
    dateInput.value = todayStr;

    startLiveClock();
    renderDateStrip();
    renderMoviesGrid();
    renderSnacksGrid();
    setupEventListeners();
    updateHistoryBadge();
    updateSidebarSummary();
}

function startLiveClock() {
    const clockEl = document.getElementById("liveClock");
    const tick = () => {
        const now = new Date();
        clockEl.textContent = now.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true
        });
    };
    tick();
    setInterval(tick, 1000);
}

function setupEventListeners() {
    // Search & Genre Filter
    document.getElementById("movieSearch").addEventListener("input", (e) => {
        searchQuery = e.target.value.trim().toLowerCase();
        renderMoviesGrid();
    });

    document.getElementById("genreFilters").addEventListener("click", (e) => {
        const btn = e.target.closest(".filter-chip");
        if (!btn) return;
        document.querySelectorAll(".filter-chip").forEach(c => c.classList.remove("active"));
        btn.classList.add("active");
        activeGenre = btn.dataset.genre;
        renderMoviesGrid();
    });

    // City selector
    citySelect.addEventListener("change", () => {
        document.getElementById("cityHeading").textContent = citySelect.value;
        document.getElementById("sumCity").textContent = citySelect.value;
        showToast(`Switched cinema city to ${citySelect.value}`, "info");
    });

    // History modal controls
    document.getElementById("openHistoryBtn").addEventListener("click", openHistoryModal);
    document.getElementById("closeHistoryBtn").addEventListener("click", closeHistoryModal);
    document.getElementById("doneHistoryBtn").addEventListener("click", closeHistoryModal);
    document.getElementById("clearHistoryBtn").addEventListener("click", () => {
        localStorage.removeItem(STORAGE_KEY);
        updateHistoryBadge();
        renderHistoryList();
        showToast("Cleared saved booking history", "info");
    });
    document.getElementById("historyModal").addEventListener("click", (e) => {
        if (e.target.id === "historyModal") closeHistoryModal();
    });
}

// ==========================================
// Now Showing Movie Cards
// ==========================================
function renderMoviesGrid() {
    const grid = document.getElementById("moviesGrid");
    const selectedKey = movieSelect.value;

    const entries = Object.entries(movies).filter(([_, m]) => {
        const matchGenre = activeGenre === "all" || m.genre.toLowerCase().includes(activeGenre.toLowerCase());
        const matchSearch = !searchQuery ||
            m.name.toLowerCase().includes(searchQuery) ||
            m.genre.toLowerCase().includes(searchQuery) ||
            m.language.toLowerCase().includes(searchQuery);
        return matchGenre && matchSearch;
    });

    if (entries.length === 0) {
        grid.innerHTML = `<div class="empty-catalog">No movies match your search. Try clearing the filter.</div>`;
        return;
    }

    grid.innerHTML = entries.map(([key, m]) => `
        <article class="movie-card ${key === selectedKey ? "selected" : ""}" onclick="selectMovieFromCard('${key}')">
            <div class="poster-wrap">
                <img src="${m.poster}" alt="${m.name} poster" loading="lazy">
                <div class="poster-overlay">
                    <div class="poster-top">
                        <span class="rating-badge">⭐ ${m.rating.split("/")[0]}</span>
                        <span class="format-badge">${m.format}</span>
                    </div>
                    <div class="poster-bottom">
                        <span class="cert-pill">${m.cert}</span>
                    </div>
                </div>
            </div>
            <div class="movie-card-body">
                <h3>${m.name}</h3>
                <div class="movie-card-meta">${m.genre} • ${m.duration.replace("Hours", "h").replace("Hour", "h").replace("Minutes", "m")}</div>
                <div class="movie-card-lang">${m.language}</div>
                <button type="button" class="card-book-btn">
                    ${key === selectedKey ? "✓ Selected" : "Select & Book"}
                </button>
            </div>
        </article>
    `).join("");
}

function selectMovieFromCard(key) {
    movieSelect.value = key;
    updateMovie();
    document.getElementById("bookingStudio").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ==========================================
// Step 1: Update Movie Spotlight
// ==========================================
function updateMovie() {
    const movieKey = movieSelect.value;
    const details = document.getElementById("movieDetails");

    selectedTime = "";
    selectedSeats = [];
    stopHoldTimer();
    renderMoviesGrid();

    if (!movieKey) {
        details.innerHTML = `
            <div class="spotlight-placeholder">
                <span class="placeholder-icon">🍿</span>
                <p>Select a movie to preview synopsis, rating, format, and showtimes.</p>
            </div>
        `;
        updateSlots();
        renderSeatMap();
        updateSidebarSummary();
        return;
    }

    const movie = movies[movieKey];
    details.innerHTML = `
        <div class="spotlight-inner">
            <img class="spotlight-poster" src="${movie.poster}" alt="${movie.name}">
            <div class="spotlight-info">
                <h4>${movie.name}</h4>
                <div class="spotlight-tags">
                    <span class="tag tag-gold">⭐ ${movie.rating}</span>
                    <span class="tag">${movie.format}</span>
                    <span class="tag">${movie.cert}</span>
                    <span class="tag">${movie.genre}</span>
                </div>
                <p class="spotlight-synopsis">${movie.synopsis}</p>
                <div class="spotlight-meta">
                    <span>⏱️ ${movie.duration}</span>
                    <span>🗣️ ${movie.language}</span>
                    <span>🎭 ${movie.screen}</span>
                </div>
            </div>
        </div>
    `;

    updateSlots();
    renderSeatMap();
    updateSidebarSummary();
}

// ==========================================
// Step 2: Date Strip & Live Showtimes
// ==========================================
function renderDateStrip() {
    const strip = document.getElementById("dateStrip");
    const activeVal = dateInput.value;
    let html = "";

    for (let i = 0; i < 7; i++) {
        const dStr = getDateOffsetString(i);
        const dObj = new Date(dStr + "T00:00:00");
        const dayLabel = i === 0 ? "TODAY" : i === 1 ? "TMRW" : dObj.toLocaleDateString("en-US", { weekday: "short" });
        const dayNum = dObj.getDate();
        const month = dObj.toLocaleDateString("en-US", { month: "short" });
        html += `
            <button type="button" class="date-pill ${dStr === activeVal ? "active" : ""}" onclick="pickDate('${dStr}')">
                <span>${dayLabel}</span>
                <strong>${dayNum}</strong>
                <small>${month}</small>
            </button>
        `;
    }
    strip.innerHTML = html;
}

function pickDate(dateStr) {
    dateInput.value = dateStr;
    renderDateStrip();
    updateSlots();
}

function onDateInputChange() {
    const todayStr = getTodayString();
    if (dateInput.value && dateInput.value < todayStr) {
        dateInput.value = todayStr;
        showToast("Past dates cannot be selected.", "error");
    }
    renderDateStrip();
    updateSlots();
}

function updateSlots() {
    const movieKey = movieSelect.value;
    const date = dateInput.value;
    const slots = document.getElementById("slots");
    const title = document.getElementById("scheduleTitle");

    slots.innerHTML = "";
    selectedTime = "";
    selectedSeats = [];
    stopHoldTimer();

    if (!movieKey || !date) {
        title.textContent = "Select a movie and date first.";
        renderSeatMap();
        updateSidebarSummary();
        return;
    }

    const movie = movies[movieKey];
    const todayStr = getTodayString();
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    title.textContent = `${movie.name} — Available Shows (${formatReadableDate(date)})`;

    let availableCount = 0;

    movie.times.forEach((time) => {
        if (date === todayStr && parseShowMinutes(time) <= currentMinutes) {
            return;
        }
        availableCount++;

        const occupiedCount = getOccupiedSeats(movieKey, date, time).size;
        const pct = occupiedCount / 68;
        let statusClass = "green";
        let statusText = "Available";
        if (pct > 0.65) {
            statusClass = "red";
            statusText = "Almost Full";
        } else if (pct > 0.38) {
            statusClass = "amber";
            statusText = "Filling Fast";
        }

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "slot-btn";
        btn.innerHTML = `
            <span class="slot-time">${time}</span>
            <span class="slot-screen">${movie.screen.split("•")[0].trim()} • ${movie.format}</span>
            <span class="slot-status ${statusClass}"><i class="dot dot-${statusClass}"></i> ${statusText}</span>
        `;

        btn.onclick = () => {
            document.querySelectorAll(".slot-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            selectedTime = time;
            selectedSeats = [];
            renderSeatMap();
            syncTicketInputsWithSeats();
            startHoldTimer();
            updateSidebarSummary();
        };

        slots.appendChild(btn);
    });

    if (availableCount === 0) {
        title.textContent = "No more shows available for today.";
        const tomorrowStr = getDateOffsetString(1);
        slots.innerHTML = `
            <div class="no-shows-box">
                <span>All shows for today have already started. Check tomorrow's schedule!</span>
                <button type="button" class="btn btn-primary btn-sm" onclick="pickDate('${tomorrowStr}')">
                    Switch to Tomorrow →
                </button>
            </div>
        `;
    }

    renderSeatMap();
    updateSidebarSummary();
}

// ==========================================
// Step 3: Interactive Seat Map
// ==========================================
function getOccupiedSeats(movieKey, date, time) {
    const occupied = new Set();
    const seed = hashString(`${movieKey}_${date}_${time}`);
    seatLayout.forEach((group, gIdx) => {
        group.rows.forEach((row, rIdx) => {
            for (let col = 1; col <= group.cols; col++) {
                const v = (seed + gIdx * 31 + rIdx * 17 + col * 13) % 10;
                if (v < 3) { // ~30% realistically pre-sold
                    occupied.add(`${row}${col}`);
                }
            }
        });
    });
    return occupied;
}

function renderSeatMap() {
    const container = document.getElementById("seatMap");
    const movieKey = movieSelect.value;
    const date = dateInput.value;

    if (!movieKey || !selectedTime || !date) {
        container.innerHTML = `<p class="seat-placeholder">Select a movie and showtime above to load live seat availability.</p>`;
        return;
    }

    const occupied = getOccupiedSeats(movieKey, date, selectedTime);
    let html = "";

    seatLayout.forEach((group) => {
        html += `<div class="seat-tier-label">${group.tier.replace("₹Standard", "Standard Tiers")}</div>`;
        group.rows.forEach((row) => {
            html += `<div class="seat-row"><span class="row-label">${row}</span>`;
            const half = Math.floor(group.cols / 2);
            for (let col = 1; col <= group.cols; col++) {
                if (col === half + 1) {
                    html += `<span class="seat-aisle" aria-hidden="true"></span>`;
                }
                const seatId = `${row}${col}`;
                const isOccupied = occupied.has(seatId);
                const isSelected = selectedSeats.includes(seatId);
                const classes = ["seat-btn"];
                if (group.isRecliner) classes.push("recliner");
                if (isOccupied) classes.push("occupied");
                if (isSelected) classes.push("selected");

                html += `
                    <button type="button"
                        class="${classes.join(" ")}"
                        data-seat="${seatId}"
                        ${isOccupied ? "disabled" : ""}
                        title="Seat ${seatId}${isOccupied ? " (Sold)" : ""}"
                        onclick="toggleSeat('${seatId}')">
                        ${col}
                    </button>
                `;
            }
            html += `<span class="row-label">${row}</span></div>`;
        });
    });

    container.innerHTML = html;
}

function toggleSeat(seatId) {
    const idx = selectedSeats.indexOf(seatId);
    if (idx > -1) {
        selectedSeats.splice(idx, 1);
    } else {
        if (selectedSeats.length >= 20) {
            showToast("Maximum 20 seats allowed per booking.", "error");
            return;
        }
        selectedSeats.push(seatId);
    }

    selectedSeats.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    renderSeatMap();

    // Sync ticket count & keep already typed ages intact
    document.getElementById("tickets").value = selectedSeats.length || "";
    syncTicketInputsWithSeats();
    updateSidebarSummary();
}

function autoAssignSeats(count) {
    const movieKey = movieSelect.value;
    const date = dateInput.value;
    if (!movieKey || !selectedTime || !date) return;

    const occupied = getOccupiedSeats(movieKey, date, selectedTime);
    if (selectedSeats.length === count) return;

    // Preserve currently picked seats if <= count
    let nextSeats = selectedSeats.slice(0, count);
    if (nextSeats.length < count) {
        const orderedRows = ["D", "C", "E", "B", "A", "F"];
        for (const row of orderedRows) {
            const cols = row === "F" ? 8 : 12;
            for (let col = 1; col <= cols; col++) {
                const seatId = `${row}${col}`;
                if (!occupied.has(seatId) && !nextSeats.includes(seatId)) {
                    nextSeats.push(seatId);
                    if (nextSeats.length === count) break;
                }
            }
            if (nextSeats.length === count) break;
        }
    }
    selectedSeats = nextSeats.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    renderSeatMap();
}

function syncTicketInputsWithSeats() {
    const existingAges = Array.from(document.querySelectorAll(".age")).map(el => el.value);
    const count = selectedSeats.length;
    const ageInputs = document.getElementById("ageInputs");

    if (count === 0) {
        ageInputs.innerHTML = "";
        return;
    }

    let html = "";
    for (let i = 0; i < count; i++) {
        const prevVal = existingAges[i] ?? "";
        const seatLabel = selectedSeats[i] ? `<span class="seat-chip">${selectedSeats[i]}</span>` : "";
        html += `
            <div class="age-box">
                <div class="age-box-head">
                    <h4>🎟️ Ticket ${i + 1}</h4>
                    ${seatLabel}
                </div>
                <label for="age-${i}">Guest Age (0 – 120)</label>
                <input type="number"
                    id="age-${i}"
                    class="age"
                    value="${prevVal}"
                    placeholder="Enter age of person ${i + 1}"
                    min="0"
                    max="120"
                    oninput="updateAgePreview(${i})">
                <div class="age-preview" id="age-preview-${i}">Enter age to preview price</div>
            </div>
        `;
    }
    ageInputs.innerHTML = html;

    for (let i = 0; i < count; i++) {
        if (existingAges[i] !== undefined && existingAges[i] !== "") {
            updateAgePreview(i);
        }
    }
}

// ==========================================
// Step 4: Ticket Stepper & Age Inputs
// ==========================================
function stepTickets(delta) {
    const input = document.getElementById("tickets");
    const current = parseInt(input.value, 10) || 0;
    const next = Math.max(1, Math.min(20, current + delta));
    input.value = next;
    generateInputs();
}

function generateInputs() {
    const ticketsEl = document.getElementById("tickets");
    const n = Number(ticketsEl.value);
    const ageInputs = document.getElementById("ageInputs");

    document.getElementById("result").style.display = "none";

    if (!Number.isInteger(n) || n < 1 || n > 20) {
        ticketsEl.classList.add("input-invalid");
        setTimeout(() => ticketsEl.classList.remove("input-invalid"), 400);
        showToast("Please enter tickets between 1 and 20!", "error");
        return;
    }

    const existingAges = Array.from(document.querySelectorAll(".age")).map(el => el.value);

    if (selectedTime && movieSelect.value) {
        autoAssignSeats(n);
    }

    let html = "";
    for (let i = 0; i < n; i++) {
        const prevVal = existingAges[i] ?? "";
        const seatLabel = selectedSeats[i] ? `<span class="seat-chip">${selectedSeats[i]}</span>` : "";
        html += `
            <div class="age-box">
                <div class="age-box-head">
                    <h4>🎟️ Ticket ${i + 1}</h4>
                    ${seatLabel}
                </div>
                <label for="age-${i}">Guest Age (0 – 120)</label>
                <input type="number"
                    id="age-${i}"
                    class="age"
                    value="${prevVal}"
                    placeholder="Enter age of person ${i + 1}"
                    min="0"
                    max="120"
                    oninput="updateAgePreview(${i})">
                <div class="age-preview" id="age-preview-${i}">Enter age to preview price</div>
            </div>
        `;
    }
    ageInputs.innerHTML = html;

    for (let i = 0; i < n; i++) {
        if (existingAges[i] !== undefined && existingAges[i] !== "") {
            updateAgePreview(i);
        }
    }

    updateSidebarSummary();
    showToast(`Added ${n} ticket detail card${n > 1 ? "s" : ""}`, "success");
}

function updateAgePreview(index) {
    const input = document.getElementById(`age-${index}`);
    const preview = document.getElementById(`age-preview-${index}`);
    if (!input || !preview) return;

    const raw = input.value.trim();
    if (raw === "") {
        preview.className = "age-preview";
        preview.textContent = "Enter age to preview price";
        updateSidebarSummary();
        return;
    }

    const age = Number(raw);
    if (!Number.isInteger(age) || age < 0 || age > 120) {
        preview.className = "age-preview warn";
        preview.textContent = "Enter valid age (0–120)";
        updateSidebarSummary();
        return;
    }

    const info = getTicketPricing(age);
    preview.className = "age-preview valid";
    preview.textContent = info.finalPrice === 0
        ? `${info.category} • FREE`
        : `${info.category} • ₹${info.finalPrice.toFixed(0)} (${info.tag})`;

    updateSidebarSummary();
}

// ==========================================
// Step 5: Optional Snacks & Beverages
// ==========================================
function renderSnacksGrid() {
    const grid = document.getElementById("snacksGrid");
    grid.innerHTML = snacksCatalog.map(item => {
        const qty = snackQuantities[item.id] || 0;
        return `
            <div class="snack-card ${qty > 0 ? "active" : ""}">
                <div class="snack-top">
                    <div class="snack-emoji">${item.emoji}</div>
                    <div class="snack-info">
                        <h4>${item.name}</h4>
                        <p>${item.desc}</p>
                    </div>
                </div>
                <div class="snack-bottom">
                    <span class="snack-price">₹${item.price}</span>
                    <div class="snack-qty">
                        <button type="button" onclick="updateSnack('${item.id}', -1)" aria-label="Remove ${item.name}">−</button>
                        <span>${qty}</span>
                        <button type="button" onclick="updateSnack('${item.id}', 1)" aria-label="Add ${item.name}">+</button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

function updateSnack(id, delta) {
    const next = Math.max(0, Math.min(10, (snackQuantities[id] || 0) + delta));
    snackQuantities[id] = next;
    renderSnacksGrid();
    updateSidebarSummary();
}

function getSnacksTotal() {
    let total = 0;
    const items = [];
    snacksCatalog.forEach(s => {
        const q = snackQuantities[s.id] || 0;
        if (q > 0) {
            total += q * s.price;
            items.push({ ...s, qty: q, subtotal: q * s.price });
        }
    });
    return { total, items };
}

// ==========================================
// Live Seat Hold Countdown Timer
// ==========================================
function startHoldTimer() {
    stopHoldTimer();
    holdSeconds = 600;
    const timerBox = document.getElementById("holdTimer");
    const countdownEl = document.getElementById("holdCountdown");
    timerBox.hidden = false;

    const draw = () => {
        const m = String(Math.floor(holdSeconds / 60)).padStart(2, "0");
        const s = String(holdSeconds % 60).padStart(2, "0");
        countdownEl.textContent = `${m}:${s}`;
    };
    draw();

    holdInterval = setInterval(() => {
        holdSeconds--;
        if (holdSeconds <= 0) {
            stopHoldTimer();
            showToast("Your seat hold expired. Please re-select a showtime.", "info");
            return;
        }
        draw();
    }, 1000);
}

function stopHoldTimer() {
    if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
    }
    const timerBox = document.getElementById("holdTimer");
    if (timerBox) timerBox.hidden = true;
}

// ==========================================
// Sticky Sidebar Live Totals
// ==========================================
function updateSidebarSummary() {
    const movieKey = movieSelect.value;
    const date = dateInput.value;
    const sidebarMovie = document.getElementById("sidebarMovie");

    if (movieKey && movies[movieKey]) {
        const m = movies[movieKey];
        sidebarMovie.innerHTML = `
            <img class="mini-poster-img" src="${m.poster}" alt="${m.name}">
            <div>
                <strong id="sumMovieName">${m.name}</strong>
                <p id="sumMovieMeta">${m.format} • ${m.language}</p>
            </div>
        `;
    } else {
        sidebarMovie.innerHTML = `
            <div class="mini-poster-placeholder">🎬</div>
            <div>
                <strong id="sumMovieName">No movie selected</strong>
                <p id="sumMovieMeta">Choose a movie to begin</p>
            </div>
        `;
    }

    document.getElementById("sumCity").textContent = citySelect.value;
    document.getElementById("sumDate").textContent = formatReadableDate(date);
    document.getElementById("sumTime").textContent = selectedTime || "—";
    document.getElementById("sumSeats").textContent = selectedSeats.length ? selectedSeats.join(", ") : "—";

    const ages = Array.from(document.querySelectorAll(".age"));
    document.getElementById("sumTickets").textContent = ages.length;

    let subtotal = 0;
    let totalDiscount = 0;
    let filledCount = 0;

    ages.forEach(input => {
        const raw = input.value.trim();
        const age = Number(raw);
        if (raw !== "" && Number.isInteger(age) && age >= 0 && age <= 120) {
            const p = getTicketPricing(age);
            subtotal += p.price;
            totalDiscount += p.discount;
            filledCount++;
        }
    });

    const snacks = getSnacksTotal();
    const snacksRow = document.getElementById("sumSnacksRow");
    if (snacks.total > 0) {
        snacksRow.hidden = false;
        document.getElementById("sumSnacks").textContent = `₹${snacks.total.toFixed(2)}`;
    } else {
        snacksRow.hidden = true;
    }

    const finalTotal = subtotal - totalDiscount + snacks.total;

    document.getElementById("sumSubtotal").textContent = `₹${subtotal.toFixed(2)}`;
    document.getElementById("sumDiscount").textContent = `− ₹${totalDiscount.toFixed(2)}`;
    document.getElementById("sumTotal").textContent = `₹${finalTotal.toFixed(2)}`;

    const hintEl = document.getElementById("sumHint");
    if (ages.length === 0) {
        hintEl.textContent = "Add ticket details & ages to calculate your exact final total.";
    } else if (filledCount < ages.length) {
        hintEl.textContent = `${ages.length - filledCount} guest age(s) remaining for live pricing.`;
    } else {
        hintEl.textContent = "Ready! Click Confirm to generate your printable E-Ticket.";
    }
}

// ==========================================
// Deterministic QR Code SVG Generator (Offline-safe!)
// ==========================================
function generateQRCodeSVG(seedText) {
    const size = 21;
    const seed = hashString(seedText);
    const cells = [];

    const drawFinder = (r0, c0) => {
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c < 7; c++) {
                const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
                const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
                if (isBorder || isInner) {
                    cells.push(`<rect x="${c0 + c}" y="${r0 + r}" width="1" height="1" fill="#0b1020"/>`);
                }
            }
        }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const inTopLeft = r < 8 && c < 8;
            const inTopRight = r < 8 && c >= size - 8;
            const inBottomLeft = r >= size - 8 && c < 8;
            if (inTopLeft || inTopRight || inBottomLeft) continue;
            const bit = ((seed + r * 37 + c * 91 + (r * c) * 13) % 7) < 3;
            if (bit) {
                cells.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#0b1020"/>`);
            }
        }
    }

    return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
        <rect width="${size}" height="${size}" fill="#ffffff"/>
        ${cells.join("")}
    </svg>`;
}

// ==========================================
// Confirm & Calculate Total E-Ticket
// ==========================================
function calculateTotal() {
    const movieKey = movieSelect.value;
    const date = dateInput.value;
    const ages = document.querySelectorAll(".age");
    const todayStr = getTodayString();

    // Validation with friendly toasts + smooth scrolling
    if (!movieKey) {
        movieSelect.classList.add("input-invalid");
        setTimeout(() => movieSelect.classList.remove("input-invalid"), 400);
        movieSelect.scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("Please select a movie first!", "error");
        return;
    }

    if (!date || date < todayStr) {
        showToast("Please select a valid booking date!", "error");
        return;
    }

    if (!selectedTime) {
        document.getElementById("slots").scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("Please choose an available show timing!", "error");
        return;
    }

    if (ages.length === 0) {
        document.getElementById("tickets").scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("Please add ticket details first!", "error");
        return;
    }

    let ticketSubtotal = 0;
    let totalDiscount = 0;
    let ticketsHTML = "";
    const guestSummary = [];

    for (let i = 0; i < ages.length; i++) {
        const ageValue = ages[i].value.trim();
        const age = Number(ageValue);

        if (ageValue === "" || !Number.isInteger(age) || age < 0 || age > 120) {
            ages[i].classList.add("input-invalid");
            setTimeout(() => ages[i].classList.remove("input-invalid"), 400);
            ages[i].focus();
            showToast(`Please enter a valid age (0–120) for Ticket ${i + 1}`, "error");
            return;
        }

        const p = getTicketPricing(age);
        ticketSubtotal += p.price;
        totalDiscount += p.discount;
        const seatName = selectedSeats[i] || `AUTO-${i + 1}`;
        guestSummary.push({ seat: seatName, age, category: p.category, finalPrice: p.finalPrice });

        ticketsHTML += `
            <div class="ticket-item-card">
                <h4><span>🎟️ Ticket ${i + 1}</span><span class="seat-chip">${seatName}</span></h4>
                <p><span>Age</span><strong>${age} Years</strong></p>
                <p><span>Category</span><strong>${p.category}</strong></p>
                <p><span>Original Price</span><strong>₹${p.price.toFixed(2)}</strong></p>
                <p><span>Discount</span><strong>₹${p.discount.toFixed(2)}</strong></p>
                <p class="final-line"><span>Final Price</span><strong>₹${p.finalPrice.toFixed(2)}</strong></p>
            </div>
        `;
    }

    const snacks = getSnacksTotal();
    const ticketFinal = ticketSubtotal - totalDiscount;
    const grandTotal = ticketFinal + snacks.total;
    const movie = movies[movieKey];
    const city = citySelect.value;

    const formattedDate = new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });

    const bookingId = "MOV" + Date.now().toString().slice(-8);
    const seatsText = selectedSeats.length ? selectedSeats.join(", ") : `${ages.length} Auto-Assigned`;

    const snacksHTML = snacks.items.length > 0 ? `
        <h3 class="eticket-subhead">🍿 Food &amp; Beverages Pre-Order</h3>
        <div class="tickets-breakdown-grid">
            ${snacks.items.map(item => `
                <div class="ticket-item-card" style="border-left-color: var(--accent-gold);">
                    <h4><span>${item.emoji} ${item.name}</span><span>× ${item.qty}</span></h4>
                    <p><span>Unit Price</span><strong>₹${item.price.toFixed(2)}</strong></p>
                    <p class="final-line"><span>Subtotal</span><strong>₹${item.subtotal.toFixed(2)}</strong></p>
                </div>
            `).join("")}
        </div>
    ` : "";

    const resultBox = document.getElementById("result");
    resultBox.innerHTML = `
        <div class="eticket-shell">
            <div class="eticket-banner">
                <span class="success-badge">✅ Booking Confirmed • Demo E-Ticket Ready</span>
                <span class="mono" style="font-size:13px; color:var(--text-secondary);">Issued: ${new Date().toLocaleString("en-IN")}</span>
            </div>

            <div class="ticket-pass">
                <div class="pass-main">
                    <img class="pass-poster" src="${movie.poster}" alt="${movie.name}">
                    <div>
                        <div class="pass-title-row">
                            <h3>${movie.name}</h3>
                            <span class="format-badge">${movie.format}</span>
                        </div>
                        <p style="font-size:13px; color:var(--text-secondary);">${movie.genre} • ${movie.language} • ${movie.cert}</p>
                        <div class="pass-grid">
                            <div class="pass-field">
                                <span>City / Hall</span>
                                <strong>${city}</strong>
                            </div>
                            <div class="pass-field">
                                <span>Date</span>
                                <strong>${formattedDate}</strong>
                            </div>
                            <div class="pass-field">
                                <span>Show Time</span>
                                <strong>${selectedTime}</strong>
                            </div>
                            <div class="pass-field">
                                <span>Screen</span>
                                <strong>${movie.screen.split("•")[0].trim()}</strong>
                            </div>
                            <div class="pass-field">
                                <span>Tickets</span>
                                <strong>${ages.length} Guest${ages.length > 1 ? "s" : ""}</strong>
                            </div>
                            <div class="pass-field">
                                <span>Seats</span>
                                <strong class="mono">${seatsText}</strong>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="pass-stub">
                    <div class="qr-box" aria-label="Digital Ticket QR Code">
                        ${generateQRCodeSVG(bookingId + seatsText)}
                    </div>
                    <span class="booking-id-tag">${bookingId}</span>
                    <small>Scan at theater entrance</small>
                </div>
            </div>

            <h3 class="eticket-subhead">🎟️ Individual Ticket Details</h3>
            <div class="tickets-breakdown-grid">
                ${ticketsHTML}
            </div>

            ${snacksHTML}

            <div class="payment-summary-box">
                <h3 style="margin-bottom:14px;">💰 Payment Details</h3>
                <div class="pay-lines">
                    <div class="pay-stat">
                        <span>Total Tickets</span>
                        <strong>${ages.length}</strong>
                    </div>
                    <div class="pay-stat">
                        <span>Ticket Subtotal</span>
                        <strong>₹${ticketSubtotal.toFixed(2)}</strong>
                    </div>
                    <div class="pay-stat saving">
                        <span>🎉 You Saved</span>
                        <strong>₹${totalDiscount.toFixed(2)}</strong>
                    </div>
                    ${snacks.total > 0 ? `
                    <div class="pay-stat">
                        <span>Snacks Total</span>
                        <strong>₹${snacks.total.toFixed(2)}</strong>
                    </div>` : ""}
                    <div class="pay-stat grand">
                        <span>Total Amount</span>
                        <strong>₹${grandTotal.toFixed(2)}</strong>
                    </div>
                </div>

                <div class="eticket-actions">
                    <button type="button" class="btn btn-secondary" onclick="window.print()">
                        🖨️ Print / Save E-Ticket
                    </button>
                    <button type="button" class="btn btn-glass" onclick="openHistoryModal()">
                        📜 View My Bookings
                    </button>
                    <button type="button" class="btn btn-outline-danger" onclick="resetCalculator()">
                        Book Another Movie
                    </button>
                </div>

                <p class="demo-note"><strong>Note:</strong> This is a demo booking. No actual ticket or payment has been processed. Thank you for booking with CinePulse! 🎬</p>
            </div>
        </div>
    `;

    // Save booking to localStorage
    saveBookingToHistory({
        bookingId,
        movie: movie.name,
        city,
        date: formattedDate,
        time: selectedTime,
        seats: seatsText,
        tickets: ages.length,
        discount: totalDiscount,
        total: grandTotal
    });

    stopHoldTimer();
    resultBox.style.display = "block";
    resultBox.scrollIntoView({ behavior: "smooth", block: "start" });
    showToast(`E-Ticket ${bookingId} generated!`, "success");
}

// ==========================================
// Booking History (localStorage)
// ==========================================
function getBookingsHistory() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function saveBookingToHistory(entry) {
    const list = getBookingsHistory();
    list.unshift(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
    updateHistoryBadge();
}

function updateHistoryBadge() {
    document.getElementById("historyCount").textContent = getBookingsHistory().length;
}

function openHistoryModal() {
    renderHistoryList();
    const modal = document.getElementById("historyModal");
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
}

function closeHistoryModal() {
    const modal = document.getElementById("historyModal");
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
}

function renderHistoryList() {
    const container = document.getElementById("historyList");
    const list = getBookingsHistory();

    if (list.length === 0) {
        container.innerHTML = `<div class="empty-history">No saved bookings yet. Complete a demo booking to see your digital ticket history here!</div>`;
        return;
    }

    container.innerHTML = list.map(b => `
        <div class="history-item">
            <div class="history-item-top">
                <strong>${b.movie}</strong>
                <span class="booking-id-tag">${b.bookingId}</span>
            </div>
            <p>📍 ${b.city} • 📅 ${b.date} • 🕒 ${b.time}</p>
            <p>💺 Seats: <span class="mono">${b.seats}</span> (${b.tickets} ticket${b.tickets > 1 ? "s" : ""})</p>
            <p style="margin-top:6px; color:#34d399; font-weight:700;">Total Paid: ₹${b.total.toFixed(2)} ${b.discount > 0 ? `(Saved ₹${b.discount.toFixed(2)})` : ""}</p>
        </div>
    `).join("");
}

// ==========================================
// Reset All
// ==========================================
function resetCalculator() {
    movieSelect.value = "";
    dateInput.value = getTodayString();
    document.getElementById("tickets").value = "";
    document.getElementById("ageInputs").innerHTML = "";
    document.getElementById("result").innerHTML = "";
    document.getElementById("result").style.display = "none";

    selectedTime = "";
    selectedSeats = [];
    snackQuantities = {};

    stopHoldTimer();
    renderDateStrip();
    renderSnacksGrid();
    updateMovie();
    showToast("Booking form reset.", "info");
}

// Start App
init();
