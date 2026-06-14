from __future__ import annotations

from pathlib import Path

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

REQUIRED_FILES = [
    MODEL_INPUT,
    MODEL_METRICS,
    RISK_TOP10,
    TARGET_DEFINITION,
    LIMITATIONS,
]


st.set_page_config(
    page_title="이륜차 사고 위험등급 대시보드",
    layout="wide",
    initial_sidebar_state="expanded",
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
        st.error("필수 산출물이 없습니다.")
        st.code("\n".join(missing))
        st.stop()


def grade_badge(grade: str) -> str:
    colors = {"low": "#1976d2", "medium": "#ed6c02", "high": "#d32f2f"}
    color = colors.get(str(grade), "#616161")
    return (
        f"<span style='background:{color};color:white;padding:0.25rem 0.6rem;"
        f"border-radius:4px;font-weight:700'>{grade}</span>"
    )


def format_number(value: object, digits: int = 2) -> str:
    if pd.isna(value):
        return "-"
    if isinstance(value, (int, float)):
        return f"{value:,.{digits}f}"
    try:
        return f"{float(value):,.{digits}f}"
    except (TypeError, ValueError):
        return str(value)


def main() -> None:
    assert_required_files()

    model_input = load_csv(MODEL_INPUT)
    metrics = load_csv(MODEL_METRICS)
    top10 = load_csv(RISK_TOP10)

    st.title("대한민국 시군구별 이륜차 사고 위험등급 분류")
    st.warning(
        "이 결과는 공식 사고위험등급이 아닙니다. 공공데이터 기반 `assumed/limited` "
        "분석용 파생 위험등급이며, 현재 관측 집계자료를 사용한 로컬 분석 결과입니다."
    )
    st.caption(
        "웹앱은 모델 입력 데이터와 결과 산출물만 읽습니다. 원천 데이터와 민감 식별자는 표시하거나 사용하지 않습니다."
    )

    tab_lookup, tab_top10, tab_metrics, tab_map, tab_limits = st.tabs(
        ["시군구 조회", "위험등급 Top10", "모델 성능", "지도", "한계점"]
    )

    with tab_lookup:
        st.subheader("시군구별 위험등급 조회")
        lookup = model_input.copy()
        lookup["sido_name"] = lookup["region_name"].astype(str).str.split().str[0]
        sido_options = sorted(lookup["sido_name"].dropna().unique())
        left, right = st.columns([1, 1])
        with left:
            selected_sido = st.selectbox("시도", sido_options)
        sigungu_options = sorted(
            lookup.loc[lookup["sido_name"] == selected_sido, "region_name"].dropna().unique()
        )
        with right:
            selected_region = st.selectbox("시군구", sigungu_options)

        row = lookup.loc[lookup["region_name"] == selected_region].iloc[0]
        st.markdown(f"### {selected_region}")
        st.markdown(
            f"위험등급: {grade_badge(row['risk_grade_assumed'])} "
            f"<span style='color:#666'>assumed/limited</span>",
            unsafe_allow_html=True,
        )

        kpi_cols = st.columns(5)
        kpi_cols[0].metric("인구", f"{float(row['population']):,.0f}")
        kpi_cols[1].metric("이륜차 등록대수", f"{float(row['active_registration_count']):,.0f}")
        kpi_cols[2].metric(
            "인구 1천 명당 이륜차",
            format_number(row["motorcycles_per_1000_population"]),
        )
        kpi_cols[3].metric(
            "이륜차 1천 대당 사고지표",
            format_number(row["accidents_per_1000_registered_motorcycles"]),
        )
        kpi_cols[4].metric(
            "이륜차 1천 대당 hotspot",
            format_number(row["hotspots_per_1000_registered_motorcycles"]),
        )

        st.info(
            "표시된 위험등급은 target score의 3분위 기반 파생 등급입니다. "
            "Target 생성에 사용된 심각도 점수는 모델 feature에서 제외했습니다."
        )
        display_columns = [
            "sigungu_code",
            "region_name",
            "risk_grade_assumed",
            "population",
            "active_registration_count",
            "motorcycles_per_1000_population",
            "accidents_per_1000_registered_motorcycles",
            "hotspots_per_1000_registered_motorcycles",
            "value_status",
        ]
        st.dataframe(row[display_columns].to_frame("value"), use_container_width=True)

    with tab_top10:
        st.subheader("위험등급 Top10")
        st.caption("선정 모델의 `high` 등급 확률 기준 Top10입니다. 공식 순위가 아니라 assumed/limited 분석 결과입니다.")
        st.dataframe(top10, use_container_width=True, hide_index=True)

    with tab_metrics:
        st.subheader("모델 성능")
        st.dataframe(metrics, use_container_width=True, hide_index=True)
        if CONFUSION_MATRIX.exists():
            st.image(str(CONFUSION_MATRIX), caption="Validation confusion matrix")
        else:
            st.warning("confusion_matrix.png 파일이 없습니다.")

    with tab_map:
        st.subheader("관측 사고다발지역 지도")
        st.caption("원천 행을 개별 사고로 해석하지 않습니다. 지도는 관측 사고다발지역 집계 위치를 표시합니다.")
        if HOTSPOT_MAP.exists():
            html = HOTSPOT_MAP.read_text(encoding="utf-8")
            components.html(html, height=650, scrolling=True)
        else:
            st.warning("observed_hotspot_map.html 파일이 없습니다.")

    with tab_limits:
        st.subheader("Target 생성 기준")
        st.markdown(load_text(TARGET_DEFINITION))
        st.subheader("한계점")
        st.markdown(load_text(LIMITATIONS))


if __name__ == "__main__":
    main()
