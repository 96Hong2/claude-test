---
description: Planner Agent가 테스트 케이스와 시나리오를 설계하고 체크리스트 md 리포트를 제공
usage: /test-plan [기능명] ["선택적 지시사항"]
examples:
  - /test-plan 로그인
  - /test-plan 결제 "카드 실패 케이스와 환불 플로우 위주로 설계해줘"
---

# /test-plan 실행 흐름

## 파라미터 처리 원칙

### 방식 1: 기능명만 전달
예) /test-plan 로그인
예) /test-plan 장바구니

→ 해당 기능에 대해 플러그인이 스스로 판단하여 테스트를 설계·실행한다.
   CLAUDE.md 및 프로젝트 컨텍스트를 기반으로 적절한 범위와 방법을 결정한다.

### 방식 2: 기능명 + 구체적 지시 전달
예) /test-plan 결제 "카드 실패 케이스와 환불 플로우 위주로 설계해줘"
예) /test-plan 회원가입 "이메일 중복 검증과 비밀번호 정책 엣지케이스에 집중"

→ 사용자의 지시가 플러그인의 기본 판단보다 항상 우선한다.
   지시에 없는 항목은 기본 로직을 따르되, 지시와 충돌하면 지시를 따른다.
   지시가 모호하거나 실행 불가능한 경우에만 사용자에게 확인을 요청한다.

---

## Step 1: 프로젝트 컨텍스트 파악 (skills/project-context.md 참조)

- CLAUDE.md가 있으면 읽는다 → 다른 파일은 읽지 않는다 (토큰 절약)
- 없으면 package.json → README.md → src/ 최상위 구조 순서로 파악한다
- 기술스택, 주요 엔드포인트, 핵심 유저 플로우를 파악한다
- 파악 후 한 문단으로 요약하여 컨텍스트로 유지한다

---

## Step 2: Planner Agent 활성화

1. 사용자 지시가 있으면 지시를 최우선으로 반영하여 설계 방향을 결정한다
2. `testsprite.generate_test_cases(feature, context, instruction)` 로 테스트 케이스 생성
3. `testsprite.suggest_edge_cases(feature, testCases)` 로 엣지 케이스 보완
4. `skills/test-design.md` 의 기법(동등분할, 경계값, 상태전이)을 적용하여 케이스 정제
5. Critical / Major / Edge Case 로 우선순위 분류

---

## Step 3: 리포트 생성 (templates/report-plan.md 포맷 사용)

- 파일명: `test-plan-{기능명}-{YYYYMMDD}.md`
- 위치: `{프로젝트루트}/test-reports/`
- 디렉터리가 없으면 자동 생성한다

---

## 주의사항

- 실제 테스트는 실행하지 않는다
- CLAUDE.md가 있으면 프로젝트 파악에 다른 파일을 추가로 읽지 않는다 (토큰 절약)
- Orchestrator / Executor / Refactor Agent는 활성화하지 않는다
