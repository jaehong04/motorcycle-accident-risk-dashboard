# Streamlit Dashboard

대한민국 시군구별 이륜차 사고 위험등급 분류 결과를 로컬에서 확인하는 Streamlit 웹앱입니다.

## 실행 방법

프로젝트 루트 `C:\motorcycle_accident_ai_workspace`에서 실행합니다.

```powershell
.\.venv\Scripts\python.exe -m streamlit run webapp/app.py
```

브라우저가 자동으로 열리지 않으면 터미널에 표시되는 `http://localhost:8501` 주소로 접속합니다.

## 사용하는 산출물

- `data/04_model_input/sigungu_current_risk_grade_model_input.csv`
- `outputs/tables/model_metrics.csv`
- `outputs/tables/risk_grade_top10_assumed_limited.csv`
- `outputs/tables/target_definition_assumed_limited.md`
- `outputs/tables/current_risk_model_limitations.md`
- `outputs/figures/confusion_matrix.png`
- `outputs/maps/observed_hotspot_map.html`

원천 데이터는 웹앱에서 직접 읽거나 표시하지 않습니다.

## 주요 기능

- 시도/시군구 선택 후 위험등급과 주요 feature 확인
- 위험등급 Top10 표 확인
- baseline/advanced Keras 모델 성능 확인
- confusion matrix 이미지 확인
- 관측 사고다발지역 지도 확인
- target 생성 기준과 한계점 확인

## 주의사항

- 웹앱의 위험등급은 공식 사고위험등급이 아닙니다.
- 모든 위험등급 결과는 `assumed/limited` 분석용 파생 결과입니다.
- 사고다발지역 한 행은 개별 사고 한 건이 아니라 공간 클러스터 집계입니다.
- 원천 등록자료의 민감 식별자는 사용하지 않습니다.
- 다음 연도 예측이 아니라 현재 관측 집계자료 기반 위험등급 분류 결과입니다.
