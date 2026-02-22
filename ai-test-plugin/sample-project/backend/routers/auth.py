import secrets
from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from models import LoginRequest, TokenResponse, MessageResponse

router = APIRouter()
security = HTTPBearer()

# 인메모리 유저 저장소 (테스트용 하드코딩)
USERS = {
    "test@test.com": "test1234"
}

# 인메모리 토큰 저장소 {token: email}
active_tokens = {}  # type: dict


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> str:
    token = credentials.credentials
    if token not in active_tokens:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return active_tokens[token]


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """로그인 — email/password 검증 후 토큰 발급"""
    user_password = USERS.get(request.email)
    if not user_password or user_password != request.password:
        raise HTTPException(status_code=401, detail="이메일 또는 비밀번호가 올바르지 않습니다")

    token = secrets.token_urlsafe(32)
    active_tokens[token] = request.email
    return TokenResponse(access_token=token)


@router.post("/logout", response_model=MessageResponse)
async def logout(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """로그아웃 — 토큰 무효화"""
    token = credentials.credentials
    if token in active_tokens:
        del active_tokens[token]
    return MessageResponse(message="로그아웃 되었습니다")


@router.get("/me")
async def me(current_user: str = Depends(get_current_user)):
    """현재 로그인 사용자 정보"""
    return {"email": current_user}
