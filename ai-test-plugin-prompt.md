# AI 테스트 자동화 Claude Code Plugin 개발 프롬프트 v2

## 목표

팀원들이 단 하나의 플러그인만 설치하면 AI 기반 테스트 자동화를
즉시 사용할 수 있는 Claude Code Plugin을 MVP로 개발한다.
전수테스트 없이 핵심 기능만 포함하며, 토큰 효율을 최우선으로 설계한다.
배포는 Claude Code Plugin Marketplace를 통한다.

---

## 프로젝트 구조 생성

아래 구조로 프로젝트를 생성하라.

```
ai-test-plugin/
├── package.json
├── README.md
├── plugin.json                    # Claude Code Plugin 메타데이터
├── mcp/
│   ├── testsprite-server.js       # TestSprite MCP 서버
│   ├── playwright-server.js       # Playwright MCP 서버 (공식 래퍼)
│   └── stagehand-server.js        # Stagehand MCP 서버
├── commands/
│   ├── test-plan.md               # /test-plan slash command 정의
│   ├── test-smoke.md              # /test-smoke slash command 정의
│   ├── test-auto.md               # /test-auto slash command 정의
│   └── test-e2e.md                # /test-e2e slash command 정의
├── skills/
│   ├── project-context.md         # 프로젝트 파악 스킬
│   ├── test-design.md             # 테스트 케이스 설계 스킬
│   ├── e2e-scenarios.md           # E2E 시나리오 설계 스킬
│   ├── report-format.md           # 리포트 포맷 스킬
│   └── agent-roles.md             # Agent 역할 정의 스킬
├── templates/
│   ├── report-plan.md             # /test-plan 리포트 템플릿
│   └── report-auto.md             # /test-auto 리포트 템플릿
└── sample-project/                # 검증용 샘플 프로젝트
    ├── backend/                   # Python 3.12 + FastAPI
    └── frontend/                  # TypeScript + Shadcn/ui + TailwindCSS
```

---

## plugin.json 정의

```json
{
  "name": "ai-test-plugin",
  "version": "0.1.0",
  "description": "AI 기반 테스트 자동화 플러그인 - 설계/실행/리포트 올인원",
  "mcpServers": {
    "testsprite": {
      "command": "node",
      "args": ["./mcp/testsprite-server.js"],
      "env": { "TESTSPRITE_API_KEY": "${TESTSPRITE_API_KEY}" }
    },
    "playwright": {
      "command": "npx",
      "args": ["@playwright/mcp@latest"]
    },
    "stagehand": {
      "command": "node",
      "args": ["./mcp/stagehand-server.js"]
    }
  },
  "commands": [
    { "name": "test-plan",  "file": "commands/test-plan.md"  },
    { "name": "test-smoke", "file": "commands/test-smoke.md" },
    { "name": "test-auto",  "file": "commands/test-auto.md"  },
    { "name": "test-e2e",   "file": "commands/test-e2e.md"   }
  ],
  "skills": [
    "skills/project-context.md",
    "skills/test-design.md",
    "skills/e2e-scenarios.md",
    "skills/report-format.md",
    "skills/agent-roles.md"
  ]
}
```

---

## 파라미터 처리 공통 원칙 (모든 Command 적용)

모든 slash command는 아래 두 가지 방식의 파라미터를 받을 수 있다.
이 원칙은 각 command 파일 상단에 공통 섹션으로 포함하라.

```
## 파라미터 처리 원칙

### 방식 1: 기능명만 전달
예) /test-smoke 로그인
예) /test-plan 장바구니

→ 해당 기능에 대해 플러그인이 스스로 판단하여 테스트를 설계·실행한다.
   CLAUDE.md 및 프로젝트 컨텍스트를 기반으로 적절한 범위와 방법을 결정한다.

### 방식 2: 기능명 + 구체적 지시 전달
예) /test-smoke 로그인 --only "소셜 로그인 버튼 클릭 → 리디렉션 확인만"
예) /test-plan 결제 "카드 실패 케이스와 환불 플로우 위주로 설계해줘"
예) /test-auto 회원가입 "이메일 중복 검증과 비밀번호 정책 엣지케이스에 집중"

→ 사용자의 지시가 플러그인의 기본 판단보다 항상 우선한다.
   지시에 없는 항목은 기본 로직을 따르되, 지시와 충돌하면 지시를 따른다.
   지시가 모호하거나 실행 불가능한 경우에만 사용자에게 확인을 요청한다.
```

