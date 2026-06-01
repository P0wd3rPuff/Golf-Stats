const STORAGE_KEY = "golf-stats-rounds-v2";
const COURSE_API_BASE = "https://api.opengolfapi.org/v1/courses";
const HOLES = 18;
const DEFAULT_PAR = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4];
const CLUB_DISPERSION = {
  driver: { name: "Driver", width: 65 },
  "3wood": { name: "3 Wood", width: 56 },
  "5wood": { name: "5 Wood", width: 50 },
  hybrid: { name: "Hybrid", width: 46 },
  "4iron": { name: "4 Iron", width: 44 },
  "5iron": { name: "5 Iron", width: 40 },
  "6iron": { name: "6 Iron", width: 36 },
  "7iron": { name: "7 Iron", width: 32 },
  "8iron": { name: "8 Iron", width: 28 },
  "9iron": { name: "9 Iron", width: 24 },
  pw: { name: "PW", width: 20 },
  gw: { name: "GW", width: 18 },
  sw: { name: "SW", width: 16 },
  lw: { name: "LW", width: 14 },
};
const YEARLY_BENCHMARKS = {
  "20": { label: "20 HCP", gir: 14, fairway: 46, upDown: 24, putts: 33.1, score: 92 },
  "15": { label: "15 HCP", gir: 23, fairway: 48, upDown: 28, putts: 32.1, score: 87 },
  "10": { label: "10 HCP", gir: 34, fairway: 49, upDown: 32, putts: 31.2, score: 82 },
  "5": { label: "5 HCP", gir: 44, fairway: 51, upDown: 38, putts: 30.2, score: 77 },
  scratch: { label: "Scratch", gir: 58, fairway: 56.5, upDown: 52, putts: 29.4, score: 72 },
  tour: { label: "PGA Tour", gir: 66, fairway: 58.6, upDown: 59, putts: 29.0, score: 69.5 },
};

const state = {
  activePage: "current",
  activeRange: "front",
  currentRound: createRound(),
  savedRounds: loadRounds(),
  courseSearchTimer: null,
};

const elements = {
  pageTitle: document.querySelector("#pageTitle"),
  menuButton: document.querySelector("#menuButton"),
  appMenu: document.querySelector("#appMenu"),
  navButtons: document.querySelectorAll("[data-page-target]"),
  pages: document.querySelectorAll("[data-page]"),
  newRoundButton: document.querySelector("#newRoundButton"),
  courseInput: document.querySelector("#courseInput"),
  dateInput: document.querySelector("#dateInput"),
  roundLengthInput: document.querySelector("#roundLengthInput"),
  handicapInput: document.querySelector("#handicapInput"),
  clubSelect: document.querySelector("#clubSelect"),
  dispersionTotal: document.querySelector("#dispersionTotal"),
  dispersionSides: document.querySelector("#dispersionSides"),
  aimingBuffer: document.querySelector("#aimingBuffer"),
  aimingNote: document.querySelector("#aimingNote"),
  courseSearchStatus: document.querySelector("#courseSearchStatus"),
  courseResults: document.querySelector("#courseResults"),
  girSummary: document.querySelector("#girSummary"),
  girPercent: document.querySelector("#girPercent"),
  fairwaySummary: document.querySelector("#fairwaySummary"),
  fairwayPercent: document.querySelector("#fairwayPercent"),
  upDownSummary: document.querySelector("#upDownSummary"),
  upDownPercent: document.querySelector("#upDownPercent"),
  puttsSummary: document.querySelector("#puttsSummary"),
  puttsAverage: document.querySelector("#puttsAverage"),
  scoreSummary: document.querySelector("#scoreSummary"),
  scoreDetail: document.querySelector("#scoreDetail"),
  holesList: document.querySelector("#holesList"),
  roundsList: document.querySelector("#roundsList"),
  yearlyRounds: document.querySelector("#yearlyRounds"),
  yearlyYear: document.querySelector("#yearlyYear"),
  yearlyGir: document.querySelector("#yearlyGir"),
  yearlyGirCount: document.querySelector("#yearlyGirCount"),
  yearlyFairways: document.querySelector("#yearlyFairways"),
  yearlyFairwaysCount: document.querySelector("#yearlyFairwaysCount"),
  yearlyUpDown: document.querySelector("#yearlyUpDown"),
  yearlyUpDownCount: document.querySelector("#yearlyUpDownCount"),
  yearlyPutts: document.querySelector("#yearlyPutts"),
  yearlyPuttsAvg: document.querySelector("#yearlyPuttsAvg"),
  yearlyAvgScore: document.querySelector("#yearlyAvgScore"),
  yearlyScoreMeta: document.querySelector("#yearlyScoreMeta"),
  benchmarkSelect: document.querySelector("#benchmarkSelect"),
  benchmarkTable: document.querySelector("#benchmarkTable"),
  yearlyRoundsList: document.querySelector("#yearlyRoundsList"),
  clearRoundsButton: document.querySelector("#clearRoundsButton"),
  rangeButtons: document.querySelectorAll("[data-range]"),
};

