# AI Test Plugin for Claude Code

AI 기반 테스트 자동화 플러그인 — 설계/실행/리포트 올인원.
팀원이 단 하나의 플러그인만 설치하면 즉시 사용 가능합니다.

## 설치

```bash
claude plugin install ai-test-plugin
```

## API Key 설정 (최초 1회)

TestSprite API를 사용하는 경우:

```bash
echo "TESTSPRITE_API_KEY=your_key" >> ~/.claude.env
```

> API Key 없어도 Claude 자체 생성 로직으로 동작합니다.

## 사용법

### /test-smoke — 빠른 브라우저 Smoke Test (3분 이내)

```bash
/test-smoke 로그인
/test-smoke https://localhost:3000
/test-smoke 로그인 "소셜 로그인 버튼 클릭 후 리디렉션만 확인"
```

테스트 코드 없이 브라우저를 직접 조작하여 핵심 플로우를 검증합니다.
결과는 텍스트로 즉시 출력됩니다 (파일 생성 없음).

### /test-plan — 테스트 케이스 설계

```bash
/test-plan 로그인
/test-plan 결제 "카드 실패 케이스와 환불 플로우 위주로 설계해줘"
```

Planner Agent가 CLAUDE.md를 읽고 테스트 케이스를 설계하여 `test-reports/` 에 md 파일을 생성합니다.

### /test-auto — 자동 테스트 코드 작성 + 실행

```bash
/test-auto 장바구니
/test-auto 회원가입 "이메일 중복 검증과 비밀번호 정책 엣지케이스에 집중"
```

Orchestrator → Planner → Executor × 2 → Refactor Agent 순으로 실행.
테스트 코드를 `tests/auto/` 에 생성하고 실행하여 결과 리포트를 `test-reports/` 에 저장합니다.

### /test-e2e — 사람 참여형 E2E 테스트

```bash
/test-e2e 구매 완료 플로우
/test-e2e 회원가입-로그인-구매 "비로그인 상태에서 장바구니 담기 후 로그인 유도 플로우 포함"
```

Planner가 E2E 시나리오 초안을 생성 → 사용자 검토/수정 → 승인 후 실행.

## 파라미터 처리 원칙

모든 명령은 두 가지 방식을 지원합니다:

```bash
# 방식 1: 기능명만 (플러그인이 스스로 판단)
/test-smoke 로그인

# 방식 2: 기능명 + 구체적 지시 (지시가 항상 우선)
/test-smoke 로그인 "소셜 로그인 버튼 클릭만"
```

## 프로젝트 설정 (CLAUDE.md 권장)

프로젝트 루트에 `CLAUDE.md` 파일이 있으면 플러그인이 자동으로 읽어 최적화된 테스트를 생성합니다.

```markdown
# 프로젝트명

## 기술 스택
- Frontend: React 18, TypeScript, Vite (포트 5173)
- Backend: FastAPI, Python 3.12 (포트 8000)

## 로컬 실행
- Frontend: http://localhost:5173
- Backend: http://localhost:8000

## 인증
- 방식: JWT Bearer Token
- 테스트 계정: id=test@test.com / pw=test1234

## 주요 기능
1. 로그인/로그아웃
2. 상품 목록 조회
3. 장바구니 CRUD
```

## 산출물 위치

| 명령 | 산출물 위치 |
|------|-----------|
| /test-smoke | 없음 (텍스트 출력만) |
| /test-plan | `{프로젝트루트}/test-reports/test-plan-{기능}-{날짜}.md` |
| /test-auto | `{프로젝트루트}/test-reports/test-auto-{기능}-{날짜}.md` |
| /test-e2e | `{프로젝트루트}/test-reports/test-e2e-{플로우}-{날짜}.md` |

## Agent 팀

| Agent | 역할 | 활성화 명령 |
|-------|------|-----------|
| Orchestrator | 분배·조율 | /test-auto, /test-e2e |
| Planner | 컨텍스트 파악·설계 | /test-plan, /test-auto, /test-e2e |
| Executor | 브라우저 실행 | /test-smoke, /test-auto, /test-e2e |
| Refactor | 결과 분석·리포트 | /test-auto, /test-e2e |

## MCP 서버

| 서버 | 역할 |
|------|------|
| testsprite | 테스트 케이스 생성 (Claude fallback 포함) |
| playwright | 브라우저 자동화 및 결과 판정 |
| stagehand | AI 자연어 브라우저 조작 (Playwright fallback 포함) |

## 버전

- v0.1.0: /test-smoke 단독 동작 + 전체 구조
- v0.2.0: /test-plan 추가 (예정)
- v0.3.0: /test-auto + /test-e2e 추가 (예정)
