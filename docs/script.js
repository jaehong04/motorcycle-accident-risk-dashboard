const PATHS = {
  modelInput: "data/04_model_input/sigungu_current_risk_grade_model_input.csv",
  top10: "outputs/tables/risk_grade_top10_assumed_limited.csv",
  metrics: "outputs/tables/model_metrics.csv"
};

let modelRows = [];
let top10Rows = [];
let metricsRows = [];

document.addEventListener("DOMContentLoaded", async () => {
  setupNavigation();

  try {
    const [modelInput, top10, metrics] = await Promise.all([
      loadCsv(PATHS.modelInput),
      loadCsv(PATHS.top10),
      loadCsv(PATHS.metrics)
    ]);

    modelRows = normalizeRows(modelInput);
    top10Rows = normalizeRows(top10);
    metricsRows = normalizeRows(metrics);

    renderTop10();
    setupLookup();
    renderModelMetrics();
    renderFutureCards();
  } catch (error) {
    console.error(error);
    showGlobalError(error);
  }
});

function setupNavigation() {
  const buttons = [...document.querySelectorAll(".tab")];
  const sections = buttons
    .map((button) => document.getElementById(button.dataset.target))
    .filter(Boolean);

  function setActive(targetId) {
    buttons.forEach((button) => {
      button.classList.toggle("active", button.dataset.target === targetId);
    });
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.target);
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      setActive(button.dataset.target);
    });
  });

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (visible?.target?.id) {
        setActive(visible.target.id);
      }
    }, {
      root: null,
      rootMargin: "-24% 0px -60% 0px",
      threshold: [0.05, 0.15, 0.3]
    });

    sections.forEach((section) => observer.observe(section));
  }
}

function loadCsv(path) {
  return new Promise((resolve, reject) => {
    Papa.parse(path, {
      download: true,
      header: true,
      skipEmptyLines: true,
      complete: (result) => resolve(result.data),
      error: () => reject(new Error(`${path} 파일을 읽지 못했습니다. 경로를 확인하세요.`))
    });
  });
}

function normalizeRows(rows) {
  return rows.map((row) => {
    const next = {};
    Object.entries(row).forEach(([key, value]) => {
      next[key.trim()] = typeof value === "string" ? value.trim() : value;
    });
    const region = findValue(next, ["region_name", "지역명", "sigungu_name", "시군구명"]);
    const { sido, sigungu } = splitRegion(region);
    next.__region = region;
    next.__sido = findValue(next, ["sido", "시도"]) || sido;
    next.__sigungu = findValue(next, ["sigungu", "시군구"]) || sigungu;
    next.__grade = gradeKo(findValue(next, ["risk_grade_assumed", "risk_grade", "predicted_risk_grade_assumed", "target_grade", "위험등급"]));
    return next;
  });
}

function findValue(row, keys) {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && row[key] !== "") return row[key];
  }
  return "";
}

function splitRegion(region) {
  if (!region) return { sido: "미확인", sigungu: "미확인" };
  const parts = String(region).split(/\s+/).filter(Boolean);
  if (parts.length === 1) return { sido: parts[0], sigungu: "전체" };
  const sido = parts[0];
  const sigungu = parts.slice(1).join(" ");
  return { sido, sigungu };
}

function gradeKo(value) {
  if (value === null || value === undefined || value === "") return "-";
  const raw = String(value).trim();
  const v = raw.toLowerCase();

  if (v === "2" || v.includes("high") || v.includes("높")) return "높음";
  if (v === "1" || v.includes("medium") || v.includes("보통") || v.includes("mid")) return "보통";
  if (v === "0" || v.includes("low") || v.includes("낮")) return "낮음";
  return "-";
}

function gradeBadge(value) {
  const ko = gradeKo(value);
  const cls = ko === "높음" ? "badge-high" : ko === "보통" ? "badge-medium" : ko === "낮음" ? "badge-low" : "badge-unknown";
  return `<span class="badge ${cls}">${escapeHtml(ko)}</span>`;
}

