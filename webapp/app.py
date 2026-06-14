from __future__ import annotations

from pathlib import Path
from typing import Iterable

import pandas as pd
import streamlit as st
import streamlit.components.v1 as components


ROOT = Path(__file__).resolve().parents[1]
MODEL_INPUT = ROOT / "data" / "04_model_input" / "sigungu_current_risk_grade_model_input.csv"
MODEL_METRICS = ROOT / "outputs" / "tables" / "model_metrics.csv"
RISK_TOP10 = ROOT / "outputs" / "tables" / "risk_grade_top10_assumed_limited.csv"
TARGET_DEFINITION = ROOT / "outputs" / "tables" / "target_definition_assumed_limited.md"
LIMITATIONS = ROOT / "outputs" / "tables" / "current_risk_model_limitations.md"
CONFUSION_MATRIX = ROOT / "outputs" / "figures" / "confusion_matrix.png"
HOTSPOT_MAP = ROOT / "outputs" / "maps" / "observed_hotspot_map.html"

REQUIRED_FILES = [MODEL_INPUT, MODEL_METRICS, RISK_TOP10, TARGET_DEFINITION, LIMITATIONS]

GRADE_LABELS = {"low": "낮음", "medium": "보통", "high": "높음"}
GRADE_COLORS = {"low": "#2563eb", "medium": "#d97706", "high": "#dc2626"}
COLUMN_LABELS = {
    "rank": "순위",
    "sido": "시도",
    "sigungu": "시군구",
    "region_name": "지역명",
    "risk_grade_assumed": "위험등급",
    "predicted_risk_grade_assumed": "예측 위험등급",
    "prob_high": "high 확률",
    "population": "인구",
    "active_registration_count": "이륜차 등록대수",
    "motorcycles_per_1000_population": "인구 1천 명당 이륜차",
    "accidents_per_1000_registered_motorcycles": "이륜차 1천 대당 사고지표",
    "hotspots_per_1000_registered_motorcycles": "이륜차 1천 대당 hotspot",
    "severity_score_per_1000_registered_motorcycles": "이륜차 1천 대당 심각도 지표",
    "model_type": "모델",
    "train_accuracy": "학습 Accuracy",
    "validation_accuracy": "검증 Accuracy",
    "train_loss": "학습 Loss",
    "validation_loss": "검증 Loss",
    "epochs_ran": "학습 Epoch",
    "assumption_status": "분석 조건",
}

HIDDEN_COLUMNS = {
    "sigungu_code",
    "prob_low",
    "prob_medium",
    "assumption_status",
    "predicted_risk_grade_assumed",
    "risk_grade_assumption",
    "value_status",
    "source_dataset",
    "feature_columns",
    "label_order",
}

