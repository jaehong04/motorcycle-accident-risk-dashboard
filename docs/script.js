const PATHS = {
  modelInput: "data/04_model_input/sigungu_current_risk_grade_model_input.csv",
  top10: "outputs/tables/risk_grade_top10_assumed_limited.csv",
  metrics: "outputs/tables/model_metrics.csv"
};

let modelRows = [];
let top10Rows = [];
let metricsRows = [];

document.addEventListener("DOMContentLoaded", async () => {
  setupTabs();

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

function setupTabs() {
  document.querySelectorAll(".tab").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
      button.classList.add("active");
      document.getElementById(button.dataset.target).classList.add("active");
    });
  });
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
    next.__grade = gradeKo(findValue(next, ["risk_grade", "predicted_risk_grade_assumed", "target_grade", "위험등급"]));
    next.__probHigh = toNumber(findValue(next, ["prob_high", "high_probability", "high 확률"]));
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
  const v = String(value || "").toLowerCase();
  if (v.includes("high") || v.includes("높")) return "높음";
  if (v.includes("medium") || v.includes("보통") || v.includes("mid")) return "보통";
  if (v.includes("low") || v.includes("낮")) return "낮음";
  return value || "미확인";
}

function gradeBadge(value) {
  const ko = gradeKo(value);
  const cls = ko === "높음" ? "badge-high" : ko === "보통" ? "badge-medium" : "badge-low";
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
  const source = top10Rows.length ? top10Rows : modelRows;
  const rows = [...source]
    .sort((a, b) => (b.__probHigh ?? 0) - (a.__probHigh ?? 0))
    .slice(0, 10)
    .map((row, idx) => ({ ...row, __rank: idx + 1 }));

  const columns = [
    { label: "순위", render: (r) => r.__rank },
    { label: "시도", render: (r) => escapeHtml(r.__sido) },
    { label: "시군구", render: (r) => escapeHtml(r.__sigungu) },
    { label: "위험등급", render: (r) => gradeBadge(r.__grade) },
    { label: "high 확률", render: (r) => formatPercent(r.__probHigh) },
    { label: "인구", render: (r) => formatMaybeNumber(findValue(r, ["population", "population_total", "인구"])) },
    { label: "이륜차 등록대수", render: (r) => formatMaybeNumber(findValue(r, ["registered_motorcycles", "motorcycle_count", "이륜차 등록대수"])) },
    { label: "인구 1천 명당 이륜차", render: (r) => formatMaybeNumber(findValue(r, ["motorcycles_per_1000_population", "motorcycle_per_1000_population", "인구 1천 명당 이륜차"])) },
    { label: "이륜차 1천 대당 사고지표", render: (r) => formatMaybeNumber(findValue(r, ["severity_score_per_1000_registered_motorcycles", "risk_per_1000_motorcycles", "이륜차 1천 대당 사고지표"])) }
  ];

  renderTable("top10Table", rows, columns);
}

