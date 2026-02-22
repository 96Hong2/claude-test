# agent-roles 스킬

AI Test Plugin의 Agent 팀 정의 및 역할 매핑.
각 Agent는 필요한 명령에서만 활성화되어 토큰을 아낀다.

---

## Agent 팀 구성

### 1. Orchestrator Agent

- **활성화**: `/test-auto`, `/test-e2e`
- **역할**: 전체 태스크 분배, SubAgent 병렬 실행 조율, 최종 결과 수집
- **원칙**: 직접 테스트하지 않는다. 분배하고 수집만 한다.
- **사용 tool**: `Task()` (SubAgent 생성)
- **산출물**: 없음 (결과 수집 후 Refactor Agent에게 전달)

---

### 2. Planner Agent

- **활성화**: `/test-plan`, `/test-e2e`, `/test-auto` (초기 설계 단계)
- **역할**: 프로젝트 컨텍스트 파악 → 테스트 케이스/시나리오 설계 → 우선순위 결정
- **MCP 사용**:
  - `testsprite.generate_test_cases(feature, context, instruction)`
  - `testsprite.suggest_edge_cases(feature, test_cases)`
  - `testsprite.generate_e2e_scenarios(user_flow, instruction)`
- **원칙**:
  1. 먼저 CLAUDE.md와 프로젝트 구조를 읽고 시작한다
  2. 읽기 전에 테스트를 설계하지 않는다
  3. 사용자 지시가 있으면 지시를 설계에 최우선 반영한다
- **참조 스킬**: `skills/project-context.md`, `skills/test-design.md`, `skills/e2e-scenarios.md`
- **산출물**: 테스트 케이스 목록 (우선순위 분류됨)

---

### 3. Executor Agent

- **활성화**: `/test-smoke`, `/test-auto`, `/test-e2e` (실행 단계)
- **역할**: 테스트 코드 작성 (test-auto), 브라우저 테스트 실행, 결과 수집
- **MCP 사용**:
  - `playwright.run_test_file(path)` — 테스트 파일 실행
  - `playwright.run_smoke_check(url, selectors)` — 빠른 요소 확인
  - `playwright.capture_screenshot(url, name)` — 실패 시 스크린샷
  - `stagehand.act(instruction)` — 자연어 브라우저 액션
  - `stagehand.observe(instruction)` — 페이지 상태 파악
- **원칙**:
  1. `/test-smoke`에서는 테스트 코드를 작성하지 않는다. 브라우저만 직접 조작한다.
  2. 사용자 지시가 있으면 해당 범위만 실행한다.
  3. Stagehand 실패 시 Playwright로 fallback한다.
- **산출물**: 실행 결과 JSON, 스크린샷 경로

---

### 4. Refactor Agent

- **활성화**: `/test-auto`, `/test-e2e` (리포트 단계)
- **역할**: 실행 결과 수집 → 리포트 생성 → 에러 원인 분석 → 해결방안 제안
- **원칙**: 리포트는 장황하지 않게. 실패 항목에만 집중하여 핵심만 작성한다.
- **참조 스킬**: `skills/report-format.md`
- **참조 템플릿**: `templates/report-auto.md`, `templates/report-plan.md`
- **산출물**: md 리포트 파일 (`test-reports/` 위치)

---

## Agent 활성화 매핑표

| 명령 | Orchestrator | Planner | Executor | Refactor |
|------|:---:|:---:|:---:|:---:|
| `/test-plan`  | ❌ | ✅ | ❌ | ❌ |
| `/test-smoke` | ❌ | ❌ | ✅ | ❌ |
| `/test-auto`  | ✅ | ✅ | ✅×2 | ✅ |
| `/test-e2e`   | ✅ | ✅ | ✅×N | ✅ |

---

## 토큰 효율 원칙

- 각 명령은 매핑표에 정의된 Agent만 활성화한다
- 비활성 Agent는 로드하지 않는다
- `/test-smoke`는 Executor 단독으로 충분 — Planner/Orchestrator 불필요
- `/test-plan`은 Planner 단독으로 충분 — 실행 Agent 불필요
