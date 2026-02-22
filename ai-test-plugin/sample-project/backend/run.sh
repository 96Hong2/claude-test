#!/bin/bash
# Backend 실행 스크립트
# 사용법: sh run.sh

cd "$(dirname "$0")"

# 가상환경이 없으면 생성
if [ ! -d "venv" ]; then
  echo "가상환경 생성 중..."
  python3 -m venv venv
fi

# 가상환경 활성화
source venv/bin/activate

# 의존성 설치
pip install -r requirements.txt -q

# 서버 실행
echo "Backend 서버 시작: http://localhost:8000"
echo "API 문서: http://localhost:8000/docs"
uvicorn main:app --reload --host 0.0.0.0 --port 8000