---

## MCP 역할 명세

각 MCP 서버는 아래 역할만 담당한다. 역할을 벗어나는 로직은 넣지 않는다.

### testsprite-server.js

역할: "무슨 테스트를 해야 할지" 아이디어와 테스트 케이스 생성

노출할 tool:
- `generate_test_cases(feature: string, context: string, instruction?: string)` → 테스트 케이스 목록 반환. instruction이 있으면 해당 지시를 반영하여 생성.
- `suggest_edge_cases(feature: string, test_cases: string[])` → 엣지 케이스 추가 제안
- `generate_e2e_scenarios(user_flow: string, instruction?: string)` → E2E 시나리오 체크리스트 반환

TestSprite API가 없는 경우를 대비해 fallback으로 Claude 자체 생성 로직도 포함하라.

### playwright-server.js

역할: "테스트 실행 주체, 테스트 결과를 확실히 판정하고 리포트/CI에 올리기"

공식 `@playwright/mcp`를 래핑하되 아래 tool을 추가로 노출:
- `run_test_file(path: string)` → 테스트 파일 실행 후 결과 JSON 반환
- `run_smoke_check(url: string, selectors: string[])` → 빠른 요소 존재/동작 확인
- `generate_html_report(results: object)` → playwright-report 생성 및 경로 반환
- `capture_screenshot(url: string, name: string)` → 스크린샷 캡처

### stagehand-server.js

역할: "UI가 바뀌어도 테스트가 덜 깨지게" 행동 보정

- `act(instruction: string)` → 자연어 지시로 브라우저 액션 수행
- `extract(instruction: string, schema: object)` → 페이지에서 데이터 추출
- `observe(instruction: string)` → 현재 페이지 상태 관찰 및 가능한 액션 반환

Stagehand가 실패 시 Playwright fallback 실행하도록 구현하라.

---

## Agent Team 정의

`skills/agent-roles.md`에 아래 4개 Agent 역할을 정의하라.
각 Agent는 필요한 명령에서만 활성화되어 토큰을 아낀다.

### Orchestrator Agent
- 활성화: `/test-auto`, `/test-e2e`
- 역할: 전체 태스크 분배, SubAgent 병렬 실행 조율, 최종 결과 수집
- 원칙: 직접 테스트하지 않는다. 분배하고 수집만 한다.
- 사용 tool: `Task()` (SubAgent 생성)

### Planner Agent
- 활성화: `/test-plan`, `/test-e2e`, `/test-auto` (초기 설계 단계)
- 역할: 프로젝트 컨텍스트 파악 → 테스트 케이스/시나리오 설계 → 우선순위 결정
- MCP 사용: `testsprite(generate_test_cases, generate_e2e_scenarios)`
- 원칙: 먼저 CLAUDE.md와 프로젝트 구조를 읽고 시작한다. 읽기 전에 테스트를 설계하지 않는다. 사용자 지시가 있으면 지시를 설계에 최우선 반영한다.

### Executor Agent
- 활성화: `/test-smoke`, `/test-auto`, `/test-e2e` (실행 단계)
- 역할: 테스트 코드 작성 (test-auto), 브라우저 테스트 실행, 결과 수집
- MCP 사용: `playwright(run_test_file, run_smoke_check)`, `stagehand(act, observe)`
- 원칙: `/test-smoke`에서는 테스트 코드를 작성하지 않는다. 브라우저만 직접 조작한다. 사용자 지시가 있으면 해당 범위만 실행한다.

### Refactor Agent
- 활성화: `/test-auto`, `/test-e2e` (리포트 단계)
- 역할: 실행 결과 수집 → 리포트 생성 → 에러 원인 분석 → 해결방안 제안
- 원칙: 리포트는 장황하지 않게. 실패 항목에만 집중하여 핵심만 작성한다.

