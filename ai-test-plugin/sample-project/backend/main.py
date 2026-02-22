from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import auth, items, cart

app = FastAPI(
    title="AI Test Plugin Sample API",
    description="AI Test Plugin 검증용 샘플 프로젝트 API",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(items.router, prefix="/items", tags=["items"])
app.include_router(cart.router, prefix="/cart", tags=["cart"])


@app.get("/")
async def root():
    return {"message": "AI Test Plugin Sample API", "docs": "/docs"}


@app.get("/health")
async def health():
    return {"status": "ok"}
