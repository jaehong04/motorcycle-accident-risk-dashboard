# Streamlit Cloud Deployment Checklist

## GitHub에 포함할 파일

- `.gitignore`
- `README.md`
- `requirements.txt`
- `webapp/app.py`
- `webapp/README.md`
- `webapp/requirements.txt`
- `data/04_model_input/sigungu_current_risk_grade_model_input.csv`
- `outputs/tables/model_metrics.csv`
- `outputs/tables/risk_grade_top10_assumed_limited.csv`
- `outputs/tables/target_definition_assumed_limited.md`
- `outputs/tables/current_risk_model_limitations.md`
- `outputs/figures/confusion_matrix.png`
- `outputs/maps/observed_hotspot_map.html`

## GitHub에 포함하지 않을 파일과 폴더

- `data/00_inbox/`
- `data/01_raw/`
- `data/02_interim/`
- `data/03_processed/`
- `.venv/`
- `.runtime/`
- `models/`
- `logs/`
- `.env`
- `.streamlit/secrets.toml`

## 배포 전 확인

- `git status --ignored`로 제외 대상이 GitHub 커밋 후보에 들어가지 않았는지 확인합니다.
- 원천 등록자료, 민감 식별자, API 키, 토큰, 비밀번호가 커밋 대상에 포함되지 않았는지 확인합니다.
- Streamlit Cloud의 main file path는 `webapp/app.py`로 설정합니다.
- Streamlit Cloud는 프로젝트 루트의 `requirements.txt`를 사용합니다.
- 웹앱 상단에 `assumed/limited` 분석용 파생 위험등급 안내가 표시되는지 확인합니다.

## 로컬 실행

```powershell
.\.venv\Scripts\python.exe -m streamlit run webapp/app.py
```
