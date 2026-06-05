from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import Optional

from services.news_service import fetch_news
from services.auth_service import get_current_user

router = APIRouter(prefix="/news", tags=["Actualités"])

VALID_CATEGORIES = ["technologie", "sport", "business", "sante", "monde"]


@router.get("/")
async def get_news(
    category: str = Query(default="monde", description="Catégorie d'actualité"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=30),
    current_user: dict = Depends(get_current_user),
):
    """Récupérer les actualités par catégorie."""
    if category not in VALID_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Catégorie invalide. Choisir parmi : {VALID_CATEGORIES}",
        )
    articles = await fetch_news(category=category, page=page, page_size=page_size)
    return {"category": category, "total": len(articles), "articles": articles}


@router.get("/search")
async def search_news(
    q: str = Query(..., min_length=2, description="Terme de recherche"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=30),
    current_user: dict = Depends(get_current_user),
):
    """Rechercher des articles par mot-clé."""
    articles = await fetch_news(query=q, page=page, page_size=page_size)
    return {"query": q, "total": len(articles), "articles": articles}


@router.get("/personalized")
async def get_personalized_news(
    current_user: dict = Depends(get_current_user),
):
    """Récupérer les actualités selon les préférences de l'utilisateur."""
    preferences = current_user.get("preferences", [])

    if not preferences:
        preferences = ["monde"]

    all_articles = []
    for category in preferences[:3]:  # Max 3 catégories
        articles = await fetch_news(category=category, page_size=5)
        all_articles.extend(articles)

    return {"preferences": preferences, "total": len(all_articles), "articles": all_articles}