**Agent 활성화 매핑표:**

| 명령 | Orchestrator | Planner | Executor | Refactor |
|------|:---:|:---:|:---:|:---:|
| `/test-plan`  | ❌ | ✅ | ❌ | ❌ |
| `/test-smoke` | ❌ | ❌ | ✅ | ❌ |
| `/test-auto`  | ✅ | ✅ | ✅×2 | ✅ |
| `/test-e2e`   | ✅ | ✅ | ✅×N | ✅ |

---

## Slash Command 상세 명세

### commands/test-plan.md

```
---
description: Planner Agent가 테스트 케이스와 시나리오를 설계하고 체크리스트 md 리포트를 제공
usage: /test-plan [기능명] ["선택적 지시사항"]
examples:
  - /test-plan 로그인
  - /test-plan 결제 "카드 실패 케이스와 환불 플로우 위주로 설계해줘"
---

# /test-plan 실행 흐름

## 파라미터 처리 원칙
(공통 파라미터 처리 원칙 섹션 내용을 그대로 포함하라)

## Step 1: 프로젝트 컨텍스트 파악 (skills/project-context.md 참조)
- CLAUDE.md가 있으면 읽는다
- 없으면 package.json, README.md, src/ 구조를 파악한다
- 기술스택, 주요 엔드포인트, 핵심 유저 플로우를 파악한다

## Step 2: Planner Agent 활성화
- 사용자 지시가 있으면 지시를 최우선으로 반영하여 테스트 케이스 설계 방향을 결정한다
- testsprite.generate_test_cases(feature, context, instruction)로 테스트 케이스 생성
- testsprite.suggest_edge_cases()로 엣지 케이스 보완
- skills/test-design.md의 기법(동등분할, 경계값, 상태전이)을 적용하여 정제

## Step 3: 리포트 생성 (templates/report-plan.md 포맷 사용)
- 파일명: test-plan-{기능명}-{YYYYMMDD}.md
- 위치: {프로젝트루트}/test-reports/

## 주의사항
- 실제 테스트는 실행하지 않는다
- 토큰 절약을 위해 CLAUDE.md가 있으면 프로젝트 파악에 다른 파일을 추가로 읽지 않는다
```

### commands/test-smoke.md

```
---
description: PR 머지 전 빠른 핵심 플로우 브라우저 테스트. 테스트 코드 작성 없음.
usage: /test-smoke [URL 또는 기능명] ["선택적 지시사항"]
examples:
  - /test-smoke 로그인
  - /test-smoke https://localhost:3000
  - /test-smoke 로그인 "소셜 로그인 버튼 클릭 후 리디렉션만 확인"
---

# /test-smoke 실행 흐름

## 파라미터 처리 원칙
(공통 파라미터 처리 원칙 섹션 내용을 그대로 포함하라)

## Step 0: 테스트 가능 여부 사전 판단
실행 전에 아래 조건을 확인하여 적합하지 않으면 사용자에게 안내한다.

브라우저 Smoke Test에 적합하지 않은 경우:
- 브라우저 UI가 없는 순수 API/서버 로직 테스트
- 복잡한 권한 시나리오, 다단계 상태 전이, 배치 프로세스
- 정밀한 데이터 검증이나 DB 상태 확인이 필요한 경우
- 외부 연동(결제 PG, 소셜 OAuth 실서버 등) 직접 테스트

위 경우에 해당하면 아래 메시지를 출력하고 중단한다:

---
⚠️ 이 테스트는 브라우저 Smoke Test로 수행하기 어렵습니다.

이유: {판단 근거 1-2줄}

💡 /test-plan {기능명} 을 먼저 실행하여 테스트 전략을 수립하는 것을 권장합니다.
   그 후 /test-auto 로 코드 기반 테스트를 수행하세요.

계속 진행하시겠습니까? (y/n)
---

사용자가 y를 선택하면 제한 사항을 감안하고 최선의 범위에서 계속 실행한다.

## Step 1: 컨텍스트 최소 파악
- CLAUDE.md의 핵심 URL, 로그인 정보만 읽는다
- 없으면 사용자에게 테스트할 URL만 물어본다
- 프로젝트 전체 구조 파악은 하지 않는다 (토큰 절약)

## Step 2: Executor Agent 단독 실행
- 테스트 코드 작성 없이 브라우저 직접 조작
- 사용자 지시가 있으면 해당 범위만 실행한다
- stagehand.act()로 핵심 플로우 실행 (로그인, 메인 기능 1-2개)
- stagehand가 실패하면 playwright.run_smoke_check()로 fallback
- 전체 실행 시간 3분 이내 목표

## Step 3: 결과 즉시 출력 (파일 생성 없음)
skills/report-format.md의 smoke 포맷을 따른다.

출력 예시:
---
🧪 Smoke Test 결과 — {기능명} ({소요시간})

✅ 통과 {N}건 | ❌ 실패 {N}건 | ⏭️ 스킵 {N}건

체크리스트:
✅ 로그인 페이지 접근 및 로그인 성공
✅ 메인 대시보드 렌더링
❌ 장바구니 상품 추가

❌ 실패 요약:
[장바구니 상품 추가]
원인: 버튼 클릭 후 5초간 응답 없음 (timeout). /api/cart POST 요청이 pending 상태로 확인됨.
→ 해결방안: 서버 응답 지연 여부 확인. /api/cart 엔드포인트 로그 점검 및 timeout 설정 확인 권장.
---

## 주의사항
- Executor Agent만 사용한다. Orchestrator/Planner/Refactor 활성화하지 않는다.
- 에러는 하나당 원인 3줄 이내 + 해결방안 3줄 이내로 출력한다.
- 리포트 파일을 생성하지 않는다.
```