const pageTitles = {
  current: "Current Round Stats",
  yearly: "Yearly Stats",
};

function createRound() {
  return {
    id: createId(),
    course: "",
    courseId: "",
    courseSource: "",
    handicap: "",
    selectedClub: "driver",
    date: new Date().toISOString().slice(0, 10),
    holesPlayed: 18,
    holes: Array.from({ length: HOLES }, (_, index) => ({
      number: index + 1,
      par: DEFAULT_PAR[index],
      fairway: null,
      gir: false,
      upDownAttempt: false,
      upDownMade: false,
      putts: 0,
      score: 0,
    })),
  };
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `round-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function cloneRound(round) {
  return JSON.parse(JSON.stringify(round));
}

function loadRounds() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveRounds() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.savedRounds));
  } catch {
    // The app still works for the current round if browser storage is unavailable.
  }
}

function persistCurrentRound() {
  const existingIndex = state.savedRounds.findIndex((round) => round.id === state.currentRound.id);
  const snapshot = cloneRound(state.currentRound);

  if (existingIndex >= 0) {
    state.savedRounds[existingIndex] = snapshot;
  } else {
    state.savedRounds.unshift(snapshot);
  }

  saveRounds();
  renderHistory();
  renderYearlyStats();
}

function getVisibleHoles() {
  const scoringHoles = getScoringHoles(state.currentRound);

  if (state.activeRange === "front") {
    return scoringHoles.slice(0, 9);
  }

  if (state.activeRange === "back") {
    return scoringHoles.slice(9);
  }

  return scoringHoles;
}

function getScoringHoles(round) {
  const holesPlayed = Number(round.holesPlayed) || round.holes.length;
  return round.holes.slice(0, Math.min(holesPlayed, round.holes.length));
}

function calculateStats(round) {
  const scoringHoles = getScoringHoles(round);
  const fairwayHoles = scoringHoles.filter((hole) => hole.par !== 3);
  const fairwaysHit = fairwayHoles.filter((hole) => hole.fairway === true).length;
  const girHits = scoringHoles.filter((hole) => hole.gir).length;
  const upDownAttempts = scoringHoles.filter((hole) => hole.upDownAttempt).length;
  const upDownMade = scoringHoles.filter((hole) => hole.upDownAttempt && hole.upDownMade).length;
  const totalPutts = scoringHoles.reduce((sum, hole) => sum + hole.putts, 0);
  const holesWithPutts = scoringHoles.filter((hole) => hole.putts > 0).length;
  const scoredHoles = scoringHoles.filter((hole) => hole.score > 0);
  const totalScore = scoredHoles.reduce((sum, hole) => sum + hole.score, 0);
  const scoredPar = scoredHoles.reduce((sum, hole) => sum + hole.par, 0);

  return {
    fairwaysHit,
    fairwayPossible: fairwayHoles.length,
    girHits,
    girPossible: scoringHoles.length,
    upDownMade,
    upDownAttempts,
    totalPutts,
    puttAverage: holesWithPutts ? totalPutts / holesWithPutts : 0,
    totalScore,
    scoredHoles: scoredHoles.length,
    scoreToPar: scoredHoles.length ? totalScore - scoredPar : 0,
  };
}

function percent(value, possible) {
  return possible ? `${Math.round((value / possible) * 100)}%` : "0%";
}

function render() {
  renderHandicapOptions();
  elements.courseInput.value = state.currentRound.course;
  elements.dateInput.value = state.currentRound.date;
  elements.roundLengthInput.value = String(state.currentRound.holesPlayed || state.currentRound.holes.length);
  elements.handicapInput.value = state.currentRound.handicap || "";
  elements.clubSelect.value = state.currentRound.selectedClub || "driver";
  renderNavigation();

  renderAimAssist();
  renderSummary();
  renderHoles();
  renderHistory();
  renderYearlyStats();
}

function renderHandicapOptions() {
  if (elements.handicapInput.options.length > 1) {
    return;
  }

  for (let handicap = -5; handicap <= 54; handicap += 1) {
    const option = document.createElement("option");
    option.value = String(handicap);
    option.textContent = handicap < 0 ? `+${Math.abs(handicap)}` : String(handicap);
    elements.handicapInput.append(option);
  }
}

function renderNavigation() {
  elements.pageTitle.textContent = pageTitles[state.activePage];
  elements.newRoundButton.hidden = state.activePage !== "current";

  elements.pages.forEach((page) => {
    page.classList.toggle("active", page.dataset.page === state.activePage);
  });

  elements.navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.pageTarget === state.activePage);
  });
}

function renderAimAssist() {
  if (state.currentRound.handicap === "") {
    const club = CLUB_DISPERSION[state.currentRound.selectedClub] || CLUB_DISPERSION.driver;
    elements.dispersionSides.textContent = "--";
    elements.dispersionTotal.textContent = `${club.name} selected`;
    elements.aimingBuffer.textContent = "--";
    elements.aimingNote.textContent = "Enter your handicap to estimate a dispersion window.";
    return;
  }

  const dispersion = calculateDispersion(state.currentRound.handicap, state.currentRound.selectedClub);

  elements.dispersionSides.textContent = `${dispersion.side} yd left/right`;
  elements.dispersionTotal.textContent = `${dispersion.width} yd total`;
  elements.aimingBuffer.textContent = `${dispersion.side} yd`;
  elements.aimingNote.textContent = `With ${dispersion.clubName}, keep this much room from penalty areas, OB, and short-side misses.`;
}

function calculateDispersion(handicap, clubKey) {
  const club = CLUB_DISPERSION[clubKey] || CLUB_DISPERSION.driver;
  const parsedHandicap = Number.parseFloat(handicap);
  const handicapValue = Number.isNaN(parsedHandicap) ? 12 : parsedHandicap;
  const width = Math.round(club.width * getHandicapDispersionMultiplier(handicapValue));

  return {
    clubName: club.name,
    width,
    side: Math.ceil(width / 2),
  };
}

function getHandicapDispersionMultiplier(handicap) {
  if (handicap <= 0) {
    return 0.85;
  }

  if (handicap <= 5) {
    return 1;
  }

  if (handicap <= 10) {
    return 1.15;
  }

  if (handicap <= 18) {
    return 1.35;
  }

  if (handicap <= 28) {
    return 1.55;
  }

  return 1.75;
}

function renderSummary() {
  const stats = calculateStats(state.currentRound);

  elements.girSummary.textContent = `${stats.girHits}/${stats.girPossible}`;
  elements.girPercent.textContent = percent(stats.girHits, stats.girPossible);
  elements.fairwaySummary.textContent = `${stats.fairwaysHit}/${stats.fairwayPossible}`;
  elements.fairwayPercent.textContent = percent(stats.fairwaysHit, stats.fairwayPossible);
  elements.upDownSummary.textContent = `${stats.upDownMade}/${stats.upDownAttempts}`;
  elements.upDownPercent.textContent = percent(stats.upDownMade, stats.upDownAttempts);
  elements.puttsSummary.textContent = stats.totalPutts;
  elements.puttsAverage.textContent = `${stats.puttAverage.toFixed(1)} avg`;
  elements.scoreSummary.textContent = stats.totalScore || 0;
  elements.scoreDetail.textContent = stats.scoredHoles
    ? `${formatScoreToPar(stats.scoreToPar)} through ${stats.scoredHoles}`
    : "Through 0";
}

function renderHoles() {
  const holesPlayed = Number(state.currentRound.holesPlayed) || state.currentRound.holes.length;

  if (holesPlayed === 9 && state.activeRange === "back") {
    state.activeRange = "front";
  }

  elements.rangeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.range === state.activeRange);
    button.hidden = holesPlayed === 9 && button.dataset.range !== "front";
  });

  elements.holesList.innerHTML = "";

  getVisibleHoles().forEach((hole) => {
    const row = document.createElement("div");
    row.className = "hole-row";
    row.innerHTML = `
      <span class="hole-number">${hole.number}</span>
      <span class="hole-par">${hole.par}</span>
      <button class="toggle ${hole.fairway ? "on" : ""}" type="button" data-action="fairway" data-hole="${hole.number}" ${hole.par === 3 ? "disabled" : ""}>
        ${hole.par === 3 ? "-" : hole.fairway ? "Y" : "N"}
      </button>
      <button class="toggle ${hole.gir ? "on" : ""}" type="button" data-action="gir" data-hole="${hole.number}">
        ${hole.gir ? "Y" : "N"}
      </button>
      <button class="toggle ${hole.upDownMade ? "on" : ""}" type="button" data-action="upDown" data-hole="${hole.number}">
        ${hole.upDownAttempt ? (hole.upDownMade ? "Y" : "N") : "-"}
      </button>
      <div class="putt-control">
        <input class="putts-input" type="number" min="0" max="9" inputmode="numeric" placeholder="0" value="${hole.putts || ""}" data-action="puttsSet" data-hole="${hole.number}" aria-label="Putts on hole ${hole.number}" />
      </div>
      <div class="number-control">
        <input class="number-input" type="number" min="1" max="15" inputmode="numeric" placeholder="-" value="${hole.score || ""}" data-action="scoreSet" data-hole="${hole.number}" aria-label="Score on hole ${hole.number}" />
      </div>
    `;
    elements.holesList.append(row);
  });
}

function renderCourseResults(courses) {
  elements.courseResults.innerHTML = "";

  courses.slice(0, 5).forEach((course) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.courseId = course.id;
    button.innerHTML = `
      <strong>${course.course_name || course.club_name || "Unnamed Course"}</strong>
      <small>${[course.city, course.state].filter(Boolean).join(", ")}${course.par_total ? ` · Par ${course.par_total}` : ""}</small>
    `;
    elements.courseResults.append(button);
  });
}

function clearCourseResults(message = "") {
  elements.courseResults.innerHTML = "";
  elements.courseSearchStatus.textContent = message;
}

function renderHistory() {
  elements.roundsList.innerHTML = "";

  if (!state.savedRounds.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Rounds save automatically as you enter stats.";
    elements.roundsList.append(empty);
    return;
  }

  state.savedRounds.forEach((round) => {
    const stats = calculateStats(round);
    const item = document.createElement("div");
    item.className = "round-item";
    item.innerHTML = `
      <div>
        <strong>${round.course || "Untitled Round"}</strong>
        <small>${formatDate(round.date)} · Score ${stats.totalScore || "--"} · GIR ${percent(stats.girHits, stats.girPossible)} · FIR ${percent(stats.fairwaysHit, stats.fairwayPossible)} · ${stats.totalPutts} putts</small>
      </div>
      <button type="button" data-load-round="${round.id}">Open</button>
    `;
    elements.roundsList.append(item);
  });
}

function renderYearlyStats() {
  const currentYear = new Date().getFullYear();
  const rounds = state.savedRounds.filter((round) => new Date(`${round.date}T00:00:00`).getFullYear() === currentYear);
  const totals = rounds.reduce(
    (summary, round) => {
      const stats = calculateStats(round);
      summary.girHits += stats.girHits;
      summary.girPossible += stats.girPossible;
      summary.fairwaysHit += stats.fairwaysHit;
      summary.fairwayPossible += stats.fairwayPossible;
      summary.upDownMade += stats.upDownMade;
      summary.upDownAttempts += stats.upDownAttempts;
      summary.totalPutts += stats.totalPutts;
      summary.totalScore += stats.totalScore;
      summary.scoredHoles += stats.scoredHoles;
      summary.holes += getScoringHoles(round).length;
      return summary;
    },
    {
      girHits: 0,
      girPossible: 0,
      fairwaysHit: 0,
      fairwayPossible: 0,
      upDownMade: 0,
      upDownAttempts: 0,
      totalPutts: 0,
      totalScore: 0,
      scoredHoles: 0,
      holes: 0,
    }
  );

  elements.yearlyRounds.textContent = rounds.length;
  elements.yearlyYear.textContent = `${currentYear}`;
  elements.yearlyGir.textContent = percent(totals.girHits, totals.girPossible);
  elements.yearlyGirCount.textContent = `${totals.girHits}/${totals.girPossible}`;
  elements.yearlyFairways.textContent = percent(totals.fairwaysHit, totals.fairwayPossible);
  elements.yearlyFairwaysCount.textContent = `${totals.fairwaysHit}/${totals.fairwayPossible}`;
  elements.yearlyUpDown.textContent = percent(totals.upDownMade, totals.upDownAttempts);
  elements.yearlyUpDownCount.textContent = `${totals.upDownMade}/${totals.upDownAttempts}`;
  elements.yearlyPutts.textContent = totals.totalPutts;
  elements.yearlyPuttsAvg.textContent = `${totals.holes ? (totals.totalPutts / totals.holes).toFixed(1) : "0.0"} avg`;
  elements.yearlyAvgScore.textContent = totals.scoredHoles ? (totals.totalScore / (totals.scoredHoles / 18)).toFixed(1) : "--";
  elements.yearlyScoreMeta.textContent = totals.scoredHoles ? `${totals.scoredHoles} scored holes` : "18-hole pace";
  renderBenchmarkTable(totals);

  elements.yearlyRoundsList.innerHTML = "";

  if (!rounds.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Rounds from this year will appear here.";
    elements.yearlyRoundsList.append(empty);
    return;
  }

  rounds.forEach((round) => {
    const stats = calculateStats(round);
    const item = document.createElement("div");
    item.className = "round-item";
    item.innerHTML = `
      <div>
        <strong>${round.course || "Untitled Round"}</strong>
        <small>${formatDate(round.date)} · Score ${stats.totalScore || "--"} · GIR ${percent(stats.girHits, stats.girPossible)} · FIR ${percent(stats.fairwaysHit, stats.fairwayPossible)} · ${stats.totalPutts} putts</small>
      </div>
    `;
    elements.yearlyRoundsList.append(item);
  });
}

function renderBenchmarkTable(totals) {
  const selectedBenchmark = YEARLY_BENCHMARKS[elements.benchmarkSelect.value] || YEARLY_BENCHMARKS["10"];
  const playerStats = {
    gir: totals.girPossible ? (totals.girHits / totals.girPossible) * 100 : null,
    fairway: totals.fairwayPossible ? (totals.fairwaysHit / totals.fairwayPossible) * 100 : null,
    upDown: totals.upDownAttempts ? (totals.upDownMade / totals.upDownAttempts) * 100 : null,
    putts: totals.holes ? totals.totalPutts / (totals.holes / 18) : null,
    score: totals.scoredHoles ? totals.totalScore / (totals.scoredHoles / 18) : null,
  };

  elements.benchmarkTable.innerHTML = `
    <div class="benchmark-row benchmark-header">
      <span>Level</span>
      <span>GIR</span>
      <span>FIR</span>
      <span>U/D</span>
      <span>Putts</span>
      <span>Score</span>
    </div>
    ${renderBenchmarkRow({ label: "You", type: "player" }, playerStats)}
    ${renderBenchmarkRow(selectedBenchmark, playerStats)}
  `;
}

function renderBenchmarkRow(benchmark, playerStats) {
  const stats = benchmark.type === "player" ? playerStats : benchmark;

  return `
    <div class="benchmark-row ${benchmark.type === "player" ? "player-row" : ""}">
      <strong>${benchmark.label}</strong>
      <span>${formatBenchmarkPercent(stats.gir)}</span>
      <span>${formatBenchmarkPercent(stats.fairway)}</span>
      <span>${formatBenchmarkPercent(stats.upDown)}</span>
      <span>${formatBenchmarkNumber(stats.putts)}</span>
      <span>${formatBenchmarkNumber(stats.score)}</span>
    </div>
  `;
}

function formatBenchmarkPercent(value) {
  return value == null ? "--" : `${Math.round(value)}%`;
}

function formatBenchmarkNumber(value) {
  return value == null ? "--" : value.toFixed(1);
}

function formatScoreToPar(value) {
  if (value === 0) {
    return "E";
  }

  return value > 0 ? `+${value}` : String(value);
}

function formatDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function getHole(number) {
  return state.currentRound.holes[number - 1];
}

async function searchCourses(query) {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length < 3) {
    clearCourseResults("Type at least 3 letters to search real courses.");
    return;
  }

  elements.courseSearchStatus.textContent = "Searching courses...";

  try {
    const response = await fetch(`${COURSE_API_BASE}/search?q=${encodeURIComponent(trimmedQuery)}`);
    if (!response.ok) {
      throw new Error("Course search failed");
    }

    const data = await response.json();
    const courses = data.courses || [];

    if (!courses.length) {
      clearCourseResults("No courses found. You can still enter the course name manually.");
      return;
    }

    elements.courseSearchStatus.textContent = "Select a course to load its pars.";
    renderCourseResults(courses);
  } catch {
    clearCourseResults("Course lookup is unavailable right now. Manual entry still works.");
  }
}

async function selectCourse(courseId) {
  elements.courseSearchStatus.textContent = "Loading scorecard...";

  try {
    const response = await fetch(`${COURSE_API_BASE}/${encodeURIComponent(courseId)}`);
    if (!response.ok) {
      throw new Error("Course detail failed");
    }

    const course = await response.json();
    const pars = extractPars(course);

    if (!pars.length) {
      clearCourseResults("This course does not have hole-by-hole pars yet.");
      return;
    }

    applyCourse(course, pars);
    clearCourseResults(`Loaded ${pars.length} holes from OpenGolfAPI.`);
  } catch {
    clearCourseResults("Could not load this scorecard. Try another course or enter manually.");
  }
}

function extractPars(course) {
  if (!Array.isArray(course.scorecard)) {
    return [];
  }

  return course.scorecard
    .slice()
    .sort((a, b) => Number(a.hole_number) - Number(b.hole_number))
    .map((hole) => Number(hole.par))
    .filter((par) => par >= 3 && par <= 6);
}

function applyCourse(course, pars) {
  state.currentRound.holesPlayed = Math.min(Number(state.currentRound.holesPlayed) || 18, pars.length);
  state.activeRange = "front";
  state.currentRound.course = course.course_name || course.club_name || state.currentRound.course;
  state.currentRound.courseId = course.id || "";
  state.currentRound.courseSource = "OpenGolfAPI";
  state.currentRound.holes = pars.map((par, index) => {
    const previousHole = state.currentRound.holes[index] || {};
    return {
      number: index + 1,
      par,
      fairway: par === 3 ? null : previousHole.fairway ?? null,
      gir: previousHole.gir || false,
      upDownAttempt: previousHole.upDownAttempt || false,
      upDownMade: previousHole.upDownMade || false,
      putts: previousHole.putts || 0,
      score: previousHole.score || 0,
    };
  });

  persistCurrentRound();
  render();
}

function updateHole(action, holeNumber) {
  const hole = getHole(Number(holeNumber));

  if (action === "fairway" && hole.par !== 3) {
    hole.fairway = !hole.fairway;
  }

  if (action === "gir") {
    hole.gir = !hole.gir;
    if (hole.gir) {
      hole.upDownAttempt = false;
      hole.upDownMade = false;
    }
  }

  if (action === "upDown") {
    if (!hole.upDownAttempt) {
      hole.gir = false;
      hole.upDownAttempt = true;
      hole.upDownMade = true;
    } else if (hole.upDownMade) {
      hole.upDownMade = false;
    } else {
      hole.upDownAttempt = false;
      hole.upDownMade = false;
    }
  }

  persistCurrentRound();
  renderSummary();
  renderHoles();
}

function setPutts(holeNumber, value) {
  const hole = getHole(Number(holeNumber));
  hole.putts = clampPutts(value);

  persistCurrentRound();
  renderSummary();
  renderHoles();
}

function setScore(holeNumber, value) {
  const hole = getHole(Number(holeNumber));
  hole.score = clampScore(value);

  persistCurrentRound();
  renderSummary();
  renderHoles();
}

function clampPutts(value) {
  const number = Number.parseInt(value, 10);

  if (Number.isNaN(number)) {
    return 0;
  }

  return Math.min(9, Math.max(0, number));
}

function clampScore(value) {
  const number = Number.parseInt(value, 10);

  if (Number.isNaN(number)) {
    return 0;
  }

  return Math.min(15, Math.max(0, number));
}

elements.courseInput.addEventListener("input", (event) => {
  state.currentRound.course = event.target.value.trimStart();
  state.currentRound.courseId = "";
  state.currentRound.courseSource = "";
  persistCurrentRound();

  window.clearTimeout(state.courseSearchTimer);
  state.courseSearchTimer = window.setTimeout(() => searchCourses(state.currentRound.course), 350);
});

elements.menuButton.addEventListener("click", () => {
  const isOpen = elements.appMenu.classList.toggle("open");
  elements.menuButton.setAttribute("aria-expanded", String(isOpen));
});

elements.navButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.activePage = button.dataset.pageTarget;
    elements.appMenu.classList.remove("open");
    elements.menuButton.setAttribute("aria-expanded", "false");
    renderNavigation();
    renderYearlyStats();
  });
});

elements.dateInput.addEventListener("input", (event) => {
  state.currentRound.date = event.target.value;
  persistCurrentRound();
});

elements.roundLengthInput.addEventListener("change", (event) => {
  state.currentRound.holesPlayed = Number(event.target.value);

  if (state.currentRound.holesPlayed === 9) {
    state.activeRange = "front";
  }

  persistCurrentRound();
  renderSummary();
  renderHoles();
});

elements.handicapInput.addEventListener("change", (event) => {
  state.currentRound.handicap = event.target.value;
  persistCurrentRound();
  renderAimAssist();
});

elements.clubSelect.addEventListener("change", (event) => {
  state.currentRound.selectedClub = event.target.value;
  persistCurrentRound();
  renderAimAssist();
});

elements.benchmarkSelect.addEventListener("change", () => {
  renderYearlyStats();
});

elements.newRoundButton.addEventListener("click", () => {
  state.activeRange = "front";
  state.currentRound = createRound();
  render();
});

elements.holesList.addEventListener("click", (event) => {
  const control = event.target.closest("[data-action]");
  if (!control || control.dataset.action === "puttsSet" || control.dataset.action === "scoreSet") {
    return;
  }

  updateHole(control.dataset.action, control.dataset.hole);
});

elements.holesList.addEventListener("focusin", (event) => {
  const input = event.target.closest('[data-action="puttsSet"], [data-action="scoreSet"]');
  if (!input || input.value !== "0") {
    return;
  }

  input.value = "";
});

elements.holesList.addEventListener("input", (event) => {
  const input = event.target.closest('[data-action="puttsSet"], [data-action="scoreSet"]');
  if (!input) {
    return;
  }

  if (input.dataset.action === "scoreSet") {
    setScore(input.dataset.hole, input.value);
    return;
  }

  setPutts(input.dataset.hole, input.value);
});

elements.rangeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.activeRange = button.dataset.range;
    renderHoles();
  });
});

elements.roundsList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-load-round]");
  if (!button) {
    return;
  }

  const round = state.savedRounds.find((savedRound) => savedRound.id === button.dataset.loadRound);
  if (round) {
    state.currentRound = cloneRound(round);
    render();
  }
});

elements.courseResults.addEventListener("click", (event) => {
  const button = event.target.closest("[data-course-id]");
  if (!button) {
    return;
  }

  selectCourse(button.dataset.courseId);
});

elements.clearRoundsButton.addEventListener("click", () => {
  if (!state.savedRounds.length || !confirm("Clear all saved rounds?")) {
    return;
  }

  state.savedRounds = [];
  saveRounds();
  renderHistory();
  renderYearlyStats();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js?v=24");
  });
}

render();
