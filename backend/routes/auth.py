from fastapi import APIRouter, HTTPException, status, Depends
from datetime import datetime, timedelta
from pydantic import BaseModel
import secrets
import os
import httpx

from dotenv import load_dotenv
load_dotenv()

from database import users_collection, pending_registrations
from models.schemas import UserCreate, UserLogin, UserResponse, Token
from services.auth_service import hash_password, verify_password, create_access_token
from services.email_service import send_verification_email

router = APIRouter(prefix="/auth", tags=["Authentification"])

VERIFICATION_EXPIRE_HOURS = 24
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")


# ─── GOOGLE AUTH ──────────────────────────────────────────────────────────────

class GoogleAuthRequest(BaseModel):
    access_token: str   # Google OAuth access token from frontend


@router.post("/google", response_model=Token)
async def google_auth(body: GoogleAuthRequest):
    """Connexion / inscription via Google OAuth."""
    # Verify the access token and get user info from Google
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {body.access_token}"},
            timeout=10,
        )

    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Token Google invalide.")

    info = resp.json()

    email   = info.get("email")
    name    = info.get("name") or (email.split("@")[0] if email else "user")
    picture = info.get("picture", "")

    if not email:
        raise HTTPException(status_code=401, detail="Impossible de récupérer l'email Google.")

    # Find existing user or create a new one
    user = await users_collection.find_one({"email": email})

    if user:
        updates = {"provider_google": True}
        if not user.get("avatar") and picture:
            updates["avatar"] = picture
        await users_collection.update_one({"_id": user["_id"]}, {"$set": updates})
    else:
        # Generate a unique username from Google name
        base_username = "".join(c for c in name.lower() if c.isalnum())[:20] or "user"
        username = base_username
        counter = 1
        while await users_collection.find_one({"username": username}):
            username = f"{base_username}{counter}"
            counter += 1

        new_user = {
            "username": username,
            "email": email,
            "hashed_password": None,
            "avatar": picture or None,
            "preferences": [],
            "bio": None,
            "provider": "google",
            "is_verified": True,
            "created_at": datetime.utcnow(),
        }
        result = await users_collection.insert_one(new_user)
        user = await users_collection.find_one({"_id": result.inserted_id})

    access_token = create_access_token({"sub": user["email"]})
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(user_data: UserCreate):
    # Vérifier si l'email existe déjà (compte actif OU en attente)
    if await users_collection.find_one({"email": user_data.email}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cet email est déjà utilisé",
        )

    if await users_collection.find_one({"username": user_data.username}):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce nom d'utilisateur est déjà pris",
        )

    # Générer un token de vérification sécurisé
    verification_token = secrets.token_urlsafe(32)
    token_expires = datetime.utcnow() + timedelta(hours=VERIFICATION_EXPIRE_HOURS)

    # Stocker temporairement (PAS dans users, seulement après vérification)
    pending = {
        "username": user_data.username,
        "email": user_data.email,
        "hashed_password": hash_password(user_data.password),
        "verification_token": verification_token,
        "verification_expires": token_expires,
    }

    # Remplacer une éventuelle inscription précédente non vérifiée pour cet email
    await pending_registrations.replace_one(
        {"email": user_data.email}, pending, upsert=True
    )

    await send_verification_email(user_data.email, user_data.username, verification_token)

    return {
        "message": "Vérifiez votre email pour activer votre compte.",
        "email": user_data.email,
    }


@router.get("/verify/{token}")
async def verify_email(token: str):
    """Vérifier l'email et créer le compte définitif."""
    pending = await pending_registrations.find_one({"verification_token": token})

    if not pending:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Token invalide ou déjà utilisé",
        )

    if datetime.utcnow() > pending.get("verification_expires", datetime.utcnow()):
        await pending_registrations.delete_one({"_id": pending["_id"]})
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce lien de vérification a expiré. Demandez un nouveau lien.",
        )

    # Vérifier que l'email n'a pas été pris entre temps
    if await users_collection.find_one({"email": pending["email"]}):
        await pending_registrations.delete_one({"_id": pending["_id"]})
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cet email est déjà utilisé.",
        )

    # Créer le compte définitif maintenant
    new_user = {
        "username": pending["username"],
        "email": pending["email"],
        "hashed_password": pending["hashed_password"],
        "preferences": [],
        "bio": None,
        "avatar": None,
        "is_verified": True,
        "created_at": datetime.utcnow(),
    }
    await users_collection.insert_one(new_user)

    # Supprimer l'inscription en attente
    await pending_registrations.delete_one({"_id": pending["_id"]})

    return {"message": "Email vérifié avec succès ! Vous pouvez maintenant vous connecter."}


@router.post("/resend-verification")
async def resend_verification(data: dict):
    """Renvoyer l'email de vérification."""
    email = data.get("email", "")
    if not email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email requis")

    pending = await pending_registrations.find_one({"email": email})
    if not pending:
        return {"message": "Si cet email est enregistré, un nouveau lien vous a été envoyé."}

    # Nouveau token
    verification_token = secrets.token_urlsafe(32)
    token_expires = datetime.utcnow() + timedelta(hours=VERIFICATION_EXPIRE_HOURS)

    await pending_registrations.update_one(
        {"_id": pending["_id"]},
        {"$set": {"verification_token": verification_token, "verification_expires": token_expires}},
    )

    await send_verification_email(email, pending["username"], verification_token)
    return {"message": "Si cet email est enregistré, un nouveau lien vous a été envoyé."}


@router.post("/login", response_model=Token)
async def login(credentials: UserLogin):
    user = await users_collection.find_one({"email": credentials.email})

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="USER_NOT_FOUND",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(credentials.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Vérifier si l'email est confirmé
    # (is_verified absent = ancien compte → autoriser par compatibilité)
    if "is_verified" in user and not user["is_verified"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="EMAIL_NOT_VERIFIED",
        )

    access_token = create_access_token(data={"sub": user["email"]})
    return {"access_token": access_token, "token_type": "bearer"}

