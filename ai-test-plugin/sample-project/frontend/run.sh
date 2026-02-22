#!/bin/bash
# Frontend 실행 스크립트
# 사용법: sh run.sh

cd "$(dirname "$0")"

# 의존성 설치
if [ ! -d "node_modules" ]; then
  echo "의존성 설치 중..."
  npm install
fi

echo "Frontend 서버 시작: http://localhost:5173"
npm run dev