### commands/test-auto.md

```
---
description: 기능 개발 완료 후 주요 플로우+엣지케이스 테스트코드 작성 및 E2E 실행. md 리포트 제공.
usage: /test-auto [기능명 또는 모듈명] ["선택적 지시사항"]
examples:
  - /test-auto 장바구니
  - /test-auto 회원가입 "이메일 중복 검증과 비밀번호 정책 엣지케이스에 집중"
---

# /test-auto 실행 흐름

## 파라미터 처리 원칙
(공통 파라미터 처리 원칙 섹션 내용을 그대로 포함하라)

## Step 1: Orchestrator Agent 활성화
전체 흐름을 조율하며 아래 3개 SubAgent를 병렬로 실행한다.

## Step 2: Planner Agent (SubAgent A)
- 프로젝트 컨텍스트 파악 (skills/project-context.md)
- 사용자 지시가 있으면 지시를 최우선 반영하여 테스트 범위와 방향을 결정한다
- testsprite로 테스트 케이스 및 엣지 케이스 생성
- Happy Path / Edge Case / Error Case 분류하여 Executor에게 전달

## Step 3: Executor Agent (SubAgent B, C 병렬)
- SubAgent B: Happy Path + 주요 기능 테스트 코드 작성 및 실행
  - 파일 위치: {프로젝트루트}/tests/auto/
  - playwright.run_test_file()로 실행
- SubAgent C: Edge Case + Error Case 브라우저 E2E 테스트
  - stagehand.act()로 시나리오 실행
  - playwright.capture_screenshot()으로 실패 시 스크린샷 저장

## Step 4: Refactor Agent
- B, C 결과 수집
- 실패 원인 분석 (3줄 이내) 및 해결방안 (3줄 이내) 작성
- templates/report-auto.md 포맷으로 md 리포트 생성

## 리포트 규칙
- 파일명: test-auto-{기능명}-{YYYYMMDD}.md
- 위치: {프로젝트루트}/test-reports/
- 분량: 핵심만, 최대 150줄 이내
- 성공 항목은 체크리스트로 한 줄씩
- 실패 항목만 상세 기술 (원인 3줄 이내 + 해결방안 3줄 이내)

## 주의사항
- 테스트 코드는 기존 테스트 파일 컨벤션을 따른다 (jest/vitest/playwright test 자동 감지)
- 실행 전 기존 tests/ 디렉터리 구조를 먼저 확인한다
```

