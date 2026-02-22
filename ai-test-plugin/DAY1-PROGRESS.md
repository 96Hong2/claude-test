# AI Test Plugin — Day 1 진행 요약

> 작성일: 2026-02-22 | 버전: v0.1.0 | 브랜치: main

## 완료 항목

### 플러그인 구조 (전체)
명세서 `ai-test-plugin-prompt-v2.md` 기준 전체 구조 생성 완료.

```
ai-test-plugin/
├── package.json              @spectra/ai-test-plugin v0.1.0
├── plugin.json               Claude Code Plugin 메타데이터
├── README.md                 팀 설치/사용 가이드
├── .npmignore                sample-project 배포 제외
├── mcp/
│   ├── playwright-server.js  run_test_file / run_smoke_check / generate_html_report / capture_screenshot
│   ├── stagehand-server.js   act / extract / observe (Playwright fallback 포함)
│   └── testsprite-server.js  generate_test_cases / suggest_edge_cases / generate_e2e_scenarios (Claude fallback 포함)
├── commands/
│   ├── test-smoke.md         ✅ Day 1 핵심 — 구현 완료
│   ├── test-plan.md          Day 2 예정
│   ├── test-auto.md          Day 3 예정
│   └── test-e2e.md           Day 3 예정
├── skills/                   5개 파일 (project-context / test-design / e2e-scenarios / report-format / agent-roles)
├── templates/                report-plan.md / report-auto.md
└── sample-project/
    ├── CLAUDE.md             플러그인이 읽을 프로젝트 컨텍스트
    ├── backend/              Python 3.x + FastAPI (포트 8000)
    └── frontend/             TypeScript + React 18 + Vite + TailwindCSS (포트 5173)
```

---

## /test-smoke 동작 검증 결과

sample-project에서 Playwright로 직접 검증. 전원 통과.

```
🧪 Smoke Test 결과 — 로그인/상품/장바구니 (3.2s)

✅ 통과 7건 | ❌ 실패 0건

✅ 로그인 페이지 접근 (/login)
✅ 로그인 성공 (test@test.com / test1234)
✅ 상품 목록 페이지 렌더링
✅ 상품 카드 5개 렌더링
✅ 장바구니 담기 버튼 동작
✅ Navbar 장바구니 링크 접근
✅ 장바구니 페이지 렌더링
```

**Day 1 완료 기준 달성:** `/test-smoke` 가 sample-project에서 정상 동작하고 결과를 텍스트로 출력한다. ✅

---

## API Key / 환경변수 상태

| 항목 | 상태 | 비고 |
|------|------|------|
| `TESTSPRITE_API_KEY` | ✅ 등록됨 | `~/.claude.env` (UTF-16 인코딩) |
| `ANTHROPIC_API_KEY` | ✅ Claude Code 실행 시 자동 주입 | testsprite fallback에 사용 |
| `BROWSERBASE_API_KEY` | ⬜ 불필요 | Stagehand는 LOCAL 모드로 동작 |

---

## MCP Fallback 구조

```
사용자 명령
    ↓
stagehand.act()          ← Stagehand (AI 자연어 브라우저 조작)
    ↓ 실패 시
playwright.run_smoke_check()  ← Playwright (직접 셀렉터 기반)

testsprite.generate_test_cases()  ← TestSprite API
    ↓ API 없거나 실패 시
Claude SDK (claude-haiku)         ← AI 자체 생성
    ↓ API Key 없을 시
규칙 기반 템플릿 생성              ← 완전 오프라인 fallback
```

---

## sample-project 실행 방법

```bash
# 터미널 1 — Backend (포트 8000)
cd ai-test-plugin/sample-project/backend
python -m uvicorn main:app --reload --port 8000

# 터미널 2 — Frontend (포트 5173)
cd ai-test-plugin/sample-project/frontend
npm run dev
```

테스트 계정: `test@test.com` / `test1234`

---

## Day 2 계획 (/test-plan)

1. Planner Agent 구현 (프로젝트 컨텍스트 파악 → testsprite 연동)
2. `/test-plan` command 구현 (파라미터 처리 포함)
3. `templates/report-plan.md` 포맷 적용
4. sample-project `로그인` 기능으로 검증
5. `test-reports/test-plan-로그인-YYYYMMDD.md` 파일 생성 확인 후 v0.2.0 태그

---

## Day 3 계획 (/test-auto + /test-e2e)

1. Orchestrator + Refactor Agent 구현
2. SubAgent 병렬 실행 (/test-auto)
3. 인터랙티브 E2E 시나리오 승인 흐름 (/test-e2e)
4. sample-project `장바구니`, `로그인→상품→장바구니` 플로우로 검증
5. v0.3.0 태그
