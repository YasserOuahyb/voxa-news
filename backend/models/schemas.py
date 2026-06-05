from typing import Annotated, Optional, List
from pydantic import BaseModel, Field, EmailStr, BeforeValidator
from bson import ObjectId
from datetime import datetime

# Convertir ObjectId en string pour Pydantic
PyObjectId = Annotated[str, BeforeValidator(str)]


# ─── USER ─────────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=30)
    email: EmailStr
    password: str = Field(..., min_length=6)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserInDB(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    username: str
    email: str
    hashed_password: str
    preferences: List[str] = []
    bio: Optional[str] = None
    avatar: Optional[str] = None
    is_verified: bool = False
    verification_token: Optional[str] = None
    verification_expires: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = {"populate_by_name": True}


class UserResponse(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    username: str
    email: str
    preferences: List[str] = []
    bio: Optional[str] = None
    avatar: Optional[str] = None
    created_at: datetime

    model_config = {"populate_by_name": True}


class PreferencesUpdate(BaseModel):
    preferences: List[str] = Field(
        ...,
        description="Liste des catégories favorites",
        examples=[["technologie", "sport", "business"]],
    )


# ─── TOKEN ────────────────────────────────────────────────────────────────────

class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None


# ─── CONVERSATION ─────────────────────────────────────────────────────────────

class ConversationCreate(BaseModel):
    title: str = Field(default="Nouvelle conversation", max_length=100)


class ConversationInDB(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    user_id: str
    title: str
    is_pinned: bool = False
    is_hidden: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = {"populate_by_name": True}


class ConversationResponse(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    title: str
    is_pinned: bool = False
    is_hidden: bool = False
    created_at: datetime
    updated_at: datetime

    model_config = {"populate_by_name": True}


# ─── MESSAGE ──────────────────────────────────────────────────────────────────

class MessageCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)


class MessageInDB(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    conversation_id: str
    role: str  # "user" ou "assistant"
    content: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = {"populate_by_name": True}


class MessageResponse(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    role: str
    content: str
    created_at: datetime

    model_config = {"populate_by_name": True}


# ─── ARTICLE ──────────────────────────────────────────────────────────────────

class ArticleRead(BaseModel):
    title: str
    url: str
    source: str
    category: str
    image_url: Optional[str] = None


class ArticleInDB(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    user_id: str
    title: str
    url: str
    source: str
    category: str
    image_url: Optional[str] = None
    read_at: datetime = Field(default_factory=datetime.utcnow)

    model_config = {"populate_by_name": True}


class ArticleResponse(BaseModel):
    id: Optional[PyObjectId] = Field(alias="_id", default=None)
    title: str
    url: str
    source: str
    category: str
    image_url: Optional[str] = None
    read_at: datetime

    model_config = {"populate_by_name": True}