### commands/test-e2e.md

```
---
description: 사람 참여형 E2E 테스트. Planner가 플랜 제시 → 사람 검토/수정 → 승인 시 자동 실행.
usage: /test-e2e [유저 플로우 또는 시나리오명] ["선택적 지시사항"]
examples:
  - /test-e2e 구매 완료 플로우
  - /test-e2e 회원가입-로그인-구매 "비로그인 상태에서 장바구니 담기 후 로그인 유도 플로우 포함"
---

# /test-e2e 실행 흐름

## 파라미터 처리 원칙
(공통 파라미터 처리 원칙 섹션 내용을 그대로 포함하라)

## Phase 1: Planner Agent — 시나리오 초안 생성
- 프로젝트 컨텍스트 파악 (skills/project-context.md)
- 사용자 지시가 있으면 지시를 최우선 반영하여 시나리오 방향을 결정한다
- testsprite.generate_e2e_scenarios(user_flow, instruction)로 E2E 시나리오 생성
- skills/e2e-scenarios.md 기법 적용하여 정제
- 아래 포맷으로 사용자에게 제시:

---
📋 E2E 시나리오 초안 — {플로우명}

시나리오 1: {시나리오명}
  전제조건: {전제조건}
  단계:
    1. {단계1}
    2. {단계2}
  기대결과: {기대결과}

시나리오 2: ...

검토 후 아래 중 선택해주세요:
  [1] 승인 → 즉시 실행
  [2] 수정 필요 → 수정할 시나리오 번호와 내용 알려주세요
  [3] 시나리오 추가 → 추가할 내용 알려주세요
---

## Phase 2: 사람 검토 및 수정 (인터랙티브)
- 사용자가 수정 요청 시 Planner가 시나리오 업데이트
- 승인 전까지 실행하지 않는다
- 최종 승인된 시나리오를 test-reports/e2e-scenarios-{날짜}.md로 저장 (팀 자산화)

## Phase 3: Orchestrator → Executor Agent 실행
- 승인된 시나리오별 SubAgent 병렬 실행
- stagehand.act()로 각 단계 실행 (UI 변경에 강건하게)
- playwright로 결과 판정 및 스크린샷 저장

## Phase 4: Refactor Agent — 리포트 생성
- 파일명: test-e2e-{플로우명}-{YYYYMMDD}.md
- 위치: {프로젝트루트}/test-reports/
- 체크리스트 + 실패 상세 분석 (원인 3줄 이내 + 해결방안 3줄 이내) 포함
```

---

## Skills 파일 명세

아래 5개 Skills 파일을 생성하라.

### skills/project-context.md

이 스킬은 모든 명령 실행 전 프로젝트를 파악할 때 사용한다.
파악 순서와 규칙을 정의하라:

1. CLAUDE.md 존재 시 → CLAUDE.md만 읽고 종료 (다른 파일 읽지 않음)
2. CLAUDE.md 없음 → README.md → package.json → src/의 최상위 구조만 파악
3. 파악해야 할 핵심 정보: 기술스택, 테스트 프레임워크, 주요 URL(로컬/스테이징), 인증 방식
4. 파악 후 한 문단으로 요약하여 컨텍스트로 유지

### skills/test-design.md

아래 테스트 설계 기법을 실용적 예시와 함께 정의하라:
- **동등 분할(Equivalence Partitioning)**: 유효/무효 입력값 그룹 나누기
- **경계값 분석(Boundary Value Analysis)**: min, max, min±1, max±1 케이스
- **상태 전이(State Transition)**: 로그인 전/후, 권한별 상태 변화
- **Happy Path 우선 원칙**: 가장 일반적인 성공 시나리오를 먼저
- **우선순위 기준**: 비즈니스 임팩트 높음 > 사용 빈도 높음 > 엣지 케이스

### skills/e2e-scenarios.md

