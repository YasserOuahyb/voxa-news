from fastapi import APIRouter, Depends, HTTPException, status
from datetime import datetime
from typing import Optional
from bson import ObjectId
from pydantic import BaseModel

from database import users_collection, articles_collection
from models.schemas import PreferencesUpdate, ArticleRead, ArticleResponse, UserResponse
from services.auth_service import get_current_user

router = APIRouter(prefix="/user", tags=["Utilisateur"])

VALID_CATEGORIES = ["technologie", "sport", "business", "sante", "monde"]


# ─── PROFIL ───────────────────────────────────────────────────────────────────

@router.get("/profile", response_model=UserResponse)
async def get_profile(current_user: dict = Depends(get_current_user)):
    """Récupérer le profil de l'utilisateur connecté."""
    return current_user


class ProfileUpdate(BaseModel):
    username: Optional[str] = None
    bio: Optional[str] = None
    avatar: Optional[str] = None  # base64 data URL


@router.put("/profile")
async def update_profile(
    data: ProfileUpdate,
    current_user: dict = Depends(get_current_user),
):
    """Mettre à jour le profil (username, bio, avatar)."""
    updates = {}
    if data.username is not None:
        name = data.username.strip()
        if len(name) < 3 or len(name) > 30:
            raise HTTPException(status_code=400, detail="Nom d'utilisateur : 3 à 30 caractères.")
        existing = await users_collection.find_one({"username": name, "_id": {"$ne": current_user["_id"]}})
        if existing:
            raise HTTPException(status_code=400, detail="Ce nom d'utilisateur est déjà pris.")
        updates["username"] = name
    if data.bio is not None:
        updates["bio"] = data.bio.strip()[:200]
    if data.avatar is not None:
        # Accept base64 data URLs (jpeg/png/webp/gif) or empty string to remove
        if data.avatar == "" or data.avatar.startswith("data:image/"):
            # Limit size: ~400 KB max (base64 ~= 4/3 raw bytes)
            if len(data.avatar) > 550_000:
                raise HTTPException(status_code=400, detail="Image trop grande (max 400 KB).")
            updates["avatar"] = data.avatar
        else:
            raise HTTPException(status_code=400, detail="Format d'image invalide.")

    if updates:
        await users_collection.update_one({"_id": current_user["_id"]}, {"$set": updates})

    updated = await users_collection.find_one({"_id": current_user["_id"]})
    return {
        "message": "Profil mis à jour",
        "username": updated.get("username"),
        "bio": updated.get("bio"),
        "avatar": updated.get("avatar"),
    }


# ─── PRÉFÉRENCES ──────────────────────────────────────────────────────────────

@router.put("/preferences")
async def update_preferences(
    data: PreferencesUpdate,
    current_user: dict = Depends(get_current_user),
):
    """Mettre à jour les catégories favorites de l'utilisateur."""
    invalid = [c for c in data.preferences if c not in VALID_CATEGORIES]
    if invalid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Catégories invalides : {invalid}. Choisir parmi : {VALID_CATEGORIES}",
        )

    await users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"preferences": data.preferences}},
    )
    return {"message": "Préférences mises à jour", "preferences": data.preferences}


# ─── HISTORIQUE DES ARTICLES LUS ──────────────────────────────────────────────

@router.post("/history/articles", status_code=status.HTTP_201_CREATED)
async def add_article_to_history(
    article: ArticleRead,
    current_user: dict = Depends(get_current_user),
):
    """Sauvegarder un article lu dans l'historique."""
    # Éviter les doublons (même URL pour le même utilisateur aujourd'hui)
    existing = await articles_collection.find_one({
        "user_id": str(current_user["_id"]),
        "url": article.url,
    })
    if existing:
        return {"message": "Article déjà dans l'historique"}

    new_entry = {
        "user_id": str(current_user["_id"]),
        "title": article.title,
        "url": article.url,
        "source": article.source,
        "category": article.category,
        "image_url": article.image_url,
        "read_at": datetime.utcnow(),
    }
    await articles_collection.insert_one(new_entry)
    return {"message": "Article ajouté à l'historique"}


@router.get("/history/articles")
async def get_articles_history(
    current_user: dict = Depends(get_current_user),
    limit: int = 20,
):
    """Récupérer l'historique des articles lus."""
    cursor = articles_collection.find(
        {"user_id": str(current_user["_id"])}
    ).sort("read_at", -1).limit(limit)

    articles = []
    async for article in cursor:
        article["_id"] = str(article["_id"])
        articles.append(article)

    return {"total": len(articles), "articles": articles}


@router.delete("/history/articles")
async def clear_articles_history(current_user: dict = Depends(get_current_user)):
    """Supprimer tout l'historique des articles lus."""
    result = await articles_collection.delete_many({"user_id": str(current_user["_id"])})
    return {"message": f"{result.deleted_count} articles supprimés de l'historique"}
