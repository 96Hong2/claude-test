---
description: 기능 개발 완료 후 주요 플로우+엣지케이스 테스트코드 작성 및 E2E 실행. md 리포트 제공.
usage: /test-auto [기능명 또는 모듈명] ["선택적 지시사항"]
examples:
  - /test-auto 장바구니
  - /test-auto 회원가입 "이메일 중복 검증과 비밀번호 정책 엣지케이스에 집중"
---

# /test-auto 실행 흐름

## 파라미터 처리 원칙

### 방식 1: 기능명만 전달
예) /test-auto 장바구니
예) /test-auto 결제

→ 해당 기능에 대해 플러그인이 스스로 판단하여 테스트를 설계·실행한다.
   CLAUDE.md 및 프로젝트 컨텍스트를 기반으로 적절한 범위와 방법을 결정한다.

### 방식 2: 기능명 + 구체적 지시 전달
예) /test-auto 회원가입 "이메일 중복 검증과 비밀번호 정책 엣지케이스에 집중"
예) /test-auto 결제 "카드 실패 케이스와 환불 플로우만"

→ 사용자의 지시가 플러그인의 기본 판단보다 항상 우선한다.
   지시에 없는 항목은 기본 로직을 따르되, 지시와 충돌하면 지시를 따른다.
   지시가 모호하거나 실행 불가능한 경우에만 사용자에게 확인을 요청한다.

---

## Step 1: Orchestrator Agent 활성화

전체 흐름을 조율하며 아래 3개 SubAgent를 병렬로 실행한다.
Orchestrator는 직접 테스트하지 않는다. 분배하고 수집만 한다.

---

## Step 2: Planner Agent (SubAgent A)

- 프로젝트 컨텍스트 파악 (skills/project-context.md 참조)
- 사용자 지시가 있으면 지시를 최우선 반영하여 테스트 범위와 방향을 결정한다
- `testsprite.generate_test_cases(feature, context, instruction)` 로 테스트 케이스 생성
- `testsprite.suggest_edge_cases()` 로 엣지 케이스 보완
- Happy Path / Edge Case / Error Case 분류하여 Executor에게 전달

---

## Step 3: Executor Agent (SubAgent B, C 병렬)

**SubAgent B: Happy Path + 주요 기능**
- 테스트 코드 작성 위치: `{프로젝트루트}/tests/auto/`
- 기존 tests/ 디렉터리 구조 먼저 확인 (jest/vitest/playwright test 자동 감지)
- `playwright.run_test_file(path)` 로 실행

**SubAgent C: Edge Case + Error Case 브라우저 E2E**
- `stagehand.act()` 로 시나리오 실행
- 실패 시 `playwright.capture_screenshot(url, name)` 으로 스크린샷 저장
- 스크린샷 위치: `{프로젝트루트}/test-reports/screenshots/`

---

## Step 4: Refactor Agent

- B, C 결과 수집
- 실패 원인 분석 (3줄 이내) 및 해결방안 (3줄 이내) 작성
- `templates/report-auto.md` 포맷으로 md 리포트 생성

---

## 리포트 규칙

- 파일명: `test-auto-{기능명}-{YYYYMMDD}.md`
- 위치: `{프로젝트루트}/test-reports/`
- 분량: 핵심만, 최대 150줄 이내
- 성공 항목은 체크리스트로 한 줄씩
- 실패 항목만 상세 기술 (원인 3줄 이내 + 해결방안 3줄 이내)

---

## 주의사항

- 테스트 코드는 기존 테스트 파일 컨벤션을 따른다 (jest/vitest/playwright test 자동 감지)
- 실행 전 기존 tests/ 디렉터리 구조를 먼저 확인한다
- 테스트 코드 생성 전 기존 코드 파일 구조와 패턴을 파악한다