E2E 시나리오 작성 규칙을 정의하라:
- Given-When-Then 구조 사용
- 전제조건(Precondition) 명시 필수
- 각 시나리오는 독립적으로 실행 가능해야 함
- 시나리오당 단계는 최대 10단계
- 기대결과는 구체적인 UI 상태나 데이터로 명시
- 우선순위: Critical(서비스 핵심) > Major(주요 기능) > Minor(부가 기능)

### skills/report-format.md

각 명령별 리포트 포맷을 정의하라:

- **smoke 포맷**: 이모지 포함 텍스트, 파일 없음, 에러당 원인 3줄 이내 + 해결방안 3줄 이내
- **plan 포맷**: md파일, 섹션(개요/테스트케이스/우선순위체크리스트), 최대 100줄
- **auto 포맷**: md파일, 섹션(요약/체크리스트/실패분석/커버리지), 최대 150줄
- **e2e 포맷**: md파일, 섹션(시나리오목록/실행결과/스크린샷경로/실패분석), 최대 150줄

공통 규칙:
- 헤더는 최대 3단계(`###`)까지
- 성공 항목은 체크리스트 한 줄
- 실패 항목만 상세 기술
- 불필요한 설명 제거, 핵심만

### skills/agent-roles.md

위 Agent Team 정의 섹션의 내용을 그대로 Skills 파일로 작성하라.
각 명령에서 어떤 Agent를 활성화할지 매핑 테이블도 포함하라.

---

## 리포트 템플릿 파일

### templates/report-plan.md

```markdown
# 테스트 계획 보고서 — {기능명}
> 생성일: {날짜} | 대상: {기능명} | 프로젝트: {프로젝트명}

## 개요
{프로젝트 컨텍스트에서 파악한 기능 설명 1-2문장}
{사용자 지시가 있었다면: 지시 반영 방향 1문장}

## 테스트 범위
- **기술스택**: {스택}
- **테스트 유형**: 단위/통합/E2E
- **제외 범위**: {MVP에서 제외한 내용}

## 테스트 케이스 체크리스트
### Critical
- [ ] {테스트케이스1}
- [ ] {테스트케이스2}

### Major
- [ ] {테스트케이스3}

### Edge Cases
- [ ] {엣지케이스1}

## 예상 소요 시간
| 유형 | 케이스 수 | 예상 시간 |
|------|---------|---------|
| /test-smoke | {N} | {N}분 |
| /test-auto | {N} | {N}분 |
```

### templates/report-auto.md

```markdown
# 테스트 결과 보고서 — {기능명}
> 실행일: {날짜} | 소요시간: {시간} | 프로젝트: {프로젝트명}

## 요약
✅ 통과 **{N}건** | ❌ 실패 **{N}건** | 📊 커버리지 **{N}%**

## 테스트 결과
### 통과
- [x] {테스트명} ({소요시간})

### 실패
- [ ] {테스트명}

## 실패 분석
### {실패한 테스트명}
- **원인**: {원인 — 3줄 이내}
- **재현 경로**: {경로}
- **해결 방안**: {해결방안 — 3줄 이내}
- **스크린샷**: {경로 또는 없음}

## 커버리지 요약
{커버리지 주요 수치와 미커버 영역}
```

---

## 개발 우선순위

### Day 1 — MVP 릴리즈 목표

**목표:** `/test-smoke` 단독 동작 + 전체 Plugin 구조 완성 → Marketplace 제출 가능 상태

1. 프로젝트 구조 및 `package.json` 생성
2. `playwright-server.js` 구현 (공식 MCP 래핑 + `run_smoke_check`, `capture_screenshot`)
3. `stagehand-server.js` 구현 (`act`, `observe` 2개 tool만, Playwright fallback 포함)
4. `testsprite-server.js` 구현 (Claude fallback 포함, 기본 tool 3개)
5. skills 파일 5개 생성 (`project-context`, `test-design`, `e2e-scenarios`, `report-format`, `agent-roles`)
6. `/test-smoke` command 구현 (Executor Agent 포함, 브라우저 직접 조작, 파라미터 처리 원칙 포함)
7. `plugin.json` 완성
8. `README.md` — 팀 설치 가이드 (Marketplace 설치 방법, 기본 사용법)
9. **sample-project 생성** (아래 샘플 프로젝트 명세 참조) — smoke test 동작 검증에 사용
10. sample-project로 `/test-smoke` 동작 검증 후 Marketplace 제출

