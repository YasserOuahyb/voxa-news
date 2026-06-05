from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.auth import router as auth_router
from routes.news import router as news_router
from routes.chat import router as chat_router
from routes.user import router as user_router

app = FastAPI(
    title="Voxa News API",
    description="API backend pour le chatbot d'actualités Voxa News",
    version="1.0.0",
)

# ─── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── ROUTES ───────────────────────────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(news_router)
app.include_router(chat_router)
app.include_router(user_router)


@app.get("/", tags=["Root"])
async def root():
    return {"message": "Bienvenue sur Voxa News API 🚀", "version": "1.0.0"}


@app.get("/health", tags=["Root"])
async def health_check():
    return {"status": "ok"}