st.set_page_config(
    page_title="대한민국 시군구별 이륜차 사고 위험등급 대시보드",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.markdown(
    """
    <style>
    .main .block-container { padding-top: 1.5rem; padding-bottom: 2rem; }
    .hero {
        border: 1px solid #dbe4ef;
        border-left: 6px solid #2563eb;
        background: #f8fafc;
        border-radius: 8px;
        padding: 1.1rem 1.25rem;
        margin-bottom: 1rem;
    }
    .hero h1 { font-size: 2rem; margin: 0 0 .55rem 0; line-height: 1.25; }
    .hero p { margin: .25rem 0; color: #334155; }
    .notice {
        border: 1px solid #f4c7c3;
        background: #fff7ed;
        border-radius: 8px;
        color: #7c2d12;
        padding: .9rem 1rem;
        font-weight: 700;
        margin-bottom: 1rem;
    }
    .section-card {
        border: 1px solid #e2e8f0;
        background: #ffffff;
        border-radius: 8px;
        padding: 1rem;
        margin: .5rem 0 1rem 0;
    }
    .badge {
        display: inline-block;
        min-width: 3.2rem;
        text-align: center;
        border-radius: 999px;
        padding: .22rem .7rem;
        color: white;
        font-weight: 800;
    }
    .muted { color: #64748b; font-size: .92rem; }
    </style>
    """,
    unsafe_allow_html=True,
)


@st.cache_data
def load_csv(path: Path) -> pd.DataFrame:
    return pd.read_csv(path, encoding="utf-8-sig")


@st.cache_data
def load_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def assert_required_files() -> None:
    missing = [str(path.relative_to(ROOT)) for path in REQUIRED_FILES if not path.exists()]
    if missing:
        st.error("필수 산출물 파일을 찾을 수 없습니다.")
        st.code("\n".join(missing))
        st.stop()


def split_region(region: object) -> tuple[str, str]:
    text = "" if pd.isna(region) else str(region).strip()
    parts = text.split(maxsplit=1)
    if len(parts) == 2:
        return parts[0], parts[1]
    if len(parts) == 1:
        return parts[0], ""
    return "", ""


def grade_to_label(value: object) -> str:
    key = str(value).strip().lower()
    return GRADE_LABELS.get(key, str(value))


def grade_badge(value: object) -> str:
    key = str(value).strip().lower()
    label = GRADE_LABELS.get(key, str(value))
    color = GRADE_COLORS.get(key, "#64748b")
    return f"<span class='badge' style='background:{color}'>{label}</span>"


def to_percent(value: object) -> str:
    if pd.isna(value):
        return "-"
    try:
        number = float(value)
    except (TypeError, ValueError):
        return str(value)
    if abs(number) <= 1:
        number *= 100
    return f"{number:.1f}%"


def to_number(value: object, digits: int = 2) -> str:
    if pd.isna(value):
        return "-"
    try:
        number = float(value)
    except (TypeError, ValueError):
        return str(value)
    if number.is_integer():
        return f"{number:,.0f}"
    return f"{number:,.{digits}f}"


def numeric_mean(df: pd.DataFrame, column: str) -> float | None:
    if column not in df.columns:
        return None
    series = pd.to_numeric(df[column], errors="coerce").dropna()
    if series.empty:
        return None
    return float(series.mean())


def metric_delta(value: object, average: float | None) -> str | None:
    if average is None or pd.isna(value):
        return None
    try:
        return f"전국 평균 대비 {float(value) - average:+,.2f}"
    except (TypeError, ValueError):
        return None


def safe_columns(df: pd.DataFrame, columns: Iterable[str]) -> list[str]:
    return [column for column in columns if column in df.columns]


def prepare_model_input(df: pd.DataFrame) -> pd.DataFrame:
    prepared = df.copy()
    split = prepared["region_name"].apply(split_region) if "region_name" in prepared.columns else []
    if len(prepared):
        prepared["sido"] = [item[0] for item in split]
        prepared["sigungu"] = [item[1] for item in split]
    else:
        prepared["sido"] = []
        prepared["sigungu"] = []
    return prepared


def prepare_top10(top10: pd.DataFrame, model_input: pd.DataFrame) -> pd.DataFrame:
    enriched = top10.copy()
    merge_keys = [key for key in ["sigungu_code", "region_name"] if key in enriched.columns and key in model_input.columns]
    add_columns = safe_columns(
        model_input,
        [
            "sigungu_code",
            "region_name",
            "population",
            "active_registration_count",
            "motorcycles_per_1000_population",
            "accidents_per_1000_registered_motorcycles",
            "hotspots_per_1000_registered_motorcycles",
            "severity_score_per_1000_registered_motorcycles",
        ],
    )
    if merge_keys and add_columns:
        enriched = enriched.merge(model_input[add_columns], on=merge_keys, how="left", suffixes=("", "_model"))
    split = enriched["region_name"].apply(split_region) if "region_name" in enriched.columns else []
    if len(enriched):
        enriched.insert(0, "rank", range(1, len(enriched) + 1))
        enriched["sido"] = [item[0] for item in split]
        enriched["sigungu"] = [item[1] for item in split]
    return enriched


def display_table(df: pd.DataFrame, columns: list[str]) -> pd.DataFrame:
    visible_columns = safe_columns(df, [column for column in columns if column not in HIDDEN_COLUMNS])
    table = df[visible_columns].copy()
    for column in ["risk_grade_assumed", "predicted_risk_grade_assumed"]:
        if column in table.columns:
            table[column] = table[column].map(grade_to_label)
    if "prob_high" in table.columns:
        table["prob_high"] = table["prob_high"].map(to_percent)
    for column in [
        "population",
        "active_registration_count",
        "motorcycles_per_1000_population",
        "accidents_per_1000_registered_motorcycles",
        "hotspots_per_1000_registered_motorcycles",
        "severity_score_per_1000_registered_motorcycles",
    ]:
        if column in table.columns:
            table[column] = table[column].map(lambda value: to_number(value, 2))
    return table.rename(columns=COLUMN_LABELS)


def metrics_table(metrics: pd.DataFrame) -> pd.DataFrame:
    table = metrics.copy()
    for column in ["train_accuracy", "validation_accuracy"]:
        if column in table.columns:
            table[column] = table[column].map(to_percent)
    for column in ["train_loss", "validation_loss"]:
        if column in table.columns:
            table[column] = pd.to_numeric(table[column], errors="coerce").map(lambda value: "-" if pd.isna(value) else f"{value:.4f}")
    keep = safe_columns(table, ["model_type", "train_accuracy", "validation_accuracy", "train_loss", "validation_loss", "epochs_ran", "assumption_status"])
    return table[keep].rename(columns=COLUMN_LABELS)


def card(title: str, body: str) -> None:
    st.markdown(f"<div class='section-card'><strong>{title}</strong><br><span class='muted'>{body}</span></div>", unsafe_allow_html=True)


def render_header() -> None:
    st.markdown(
        """
        <div class="hero">
          <h1>대한민국 시군구별 이륜차 사고 위험등급 대시보드</h1>
          <p>공공데이터를 시군구 단위로 통합하여 이륜차 사고 위험등급을 분석하고, 지도·지역 조회·모델 성능을 한 화면에서 확인할 수 있는 대시보드입니다.</p>
        </div>
        <div class="notice">본 결과는 공식 사고위험등급이 아닙니다. 공공데이터 기반 assumed/limited 분석용 파생 위험등급입니다.</div>
        """,
        unsafe_allow_html=True,
    )


def render_sources() -> None:
    st.markdown("### 데이터 출처와 특징")
    left, right = st.columns(2)
    with left:
        st.markdown(
            """
            - 사고다발지역 / 교통사고 관련 데이터: 도로교통공단 공공데이터
            - 행정구역 경계 및 코드: SGIS 행정구역 경계 자료
            - 주민등록 인구: 행정안전부 주민등록 인구통계
            - 이륜차 등록 현황: 공공데이터 기반 이륜차 등록자료
            """
        )
    with right:
        st.markdown(
            """
            - 서로 다른 공공데이터를 시군구 단위로 통합함
            - 사고다발지역 데이터는 개별 사고 1건이 아니라 사고 집중 공간 단위 정보임
            - 인구와 이륜차 등록자료는 시군구 단위 집계값만 사용함
            - 원천 데이터와 민감 식별자는 웹앱에서 표시하지 않음
            - 결과는 공식 사고위험등급이 아니라 assumed/limited 분석용 파생 위험등급임
            """
        )


def render_map_page(model_input: pd.DataFrame, top10: pd.DataFrame) -> None:
    st.subheader("전국 위험 분포 지도")
    st.caption("지도는 관측된 사고 집중 공간 단위 정보를 시각화합니다. 사고다발지역 한 행을 개별 사고 1건으로 해석하지 않습니다.")
    if HOTSPOT_MAP.exists():
        html = HOTSPOT_MAP.read_text(encoding="utf-8")
        components.html(html, height=730, scrolling=True)
    else:
        st.info("지도 산출물 파일이 없어 지도 표시를 건너뜁니다.")

    st.markdown("### 위험등급 Top10")
    top10_table = prepare_top10(top10, model_input)
    display_columns = [
        "rank",
        "sido",
        "sigungu",
        "risk_grade_assumed",
        "prob_high",
        "population",
        "active_registration_count",
        "motorcycles_per_1000_population",
        "accidents_per_1000_registered_motorcycles",
    ]
    st.dataframe(display_table(top10_table, display_columns), use_container_width=True, hide_index=True)

    with st.expander("상세 원본 컬럼 보기"):
        safe_raw = top10_table[[column for column in top10_table.columns if column not in {"prob_low", "prob_medium"}]].copy()
        st.dataframe(safe_raw, use_container_width=True, hide_index=True)


def render_lookup_page(model_input: pd.DataFrame, top10: pd.DataFrame) -> None:
    st.subheader("시군구별 위험등급 조회")
    st.caption("시도만 선택해도 해당 시도 전체 시군구 목록을 볼 수 있습니다. 시군구 선택은 선택 사항입니다.")

    lookup = model_input.copy()
    prob_source = top10[[column for column in ["sigungu_code", "region_name", "prob_high"] if column in top10.columns]].copy()
    merge_keys = [key for key in ["sigungu_code", "region_name"] if key in lookup.columns and key in prob_source.columns]
    if merge_keys and "prob_high" in prob_source.columns:
        lookup = lookup.merge(prob_source, on=merge_keys, how="left")
    elif "prob_high" not in lookup.columns:
        lookup["prob_high"] = pd.NA

    sido_options = sorted(lookup["sido"].dropna().unique())
    controls = st.columns([1, 1, 1.4])
    selected_sido = controls[0].selectbox("시도", sido_options)
    region_options = ["전체"] + sorted(lookup.loc[lookup["sido"] == selected_sido, "sigungu"].dropna().unique())
    selected_sigungu = controls[1].selectbox("시군구", region_options, index=0)
    keyword = controls[2].text_input("지역명 검색", placeholder="예: 화성, 중구")

    filtered = lookup.loc[lookup["sido"] == selected_sido].copy()
    if keyword:
        mask = filtered["region_name"].astype(str).str.contains(keyword, case=False, na=False)
        filtered = filtered.loc[mask]

    list_columns = [
        "sigungu",
        "risk_grade_assumed",
        "population",
        "active_registration_count",
        "motorcycles_per_1000_population",
        "accidents_per_1000_registered_motorcycles",
        "prob_high",
    ]
    st.dataframe(display_table(filtered, list_columns), use_container_width=True, hide_index=True)

    if selected_sigungu != "전체":
        detail = lookup.loc[(lookup["sido"] == selected_sido) & (lookup["sigungu"] == selected_sigungu)]
        if not detail.empty:
            row = detail.iloc[0]
            st.markdown(f"### {row.get('region_name', selected_sigungu)}")
            st.markdown(f"위험등급: {grade_badge(row.get('risk_grade_assumed'))}", unsafe_allow_html=True)
            avg_motorcycle = numeric_mean(lookup, "motorcycles_per_1000_population")
            avg_accident = numeric_mean(lookup, "accidents_per_1000_registered_motorcycles")
            avg_hotspot = numeric_mean(lookup, "hotspots_per_1000_registered_motorcycles")
            cols = st.columns(6)
            cols[0].metric("인구", to_number(row.get("population"), 0))
            cols[1].metric("이륜차 등록대수", to_number(row.get("active_registration_count"), 0))
            cols[2].metric("인구 1천 명당 이륜차", to_number(row.get("motorcycles_per_1000_population")), metric_delta(row.get("motorcycles_per_1000_population"), avg_motorcycle))
            cols[3].metric("이륜차 1천 대당 사고지표", to_number(row.get("accidents_per_1000_registered_motorcycles")), metric_delta(row.get("accidents_per_1000_registered_motorcycles"), avg_accident))
            cols[4].metric("이륜차 1천 대당 hotspot", to_number(row.get("hotspots_per_1000_registered_motorcycles")), metric_delta(row.get("hotspots_per_1000_registered_motorcycles"), avg_hotspot))
            cols[5].metric("high 확률", to_percent(row.get("prob_high")))

            with st.expander("상세 원본 컬럼 보기"):
                safe_detail = row.drop(labels=[column for column in HIDDEN_COLUMNS if column in row.index], errors="ignore")
                st.dataframe(safe_detail.to_frame("값"), use_container_width=True)


def render_model_page(metrics: pd.DataFrame) -> None:
    st.subheader("모델 성능 및 해석")
    card(
        "모델 설명",
        "본 모델은 시군구별 인구, 이륜차 등록대수, 이륜차 등록률, 사고 관련 파생 지표를 활용하여 위험등급을 low / medium / high로 분류하는 Keras 기반 신경망 모델입니다.",
    )
    left, right = st.columns(2)
    with left:
        card("Baseline 모델", "기본 신경망 구조로 만든 비교 기준 모델입니다. 최소한의 구조로 검증 성능을 확인하는 기준점입니다.")
    with right:
        card("Advanced 모델", "더 안정적인 학습을 위해 구조와 학습 설정을 확장한 최종 선정 모델입니다. 본 대시보드에서는 Advanced 모델을 최종 모델로 설명합니다.")

    st.markdown("### 성능표")
    st.dataframe(metrics_table(metrics), use_container_width=True, hide_index=True)

    if CONFUSION_MATRIX.exists():
        st.image(str(CONFUSION_MATRIX), caption="검증 데이터 Confusion Matrix")
    else:
        st.info("confusion_matrix.png 파일이 없어 혼동행렬 표시를 건너뜁니다.")

    st.markdown("### 모델 한계")
    st.markdown(
        """
        - 다음 연도 사고 예측 모델이 아님
        - 공식 위험등급이 아님
        - 현재 관측 집계자료 기반
        - 시군구 단위 집계라 개별 사고 예측 불가
        - 사고다발지역은 개별 사고 1건이 아니라 사고 집중 공간 단위 정보
        - 지역명/코드 매칭 한계 존재
        """
    )


def render_conclusion_page() -> None:
    st.subheader("결론")
    st.markdown(
        """
        공공데이터를 시군구 단위로 통합해 이륜차 사고 위험등급 분류 모델을 구축했습니다.
        Advanced Keras 모델은 Baseline 모델보다 좋은 검증 성능을 보여 최종 모델로 설명했습니다.
        웹 대시보드에서는 지도, 지역 조회, 모델 성능을 한 화면에서 확인할 수 있습니다.
        다만 본 위험등급은 공식 등급이 아니라 assumed/limited 조건의 분석용 파생 등급입니다.
        """
    )
    st.markdown("### 보고서용 문장")
    st.info(
        "본 프로젝트에서는 도로교통공단, SGIS, 주민등록 인구, 이륜차 등록자료 등 공공데이터를 시군구 단위로 통합하여 이륜차 사고 위험등급 분류 모델을 구축하였다. Keras 기반 Baseline 모델과 Advanced 모델을 비교한 결과, Advanced 모델이 더 높은 검증 정확도와 낮은 손실을 보여 최종 모델로 선정되었다. 다만 본 위험등급은 공식 사고위험등급이 아니라 assumed/limited 조건의 분석용 파생 등급이므로 실제 정책 판단에는 추가 검증이 필요하다."
    )

    with st.expander("Target 생성 기준"):
        st.markdown(load_text(TARGET_DEFINITION))
    with st.expander("현재 분석 한계"):
        st.markdown(load_text(LIMITATIONS))


def render_updates_page() -> None:
    st.subheader("업데이트 예정")
    st.markdown(
        """
        - 연도별 사고 데이터 추가
        - 실제 사고 건수 기반 검증
        - 시군구 코드 매칭 정확도 개선
        - 최신 인구 및 이륜차 등록자료 반영
        - 지역별 상세 그래프 추가
        - 모바일 화면 최적화
        - 미래 사고위험 예측 모델 확장
        - 지도 시각화 고도화
        """
    )


def main() -> None:
    assert_required_files()
    model_input = prepare_model_input(load_csv(MODEL_INPUT))
    metrics = load_csv(MODEL_METRICS)
    top10 = load_csv(RISK_TOP10)

    render_header()

    total_regions = len(model_input)
    high_regions = int((model_input.get("risk_grade_assumed", pd.Series(dtype=str)).astype(str).str.lower() == "high").sum())
    avg_motorcycles = numeric_mean(model_input, "motorcycles_per_1000_population")
    avg_accident = numeric_mean(model_input, "accidents_per_1000_registered_motorcycles")
    overview = st.columns(4)
    overview[0].metric("분석 시군구", f"{total_regions:,}")
    overview[1].metric("높음 등급 지역", f"{high_regions:,}")
    overview[2].metric("평균 인구 1천 명당 이륜차", to_number(avg_motorcycles))
    overview[3].metric("평균 이륜차 1천 대당 사고지표", to_number(avg_accident))

    render_sources()

    tab_map, tab_lookup, tab_model, tab_conclusion, tab_updates = st.tabs(["지도", "시군구 조회", "모델 성능", "결론", "업데이트 예정"])
    with tab_map:
        render_map_page(model_input, top10)
    with tab_lookup:
        render_lookup_page(model_input, top10)
    with tab_model:
        render_model_page(metrics)
    with tab_conclusion:
        render_conclusion_page()
    with tab_updates:
        render_updates_page()


if __name__ == "__main__":
    main()