**Day 1 완료 기준:** `/test-smoke` 가 sample-project에서 정상 동작하고 결과를 텍스트로 출력한다.

---

### Day 2 — /test-plan 릴리즈

**목표:** Planner Agent + `/test-plan` 추가 → v0.2.0 Marketplace 업데이트

1. Planner Agent 구현 (파라미터 처리 원칙 적용, testsprite 연동)
2. `/test-plan` command 구현
3. `templates/report-plan.md` 템플릿 구현
4. sample-project의 `로그인` 기능으로 `/test-plan` 동작 검증
5. v0.2.0으로 버전 업 후 Marketplace 업데이트

**Day 2 완료 기준:** `/test-plan 로그인` 실행 시 `test-reports/` 에 md 리포트 파일이 생성된다.

---

### Day 3 — /test-auto + /test-e2e 릴리즈

**목표:** Orchestrator + Refactor Agent + 나머지 command 전부 → v0.3.0 Marketplace 업데이트

1. Orchestrator Agent + SubAgent 병렬 실행 구현
2. Refactor Agent + 리포트 생성 구현
3. `/test-auto` command 구현 (`templates/report-auto.md` 연동)
4. `/test-e2e` command 구현 (인터랙티브 흐름)
5. sample-project의 `장바구니` 기능으로 `/test-auto` 동작 검증
6. sample-project의 `로그인 → 상품조회 → 장바구니` 플로우로 `/test-e2e` 동작 검증
7. v0.3.0으로 버전 업 후 Marketplace 업데이트

**Day 3 완료 기준:** 4개 command 모두 sample-project에서 정상 동작한다.

---

## package.json 요구사항

```json
{
  "name": "@your-org/ai-test-plugin",
  "version": "0.1.0",
  "type": "module",
  "dependencies": {
    "@anthropic-ai/sdk": "latest",
    "@browserbasehq/stagehand": "latest",
    "@playwright/mcp": "latest",
    "@modelcontextprotocol/sdk": "latest",
    "playwright": "latest"
  }
}
```

---

## 팀원 설치 방법 (README.md에 포함)

배포 방식: **Claude Code Plugin Marketplace**

팀원은 Claude Code에서 아래 한 줄만 실행하면 된다:

```bash
claude plugin install ai-test-plugin
```

API Key 설정 (최초 1회):

```bash
echo "TESTSPRITE_API_KEY=your_key" >> ~/.claude.env
```

설치 후 바로 사용:

```bash
/test-smoke 로그인
/test-smoke https://localhost:3000 "소셜 로그인 버튼만 확인"
/test-plan 장바구니
/test-plan 결제 "카드 실패 케이스 위주로"
/test-auto 회원가입
/test-e2e 구매 완료 플로우
```

---

## 검증용 샘플 프로젝트 명세

`sample-project/` 디렉터리 안에 아래 명세대로 최소 기능 웹 프로젝트를 생성하라.
이 프로젝트는 플러그인의 4개 command를 검증하는 용도로만 사용한다.

### 기술 스택
- **Backend**: Python 3.12 + FastAPI + uvicorn
- **Frontend**: TypeScript + Vite + React 18 + Shadcn/ui + TailwindCSS
- **데이터 저장**: 인메모리 (DB 없음, 배열/dict로 관리)

### 디렉터리 구조

```
sample-project/
├── CLAUDE.md                  # 플러그인이 읽을 프로젝트 컨텍스트
├── backend/
│   ├── main.py                # FastAPI 앱 진입점
│   ├── routers/
│   │   ├── auth.py            # 로그인/로그아웃 API
│   │   ├── items.py           # 상품 목록 API
│   │   └── cart.py            # 장바구니 CRUD API
│   ├── models.py              # Pydantic 모델
│   ├── requirements.txt
│   └── run.sh                 # uvicorn 실행 스크립트
└── frontend/
    ├── src/
    │   ├── App.tsx
    │   ├── pages/
    │   │   ├── LoginPage.tsx      # 로그인 폼
    │   │   ├── ItemsPage.tsx      # 상품 목록
    │   │   └── CartPage.tsx       # 장바구니
    │   ├── components/
    │   │   ├── Navbar.tsx
    │   │   └── ItemCard.tsx
    │   └── lib/
    │       └── api.ts             # fetch 유틸
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    └── run.sh                 # vite dev 실행 스크립트
```