function toNumber(value) {
  const n = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function formatNumber(value, digits = 0) {
  const n = toNumber(value);
  if (n === null) return "-";
  return n.toLocaleString("ko-KR", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function formatMaybeNumber(value) {
  const n = toNumber(value);
  if (n === null) return value || "-";
  if (Math.abs(n) >= 1000) return n.toLocaleString("ko-KR", { maximumFractionDigits: 0 });
  return n.toLocaleString("ko-KR", { maximumFractionDigits: 3 });
}

function formatPercent(value) {
  const n = toNumber(value);
  if (n === null) return "-";
  const pct = n <= 1 ? n * 100 : n;
  return `${pct.toFixed(1)}%`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

function renderTable(targetId, rows, columns) {
  const target = document.getElementById(targetId);
  if (!target) return;

  if (!rows.length) {
    target.innerHTML = `<div class="error-box">표시할 데이터가 없습니다.</div>`;
    return;
  }

  const thead = columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("");
  const tbody = rows.map((row) => {
    const cells = columns.map((c) => `<td>${c.render ? c.render(row) : escapeHtml(findValue(row, c.keys || [c.key]))}</td>`).join("");
    return `<tr>${cells}</tr>`;
  }).join("");

  target.innerHTML = `<div class="table-wrap"><table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`;
}

function renderTop10() {
  const grouped = new Map();

  modelRows.forEach((row) => {
    const sido = row.__sido || "미확인";
    const grade = gradeKo(findValue(row, [
      "risk_grade_assumed",
      "risk_grade",
      "predicted_risk_grade_assumed",
      "target_grade",
      "위험등급"
    ]));

    if (!grouped.has(sido)) {
      grouped.set(sido, {
        sido,
        totalCount: 0,
        dangerCount: 0
      });
    }

    const item = grouped.get(sido);
    item.totalCount += 1;

    if (grade === "높음") {
      item.dangerCount += 1;
    }
  });

  const rows = Array.from(grouped.values())
    .map((item) => {
      const dangerRatio = item.totalCount ? item.dangerCount / item.totalCount : 0;

      return {
        ...item,
        dangerRatio,
        description:
          dangerRatio === 1
            ? "모든 지역이 위험지역"
            : dangerRatio >= 0.7
              ? "대부분 위험지역"
              : dangerRatio >= 0.5
                ? "절반 이상 위험지역"
                : dangerRatio >= 0.3
                  ? "일부 지역 위험 높음"
                  : dangerRatio >= 0.1
                    ? "위험지역 일부 포함"
                    : "위험지역 비중 낮음"
      };
    })
    .sort((a, b) =>
      b.dangerRatio - a.dangerRatio ||
      b.dangerCount - a.dangerCount
    )
    .slice(0, 10)
    .map((row, index) => ({
      ...row,
      rank: index + 1
    }));

  const columns = [
    { label: "순위", render: (r) => r.rank },
    { label: "시도", render: (r) => escapeHtml(r.sido) },
    { label: "분석", render: (r) => `${formatNumber(r.totalCount, 0)}개` },
    { label: "위험", render: (r) => `${formatNumber(r.dangerCount, 0)}개` },
    { label: "비율", render: (r) => `${formatNumber(r.dangerRatio * 100, 1)}%` },
    { label: "해석", render: (r) => escapeHtml(r.description) }
  ];

  renderTable("top10Table", rows, columns);
  renderRankMap(rows);
}

function setupLookup() {
  const sidoSelect = document.getElementById("sidoSelect");
  const sigunguSelect = document.getElementById("sigunguSelect");
  const searchInput = document.getElementById("searchInput");

  const sidos = [...new Set(modelRows.map((r) => r.__sido).filter(Boolean))].sort();
  sidoSelect.innerHTML = sidos.map((sido) => `<option value="${escapeHtml(sido)}">${escapeHtml(sido)}</option>`).join("");
  if (sidos.includes("서울특별시")) {
  sidoSelect.value = "서울특별시";
  }

  function updateSigunguOptions() {
    const selectedSido = sidoSelect.value;
    const rows = modelRows.filter((r) => r.__sido === selectedSido);
    const sigungus = [...new Set(rows.map((r) => r.__sigungu).filter(Boolean))].sort();
    sigunguSelect.innerHTML = `<option value="전체">전체</option>` + sigungus.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
  }

  function updateView() {
    const selectedSido = sidoSelect.value;
    const selectedSigungu = sigunguSelect.value;
    const q = searchInput.value.trim().toLowerCase();

    let rows = modelRows.filter((r) => r.__sido === selectedSido);
    if (q) {
      rows = modelRows.filter((r) => `${r.__region} ${r.__sido} ${r.__sigungu}`.toLowerCase().includes(q));
    }
    if (selectedSigungu && selectedSigungu !== "전체" && !q) {
      rows = rows.filter((r) => r.__sigungu === selectedSigungu);
    }

    renderRegionTable(rows);
    renderDetailCards(rows.length === 1 ? rows[0] : null);
  }

  sidoSelect.addEventListener("change", () => {
    updateSigunguOptions();
    updateView();
  });
  sigunguSelect.addEventListener("change", updateView);
  searchInput.addEventListener("input", updateView);

  updateSigunguOptions();
  updateView();
}

const POPULATION_KEYS = [
  "population",
  "population_total",
  "인구"
];

const MOTORCYCLE_COUNT_KEYS = [
  "active_registration_count",
  "registered_motorcycles",
  "motorcycle_count",
  "이륜차 등록대수",
  "이륜차 등록수"
];

const COMPOSITE_RISK_COMPONENTS = [
  {
    name: "severity",
    weight: 0.6,
    keys: ["severity_score_per_1000_registered_motorcycles"]
  },
  {
    name: "registration_rate",
    weight: 0.25,
    keys: ["registration_rate", "motorcycles_per_1000_population", "인구 대비 이륜차 등록률"]
  },
  {
    name: "active_registration_count",
    weight: 0.15,
    keys: ["active_registration_count", "motorcycle_count", "이륜차 등록대수"]
  }
];

let riskIndexSourceCache = null;

function findExistingColumn(preferredKey) {
  const firstRow = modelRows[0] || {};
  const keys = Object.keys(firstRow);
  if (keys.includes(preferredKey)) return preferredKey;

  const normalizedPreferred = preferredKey.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!normalizedPreferred) return null;

  return keys.find((key) => key.toLowerCase().replace(/[^a-z0-9]/g, "") === normalizedPreferred) || null;
}

function numericValuesForColumn(key) {
  return modelRows
    .map((row) => toNumber(row[key]))
    .filter((value) => value !== null);
}

function statsForColumn(key) {
  const values = numericValuesForColumn(key);
  if (!values.length) return null;

  return {
    key,
    sortedValues: [...values].sort((a, b) => a - b)
  };
}

function componentSource(component) {
  for (const candidate of component.keys) {
    const key = findExistingColumn(candidate);
    const stats = key ? statsForColumn(key) : null;
    if (stats) return { ...component, stats };
  }
  return null;
}

function getRiskIndexSource() {
  if (riskIndexSourceCache) return riskIndexSourceCache;

  if (modelRows[0]) {
    console.log("model input columns", Object.keys(modelRows[0]));
  }

  const components = COMPOSITE_RISK_COMPONENTS
    .map(componentSource)
    .filter(Boolean);

  const requiredNames = COMPOSITE_RISK_COMPONENTS.map((component) => component.name);
  const foundNames = components.map((component) => component.name);
  const missingNames = requiredNames.filter((name) => !foundNames.includes(name));

  if (missingNames.length) {
    console.warn("composite relative risk components missing", missingNames);
    riskIndexSourceCache = { type: "unavailable" };
    return riskIndexSourceCache;
  }

  console.log("composite relative risk columns", components.map((component) => `${component.name}:${component.stats.key}`));
  riskIndexSourceCache = { type: "composite_percentile", components };
  return riskIndexSourceCache;
}

function percentileIndex(value, stats) {
  const score = toNumber(value);
  if (score === null || !stats || !stats.sortedValues.length) return null;

  const denominator = stats.sortedValues.length - 1;
  if (denominator <= 0) return 100;

  const lowerCount = stats.sortedValues.filter((candidate) => candidate < score).length;
  return Math.max(0, Math.min(100, (lowerCount / denominator) * 100));
}

function riskIndexValue(row, source = getRiskIndexSource()) {
  if (!source || source.type === "unavailable") return null;

  let weightedSum = 0;
  let usedWeight = 0;

  source.components.forEach((component) => {
    const percentile = percentileIndex(row[component.stats.key], component.stats);
    if (percentile !== null) {
      weightedSum += percentile * component.weight;
      usedWeight += component.weight;
    }
  });

  if (!usedWeight) return null;
  return Math.round(weightedSum / usedWeight);
}

function riskIndexLabelFromValue(value) {
  return value === null ? "-" : `${value} / 100`;
}
function gradeFromRiskIndex(value) {
  if (value === null) return "-";
  if (value >= 70) return "높음";
  if (value >= 30) return "보통";
  return "낮음";
}

function riskIndexLabel(row, source = getRiskIndexSource()) {
  return riskIndexLabelFromValue(riskIndexValue(row, source));
}
function registrationRate(row) {
  const population = toNumber(findValue(row, POPULATION_KEYS));
  const motorcycles = toNumber(findValue(row, MOTORCYCLE_COUNT_KEYS));

  if (!population || motorcycles === null) return "-";

  return `${((motorcycles / population) * 100).toFixed(2)}%`;
}

function lookupDisplay(row, riskSource = getRiskIndexSource()) {
  const riskValue = riskIndexValue(row, riskSource);
  return {
    sigungu: row.__sigungu || "-",
    grade: gradeFromRiskIndex(riskValue),
    population: formatMaybeNumber(findValue(row, POPULATION_KEYS)),
    motorcycles: formatMaybeNumber(findValue(row, MOTORCYCLE_COUNT_KEYS)),
    registrationRate: registrationRate(row),
    riskIndex: riskIndexLabelFromValue(riskValue)
  };
}

function renderRegionTable(rows) {
  const riskSource = getRiskIndexSource();
  const columns = [
    {
      label: "시군구",
      render: (row) => escapeHtml(lookupDisplay(row, riskSource).sigungu)
    },
    {
      label: "위험등급",
      render: (row) => gradeBadge(lookupDisplay(row, riskSource).grade)
    },
    {
      label: "인구",
      render: (row) => lookupDisplay(row, riskSource).population
    },
    {
      label: "이륜차 등록대수",
      render: (row) => lookupDisplay(row, riskSource).motorcycles
    },
    {
      label: "인구 대비 이륜차 등록률",
      render: (row) => lookupDisplay(row, riskSource).registrationRate
    },
    {
      label: "상대 위험지수",
      render: (row) => lookupDisplay(row, riskSource).riskIndex
    }
  ];

  renderTable("regionTable", rows, columns);
}

function metric(label, value, sub = "") {
  return `<div class="metric"><div class="metric__label">${escapeHtml(label)}</div><div class="metric__value">${value}</div>${sub ? `<div class="metric__sub">${escapeHtml(sub)}</div>` : ""}</div>`;
}

function renderDetailCards(row) {
  const target = document.getElementById("detailCards");
  if (!row) {
    target.innerHTML = "";
    return;
  }

  const display = lookupDisplay(row);

  target.innerHTML = [
    metric("시군구", escapeHtml(display.sigungu), row.__sido || ""),
    metric("위험등급", gradeBadge(display.grade), "분석용 파생 등급"),
    metric("인구", display.population),
    metric("이륜차 등록대수", display.motorcycles),
    metric("인구 대비 이륜차 등록률", display.registrationRate),
    metric("상대 위험지수", display.riskIndex, "전국 시군구 기준 상대 백분위")
  ].join("");
}
function average(values) {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function renderModelMetrics() {
  const tableRows = metricsRows.map((row) => ({ ...row }));
  const advanced = tableRows.find((row) => String(findValue(row, ["model_type", "model", "model_name", "모델"])).toLowerCase().includes("advanced")) || tableRows[tableRows.length - 1] || {};
  const baseline = tableRows.find((row) => String(findValue(row, ["model_type", "model", "model_name", "모델"])).toLowerCase().includes("baseline")) || tableRows[0] || {};

  const baselineAccuracy = findValue(baseline, ["validation_accuracy", "val_accuracy", "Validation Accuracy"]);
  const advancedAccuracy = findValue(advanced, ["validation_accuracy", "val_accuracy", "Validation Accuracy"]);
  const baselineLoss = findValue(baseline, ["validation_loss", "val_loss", "Validation Loss"]);
  const advancedLoss = findValue(advanced, ["validation_loss", "val_loss", "Validation Loss"]);

  const metricTarget = document.getElementById("metricCards");
  if (metricTarget) {
    metricTarget.innerHTML = [
      modelMetric("Advanced Accuracy", formatMetricValue("validation_accuracy", advancedAccuracy), "검증 정확도"),
      modelMetric("Advanced Loss", formatMetricValue("validation_loss", advancedLoss), "검증 손실", "loss")
    ].join("");
  }

  const advancedBetterAccuracy = toNumber(advancedAccuracy) !== null && toNumber(baselineAccuracy) !== null && toNumber(advancedAccuracy) >= toNumber(baselineAccuracy);
  const advancedBetterLoss = toNumber(advancedLoss) !== null && toNumber(baselineLoss) !== null && toNumber(advancedLoss) <= toNumber(baselineLoss);
  const summary = advancedBetterAccuracy && advancedBetterLoss
    ? "Advanced 모델은 Baseline보다 높은 정확도와 낮은 손실값을 보여 최종 비교 모델로 사용했습니다."
    : "Advanced 모델은 Baseline과 함께 비교해 최종 비교 모델로 사용했습니다.";

  const summaryTarget = document.getElementById("modelChoiceSummary");
  if (summaryTarget) summaryTarget.textContent = summary;
}

function modelMetric(label, value, sub, tone = "") {
  const toneClass = tone ? ` ${tone}` : "";
  return `<div class="model-highlight-metric${toneClass}"><div class="model-highlight-metric__label">${escapeHtml(label)}</div><div class="model-highlight-metric__value">${value}</div><div class="model-highlight-metric__sub">${escapeHtml(sub)}</div></div>`;
}

function metricLabel(key) {
  const map = {
    model_type: "모델 구분",
    model: "모델 구분",
    model_name: "모델 구분",
    train_accuracy: "학습 정확도",
    validation_accuracy: "검증 정확도",
    val_accuracy: "검증 정확도",
    train_loss: "학습 손실",
    validation_loss: "검증 손실",
    val_loss: "검증 손실",
    epochs_ran: "학습 반복 횟수",
    feature_columns: "입력 지표",
    label_order: "분류 등급",
    assumption_status: "분석 조건",
    selected: "선정 여부"
  };
  return map[key] || key;
}

function formatMetricValue(key, value) {
  const lower = String(key).toLowerCase();
  const n = toNumber(value);
  if (n === null) {
    const text = String(value || "-");
    if (lower.includes("model")) {
      if (text.toLowerCase().includes("baseline")) return "Baseline";
      if (text.toLowerCase().includes("advanced")) return "Advanced";
    }
    return escapeHtml(text);
  }
  if (lower.includes("accuracy")) return `${(n <= 1 ? n * 100 : n).toFixed(2)}%`;
  if (lower.includes("loss")) return n.toFixed(4);
  return formatMaybeNumber(n);
}
function renderFutureCards() {
  const items = [
    "연도별 사고 데이터 추가",
    "실제 사고 건수 기반 검증",
    "시군구 코드 매칭 정확도 개선",
    "최신 인구 및 이륜차 등록자료 반영",
    "지역별 상세 그래프 추가",
    "모바일 화면 최적화",
    "미래 사고위험 예측 모델 확장",
    "지도 시각화 고도화",
    "사용자 선택형 필터 추가"
  ];

  document.getElementById("futureCards").innerHTML = items
    .map((item) => `<div class="card"><div class="card-title">✓ ${escapeHtml(item)}</div><p class="caption">향후 데이터와 기능을 보강하여 분석 신뢰도를 개선할 수 있습니다.</p></div>`)
    .join("");
}

function showGlobalError(error) {
  const msg = `<div class="error-box"><strong>데이터 로딩 오류</strong><br>${escapeHtml(error.message)}</div>`;
  ["top10Table", "regionTable", "metricCards"].forEach((id) => {
    const target = document.getElementById(id);
    if (target) target.innerHTML = msg;
  });
}

function renderRankMap(rows) {
  const target = document.getElementById("rankMap");
  if (!target || typeof L === "undefined") return;

  target.innerHTML = "";

  const sidoCoords = {
    "서울특별시": [37.5665, 126.9780],
    "부산광역시": [35.1796, 129.0756],
    "대구광역시": [35.8714, 128.6014],
    "인천광역시": [37.4563, 126.7052],
    "광주광역시": [35.1595, 126.8526],
    "대전광역시": [36.3504, 127.3845],
    "울산광역시": [35.5384, 129.3114],
    "세종특별자치시": [36.4800, 127.2890],
    "경기도": [37.4138, 127.5183],
    "강원특별자치도": [37.8228, 128.1555],
    "충청북도": [36.6357, 127.4913],
    "충청남도": [36.6588, 126.6728],
    "전북특별자치도": [35.7175, 127.1530],
    "전라남도": [34.8161, 126.4630],
    "경상북도": [36.4919, 128.8889],
    "경상남도": [35.4606, 128.2132],
    "제주특별자치도": [33.4996, 126.5312]
  };

  const map = L.map("rankMap", {
    scrollWheelZoom: false
  }).setView([36.3, 127.8], 7);

  L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: "abcd",
    maxZoom: 19
  }).addTo(map);

  rows.forEach((row) => {
    const coords = sidoCoords[row.sido];
    if (!coords) return;

    const rankColors = {
      1: { bg: "#7f0000", text: "#ffffff" },
      2: { bg: "#d00000", text: "#ffffff" },
      3: { bg: "#ff4500", text: "#ffffff" },
      4: { bg: "#ff8c00", text: "#ffffff" },
      5: { bg: "#ffc107", text: "#111827" },
      6: { bg: "#c6d600", text: "#111827" },
      7: { bg: "#7cb342", text: "#ffffff" },
      8: { bg: "#00a676", text: "#ffffff" },
      9: { bg: "#008cba", text: "#ffffff" },
      10: { bg: "#3f51b5", text: "#ffffff" }
    };

    const color = rankColors[row.rank] || { bg: "#64748b", text: "#ffffff" };

    const icon = L.divIcon({
      className: "",
      html: `<div class="rank-marker" style="background:${color.bg}; color:${color.text};">${row.rank}</div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17]
    });

    L.marker(coords, { icon })
      .addTo(map)
      .bindPopup(`
        <strong>${row.rank}위 ${row.sido}</strong><br>
        분석 지역: ${formatNumber(row.totalCount, 0)}개<br>
        위험지역: ${formatNumber(row.dangerCount, 0)}개<br>
        위험지역 비율: ${formatNumber(row.dangerRatio * 100, 1)}%<br>
        해석: ${escapeHtml(row.description)}
      `);
  });
}
