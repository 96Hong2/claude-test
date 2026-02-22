# Sample Project — AI Test Plugin 검증용

## 기술 스택
- Backend: Python 3.12, FastAPI, uvicorn (포트 8000)
- Frontend: TypeScript, React 18, Vite, Shadcn/ui, TailwindCSS (포트 5173)

## 로컬 실행
- Backend: `cd backend && sh run.sh` (또는 Windows: `cd backend && uvicorn main:app --reload --port 8000`)
- Frontend: `cd frontend && sh run.sh` (또는 Windows: `cd frontend && npm run dev`)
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

## 주요 페이지
- 로그인: http://localhost:5173/login
- 상품 목록: http://localhost:5173/items
- 장바구니: http://localhost:5173/cart

## 테스트 프레임워크
- 없음 (플러그인이 자동 생성)

## 주의
- Sample Project는 개발 검증용으로, plugin 배포 시 추가되지 않도록 .npmignore 처리됨
