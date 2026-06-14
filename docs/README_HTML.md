# HTML 버전 대시보드

이 폴더는 기존 Streamlit 대시보드를 정적 HTML/CSS/JavaScript 형태로 보여주는 버전입니다.

## 사용 방법

1. 현재 GitHub 저장소 안에 `html_site` 폴더를 만듭니다.
2. 이 압축 파일의 내용을 `html_site` 폴더에 넣습니다.
3. 아래 배포용 파일/폴더를 `html_site` 안에도 같은 구조로 복사합니다.

필요한 데이터/산출물:

```text
data/04_model_input/sigungu_current_risk_grade_model_input.csv
outputs/tables/model_metrics.csv
outputs/tables/risk_grade_top10_assumed_limited.csv
outputs/figures/confusion_matrix.png
outputs/maps/observed_hotspot_map.html
```

최종 구조 예시:

```text
html_site/
 ├─ index.html
 ├─ style.css
 ├─ script.js
 ├─ data/04_model_input/sigungu_current_risk_grade_model_input.csv
 └─ outputs/
    ├─ tables/
    │  ├─ model_metrics.csv
    │  └─ risk_grade_top10_assumed_limited.csv
    ├─ figures/
    │  └─ confusion_matrix.png
    └─ maps/
       └─ observed_hotspot_map.html
```

## 로컬 확인 방법

파일을 더블클릭하면 CSV fetch가 막힐 수 있습니다.  
가능하면 VS Code Live Server 또는 간단한 로컬 서버를 사용하세요.

Python이 있으면:

```powershell
cd html_site
python -m http.server 8000
```

브라우저:

```text
http://localhost:8000
```

## 주의

- 공식 사고위험등급이 아닙니다.
- assumed/limited 분석용 파생 위험등급입니다.
- 원천 데이터와 민감 식별자는 포함하지 마세요.
