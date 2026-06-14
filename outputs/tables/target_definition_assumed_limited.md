# Target 생성 기준

- 상태: `assumed`, `limited`, `derived`
- 공식 위험등급이 아니라 분석용 파생 위험등급입니다.
- Target score: `severity_score_per_1000_registered_motorcycles`
- 산식: `severity_score / active_registration_count * 1000`
- 등급: target score의 3분위 기준 `low`, `medium`, `high`
- 누수 방지: target score와 원본 심각도 구성 컬럼은 모델 feature에서 제외했습니다.
- 개인정보: 원천 등록자료의 민감 식별자는 사용하지 않았고 집계 등록대수만 사용했습니다.
