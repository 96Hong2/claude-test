# project-context 스킬

모든 명령 실행 전 프로젝트를 파악할 때 사용하는 스킬.
**토큰 효율 최우선** — 필요한 최소 정보만 수집한다.

---

## 파악 순서 (중요: 순서대로 진행하고 정보가 충족되면 중단)

### 1순위: CLAUDE.md 확인
- 프로젝트 루트에 `CLAUDE.md` 가 있으면 **해당 파일만 읽고 종료**
- 다른 파일을 추가로 읽지 않는다 (토큰 낭비 방지)
- CLAUDE.md에 포함되어 있어야 할 정보:
  - 기술스택 (언어, 프레임워크, 버전)
  - 로컬 실행 방법 및 URL
  - 인증 방식 및 테스트 계정
  - 주요 기능 목록

### 2순위: CLAUDE.md 없을 때 순서
1. `README.md` — 프로젝트 개요, 실행 방법
2. `package.json` 또는 `pyproject.toml` — 기술스택, 스크립트
3. `src/` 또는 `app/` 최상위 디렉터리 구조만 파악 (재귀 탐색 금지)
4. 테스트 프레임워크 감지: `jest.config.*`, `vitest.config.*`, `playwright.config.*`

---

## 파악해야 할 핵심 정보

| 항목 | 예시 |
|------|------|
| 기술스택 | React 18 + TypeScript, FastAPI + Python 3.12 |
| 테스트 프레임워크 | Playwright, Jest, Vitest, pytest |
| 프론트엔드 URL | http://localhost:5173 |
| 백엔드 URL | http://localhost:8000 |
| 인증 방식 | JWT Bearer, Session Cookie, OAuth |
| 테스트 계정 | test@test.com / test1234 |

---

## 파악 결과 요약 형식

파악 완료 후 아래 형식으로 한 문단 요약을 생성하여 이후 단계에서 컨텍스트로 활용:

```
[프로젝트 컨텍스트]
스택: {기술스택}
URL: Frontend={URL}, Backend={URL}
인증: {인증방식}, 테스트계정={계정}
테스트프레임워크: {프레임워크 또는 "없음 (플러그인이 생성)"}
주요기능: {기능 목록}
```

---

## 주의사항

- CLAUDE.md 존재 시 절대로 다른 파일을 읽지 않는다
- 불필요한 파일 탐색은 토큰 낭비다
- /test-smoke 명령에서는 URL과 로그인 정보만 파악하면 충분하다
- 파악 실패 시 사용자에게 최소 정보(URL)만 물어본다