### CLAUDE.md 내용 (sample-project/CLAUDE.md)

```markdown
# Sample Project — AI Test Plugin 검증용

## 기술 스택
- Backend: Python 3.12, FastAPI, uvicorn (포트 8000)
- Frontend: TypeScript, React 18, Vite, Shadcn/ui, TailwindCSS (포트 5173)

## 로컬 실행
- Backend: cd backend && sh run.sh
- Frontend: cd frontend && sh run.sh
- Frontend URL: http://localhost:5173
- Backend URL: http://localhost:8000
- API Docs: http://localhost:8000/docs

## 인증
- 방식: JWT Bearer Token (로컬 인메모리)
- 테스트 계정: id=test@test.com / pw=test1234

## 주요 기능
1. 로그인/로그아웃 (POST /auth/login, POST /auth/logout)
2. 상품 목록 조회 (GET /items)
3. 장바구니 추가/조회/삭제 (POST/GET/DELETE /cart)

## 테스트 프레임워크
- 없음 (플러그인이 자동 생성)

## 주의
- Sample Project는 개발 검증용으로, plugin 배포 시 추가되지 않도록 npmignore 처리할 것
```

### Backend API 명세 (main.py + routers)

아래 엔드포인트를 구현하라:

```
POST /auth/login    body: {email, password} → {access_token, token_type}
POST /auth/logout   header: Authorization Bearer → {message}
GET  /items         → [{id, name, price, stock}] (더미 데이터 5개)
GET  /cart          header: Authorization Bearer → [{item_id, name, price, quantity}]
POST /cart          header: Authorization Bearer, body: {item_id, quantity} → {message}
DELETE /cart/{item_id} header: Authorization Bearer → {message}
```

인메모리 유저: `test@test.com / test1234` 1개만 하드코딩.
CORS는 `http://localhost:5173` 허용.

### Frontend 구현 요구사항

Shadcn/ui 컴포넌트를 사용하여 아래 3개 페이지를 구현하라:

**LoginPage**: 이메일/비밀번호 Input + 로그인 버튼. 성공 시 `/items`로 이동.

**ItemsPage**: 상품 카드 5개 (이름, 가격, "장바구니 담기" 버튼). Navbar에 장바구니 링크.

**CartPage**: 담긴 상품 목록, 수량, 총합. 각 항목 삭제 버튼.

디자인은 최소한으로. TailwindCSS로 기본 레이아웃만 잡으면 된다.

---

## 제약사항 및 원칙

1. **토큰 효율 최우선**: 각 명령은 필요한 Skills와 Agent만 활성화한다
2. **CLAUDE.md 우선**: 프로젝트 파악 시 CLAUDE.md가 있으면 다른 파일을 읽지 않는다
3. **파라미터 지시 우선**: 사용자의 구체적 지시는 플러그인 기본 판단보다 항상 우선한다
4. **리포트 간결성**: 성공은 체크리스트 한 줄, 실패만 상세 기술 (원인/해결방안 각 3줄 이내)
5. **실패 안전성**: MCP 서버 하나가 실패해도 다른 수단으로 fallback하여 실행한다
6. **점진적 확장**: MVP에 없는 기능(`/test-full` 등)은 주석으로만 예약해둔다
7. **전수테스트 미포함**: `/test-full` command는 이번 MVP에서 제외한다
8. **CI/CD 미포함**: CI/CD 연동은 이번 작업 범위에서 제외한다

위 명세대로 전체 플러그인과 sample-project를 개발하라.
Day 1 완료 시점에 중간 보고하고, `/test-smoke` 가 sample-project에서 동작하는 것을 보여달라.

---

