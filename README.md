# 대한민국 시군구별 이륜차 사고 위험등급 대시보드

이 저장소는 공공데이터 기반 분석 결과를 Streamlit 웹앱으로 확인하기 위한 배포용 구조입니다.

중요: 이 웹앱의 위험등급은 공식 사고위험등급이 아닙니다. 현재 확보된 시군구 단위 관측 지표를 바탕으로 만든 `assumed/limited` 분석용 파생 위험등급입니다.

## 포함 데이터

배포 저장소에는 웹앱 실행에 필요한 모델 입력 및 결과 산출물만 포함합니다.

- `data/04_model_input/sigungu_current_risk_grade_model_input.csv`
- `outputs/tables/model_metrics.csv`
- `outputs/tables/risk_grade_top10_assumed_limited.csv`
- `outputs/tables/target_definition_assumed_limited.md`
- `outputs/tables/current_risk_model_limitations.md`
- `outputs/figures/confusion_matrix.png`
- `outputs/maps/observed_hotspot_map.html`

원천 데이터, 수동 다운로드 파일, 중간 처리 파일, 모델 파일, 로그, 로컬 Python 런타임은 GitHub에 올리지 않습니다.

## 로컬 실행

프로젝트 루트에서 실행합니다.

```powershell
.\.venv\Scripts\python.exe -m streamlit run webapp/app.py
```

별도 환경에서 실행할 경우:

```powershell
python -m pip install -r requirements.txt
python -m streamlit run webapp/app.py
```

## Streamlit Community Cloud 배포

1. GitHub 저장소에 이 프로젝트를 업로드합니다.
2. Streamlit Community Cloud에서 새 앱을 생성합니다.
3. Repository와 branch를 선택합니다.
4. Main file path에 다음 값을 입력합니다.

```text
webapp/app.py
```

5. Python dependencies는 프로젝트 루트의 `requirements.txt`를 사용합니다.

## 개인정보 및 원천자료 제외 원칙

- `data/00_inbox`, `data/01_raw`, `data/02_interim`, `data/03_processed`는 배포하지 않습니다.
- `.venv`, `.runtime`, `models`, `logs`는 배포하지 않습니다.
- 원천 등록자료와 민감 식별자는 웹앱 입력이나 GitHub 배포물에 포함하지 않습니다.
- 웹앱은 시군구 단위 집계값과 분석 결과 산출물만 사용합니다.

## 한계

- 위험등급은 공식 등급이 아니라 분석용 파생 등급입니다.
- 사고다발지역 자료의 한 행은 개별 사고 한 건이 아니라 집계 단위입니다.
- 현재 모델은 확보 가능한 시군구 단위 지표만 사용하므로, 원자료의 정의와 수집 범위에 따른 제약이 있습니다.