function setupLookup() {
  const sidoSelect = document.getElementById("sidoSelect");
  const sigunguSelect = document.getElementById("sigunguSelect");
  const searchInput = document.getElementById("searchInput");

  const sidos = [...new Set(modelRows.map((r) => r.__sido).filter(Boolean))].sort();
  sidoSelect.innerHTML = sidos.map((sido) => `<option value="${escapeHtml(sido)}">${escapeHtml(sido)}</option>`).join("");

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

function renderRegionTable(rows) {
  const columns = [
    { label: "시군구", render: (r) => escapeHtml(r.__sigungu) },
    { label: "위험등급", render: (r) => gradeBadge(r.__grade) },
    { label: "인구", render: (r) => formatMaybeNumber(findValue(r, ["population", "population_total", "인구"])) },
    { label: "이륜차 등록대수", render: (r) => formatMaybeNumber(findValue(r, ["registered_motorcycles", "motorcycle_count", "이륜차 등록대수"])) },
    { label: "인구 1천 명당 이륜차", render: (r) => formatMaybeNumber(findValue(r, ["motorcycles_per_1000_population", "motorcycle_per_1000_population", "인구 1천 명당 이륜차"])) },
    { label: "이륜차 1천 대당 사고지표", render: (r) => formatMaybeNumber(findValue(r, ["severity_score_per_1000_registered_motorcycles", "risk_per_1000_motorcycles", "이륜차 1천 대당 사고지표"])) },
    { label: "high 확률", render: (r) => formatPercent(r.__probHigh) }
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

  const avgMotorcycles = average(modelRows.map((r) => toNumber(findValue(r, ["motorcycles_per_1000_population", "motorcycle_per_1000_population", "인구 1천 명당 이륜차"]))).filter((v) => v !== null));
  const selectedMotorcycles = toNumber(findValue(row, ["motorcycles_per_1000_population", "motorcycle_per_1000_population", "인구 1천 명당 이륜차"]));

  target.innerHTML = [
    metric("위험등급", gradeBadge(row.__grade), `${row.__sido} ${row.__sigungu}`),
    metric("인구", formatMaybeNumber(findValue(row, ["population", "population_total", "인구"]))),
    metric("이륜차 등록대수", formatMaybeNumber(findValue(row, ["registered_motorcycles", "motorcycle_count", "이륜차 등록대수"]))),
    metric("high 확률", formatPercent(row.__probHigh)),
    metric("인구 1천 명당 이륜차", formatMaybeNumber(selectedMotorcycles), avgMotorcycles ? `전국 평균 ${formatNumber(avgMotorcycles, 2)}` : ""),
    metric("이륜차 1천 대당 사고지표", formatMaybeNumber(findValue(row, ["severity_score_per_1000_registered_motorcycles", "risk_per_1000_motorcycles", "이륜차 1천 대당 사고지표"]))),
    metric("이륜차 1천 대당 hotspot", formatMaybeNumber(findValue(row, ["hotspots_per_1000_registered_motorcycles", "hotspot_per_1000_motorcycles", "이륜차 1천 대당 hotspot"]))),
  ].join("");
}

function average(values) {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function renderModelMetrics() {
  const tableRows = metricsRows.map((row) => ({ ...row }));
  const metricKeys = Object.keys(tableRows[0] || {});

  const columns = metricKeys.map((key) => ({
    label: metricLabel(key),
    render: (r) => formatMetricValue(key, r[key])
  }));
  renderTable("modelMetricsTable", tableRows, columns);

  const advanced = tableRows.find((r) => String(findValue(r, ["model", "model_name", "모델"])).toLowerCase().includes("advanced")) || tableRows[tableRows.length - 1] || {};
  const baseline = tableRows.find((r) => String(findValue(r, ["model", "model_name", "모델"])).toLowerCase().includes("baseline")) || tableRows[0] || {};

  document.getElementById("metricCards").innerHTML = [
    metric("Baseline Validation Accuracy", formatMetricValue("validation_accuracy", findValue(baseline, ["validation_accuracy", "val_accuracy", "Validation Accuracy"]))),
    metric("Advanced Validation Accuracy", formatMetricValue("validation_accuracy", findValue(advanced, ["validation_accuracy", "val_accuracy", "Validation Accuracy"]))),
    metric("Baseline Validation Loss", formatMetricValue("validation_loss", findValue(baseline, ["validation_loss", "val_loss", "Validation Loss"]))),
    metric("Advanced Validation Loss", formatMetricValue("validation_loss", findValue(advanced, ["validation_loss", "val_loss", "Validation Loss"])))
  ].join("");
}

function metricLabel(key) {
  const map = {
    model: "모델",
    model_name: "모델",
    train_accuracy: "Train Accuracy",
    validation_accuracy: "Validation Accuracy",
    val_accuracy: "Validation Accuracy",
    train_loss: "Train Loss",
    validation_loss: "Validation Loss",
    val_loss: "Validation Loss",
    selected: "선정 여부"
  };
  return map[key] || key;
}

function formatMetricValue(key, value) {
  const lower = String(key).toLowerCase();
  const n = toNumber(value);
  if (n === null) return escapeHtml(value || "-");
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
  ["top10Table", "regionTable", "modelMetricsTable"].forEach((id) => {
    const target = document.getElementById(id);
    if (target) target.innerHTML = msg;
  });
}
