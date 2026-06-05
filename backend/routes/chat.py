from fastapi import APIRouter, Depends, HTTPException, status
from datetime import datetime
from bson import ObjectId

from database import conversations_collection, messages_collection
from models.schemas import (
    ConversationCreate,
    ConversationResponse,
    MessageCreate,
    MessageResponse,
)
from services.auth_service import get_current_user
from services.ai_service import chat_with_ai

router = APIRouter(prefix="/chat", tags=["Chat IA"])


# ─── CONVERSATIONS ─────────────────────────────────────────────────────────────

@router.post("/conversations", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    data: ConversationCreate,
    current_user: dict = Depends(get_current_user),
):
    new_conv = {
        "user_id": str(current_user["_id"]),
        "title": data.title,
        "is_pinned": False,
        "is_hidden": False,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    result = await conversations_collection.insert_one(new_conv)
    created = await conversations_collection.find_one({"_id": result.inserted_id})
    created["_id"] = str(created["_id"])
    return created


@router.get("/conversations")
async def get_conversations(current_user: dict = Depends(get_current_user)):
    cursor = conversations_collection.find(
        {"user_id": str(current_user["_id"])}
    ).sort("updated_at", -1)

    all_convs = []
    async for conv in cursor:
        conv["_id"] = str(conv["_id"])
        conv.setdefault("is_pinned", False)
        conv.setdefault("is_hidden", False)
        all_convs.append(conv)

    # Épinglées en premier, puis normales, puis masquées
    pinned = [c for c in all_convs if c["is_pinned"] and not c["is_hidden"]]
    normal = [c for c in all_convs if not c["is_pinned"] and not c["is_hidden"]]
    hidden = [c for c in all_convs if c["is_hidden"]]
    return {"conversations": pinned + normal + hidden}


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(
    conversation_id: str,
    current_user: dict = Depends(get_current_user),
):
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    await conversations_collection.delete_one({"_id": ObjectId(conversation_id)})
    await messages_collection.delete_many({"conversation_id": conversation_id})

@router.patch("/conversations/{conversation_id}/rename")
async def rename_conversation(
    conversation_id: str,
    data: dict,
    current_user: dict = Depends(get_current_user),
):
    title = data.get("title", "").strip()
    if not title:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Titre requis")
    if len(title) > 100:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Titre trop long")

    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    await conversations_collection.update_one(
        {"_id": ObjectId(conversation_id)},
        {"$set": {"title": title, "updated_at": datetime.utcnow()}},
    )
    return {"_id": conversation_id, "title": title}


@router.patch("/conversations/{conversation_id}/pin")
async def pin_conversation(
    conversation_id: str,
    current_user: dict = Depends(get_current_user),
):
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    new_pinned = not conv.get("is_pinned", False)
    await conversations_collection.update_one(
        {"_id": ObjectId(conversation_id)},
        {"$set": {"is_pinned": new_pinned}},
    )
    return {"_id": conversation_id, "is_pinned": new_pinned}


@router.patch("/conversations/{conversation_id}/hide")
async def hide_conversation(
    conversation_id: str,
    current_user: dict = Depends(get_current_user),
):
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    new_hidden = not conv.get("is_hidden", False)
    await conversations_collection.update_one(
        {"_id": ObjectId(conversation_id)},
        {"$set": {
            "is_hidden": new_hidden,
            "is_pinned": False if new_hidden else conv.get("is_pinned", False),
        }},
    )
    return {"_id": conversation_id, "is_hidden": new_hidden}

# ─── MESSAGES ─────────────────────────────────────────────────────────────────

@router.post("/conversations/{conversation_id}/messages")
async def send_message(
    conversation_id: str,
    message: MessageCreate,
    current_user: dict = Depends(get_current_user),
):
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    now = datetime.utcnow()

    # Sauvegarder le message utilisateur
    user_msg_doc = {
        "conversation_id": conversation_id,
        "role": "user",
        "content": message.content,
        "liked": False,
        "is_edited": False,
        "created_at": now,
    }
    user_result = await messages_collection.insert_one(user_msg_doc)
    user_msg_id = str(user_result.inserted_id)

    # Récupérer l'historique pour le contexte IA
    history_cursor = messages_collection.find(
        {"conversation_id": conversation_id}
    ).sort("created_at", 1).limit(20)

    history = []
    async for msg in history_cursor:
        history.append({"role": msg["role"], "content": msg["content"]})

    # Générer la réponse IA
    ai_response = await chat_with_ai(history[:-1], message.content)

    # Sauvegarder la réponse IA
    ai_msg_doc = {
        "conversation_id": conversation_id,
        "role": "assistant",
        "content": ai_response,
        "liked": False,
        "is_edited": False,
        "created_at": datetime.utcnow(),
    }
    ai_result = await messages_collection.insert_one(ai_msg_doc)
    ai_msg_id = str(ai_result.inserted_id)

    # Mettre à jour le titre de la conversation si c'est le premier message
    if len(history) <= 1:
        short_title = message.content[:60] + ("..." if len(message.content) > 60 else "")
        await conversations_collection.update_one(
            {"_id": ObjectId(conversation_id)},
            {"$set": {"title": short_title, "updated_at": datetime.utcnow()}},
        )
    else:
        await conversations_collection.update_one(
            {"_id": ObjectId(conversation_id)},
            {"$set": {"updated_at": datetime.utcnow()}},
        )

    return {
        "user_message": {
            "_id": user_msg_id,
            "role": "user",
            "content": message.content,
            "liked": False,
            "is_edited": False,
            "created_at": now.isoformat(),
        },
        "ai_message": {
            "_id": ai_msg_id,
            "role": "assistant",
            "content": ai_response,
            "liked": False,
            "is_edited": False,
            "created_at": datetime.utcnow().isoformat(),
        },
        "ai_response": ai_response,  # rétrocompatibilité
    }


@router.get("/conversations/{conversation_id}/messages")
async def get_messages(
    conversation_id: str,
    current_user: dict = Depends(get_current_user),
):
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    cursor = messages_collection.find(
        {"conversation_id": conversation_id}
    ).sort("created_at", 1)

    messages = []
    async for msg in cursor:
        msg["_id"] = str(msg["_id"])
        msg.setdefault("liked", False)
        msg.setdefault("is_edited", False)
        messages.append(msg)

    return {"conversation_id": conversation_id, "messages": messages}


# ─── ACTIONS SUR LES MESSAGES ─────────────────────────────────────────────────

async def _get_message_for_user(message_id: str, user_id: str) -> dict:
    """Vérifier qu'un message appartient bien à l'utilisateur via sa conversation."""
    try:
        msg = await messages_collection.find_one({"_id": ObjectId(message_id)})
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="ID invalide")

    if not msg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message introuvable")

    conv = await conversations_collection.find_one({
        "_id": ObjectId(msg["conversation_id"]),
        "user_id": user_id,
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")

    return msg


@router.put("/messages/{message_id}")
async def edit_message(
    message_id: str,
    data: dict,
    current_user: dict = Depends(get_current_user),
):
    """Modifier le contenu d'un message."""
    new_content = data.get("content", "").strip()
    if not new_content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Contenu requis")

    msg = await _get_message_for_user(message_id, str(current_user["_id"]))

    await messages_collection.update_one(
        {"_id": ObjectId(message_id)},
        {"$set": {"content": new_content, "is_edited": True}},
    )
    return {"_id": message_id, "content": new_content, "is_edited": True}


@router.post("/messages/{message_id}/like")
async def toggle_like(
    message_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Basculer le like d'un message."""
    msg = await _get_message_for_user(message_id, str(current_user["_id"]))
    new_liked = not msg.get("liked", False)

    await messages_collection.update_one(
        {"_id": ObjectId(message_id)},
        {"$set": {"liked": new_liked}},
    )
    return {"_id": message_id, "liked": new_liked}


@router.delete("/messages/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_message(
    message_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Supprimer un message."""
    await _get_message_for_user(message_id, str(current_user["_id"]))
    await messages_collection.delete_one({"_id": ObjectId(message_id)})


# ─── RÉSUMÉ ARTICLE ───────────────────────────────────────────────────────────

@router.post("/summarize")
async def summarize_article_endpoint(
    data: dict,
    current_user: dict = Depends(get_current_user),
):
    title = data.get("title", "")
    content = data.get("content", "") or data.get("description", "")

    if not title and not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Titre ou contenu de l'article requis",
        )

    from services.ai_service import summarize_article
    summary = await summarize_article(title, content)
    return {"title": title, "summary": summary}


@router.post("/conversations", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    data: ConversationCreate,
    current_user: dict = Depends(get_current_user),
):
    """Créer une nouvelle conversation."""
    new_conv = {
        "user_id": str(current_user["_id"]),
        "title": data.title,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    result = await conversations_collection.insert_one(new_conv)
    created = await conversations_collection.find_one({"_id": result.inserted_id})
    return created


@router.get("/conversations")
async def get_conversations(current_user: dict = Depends(get_current_user)):
    """Récupérer toutes les conversations de l'utilisateur."""
    cursor = conversations_collection.find(
        {"user_id": str(current_user["_id"])}
    ).sort("updated_at", -1)

    conversations = []
    async for conv in cursor:
        conv["_id"] = str(conv["_id"])
        conversations.append(conv)
    return {"conversations": conversations}


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(
    conversation_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Supprimer une conversation et ses messages."""
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    await conversations_collection.delete_one({"_id": ObjectId(conversation_id)})
    await messages_collection.delete_many({"conversation_id": conversation_id})


# ─── MESSAGES ─────────────────────────────────────────────────────────────────

@router.post("/conversations/{conversation_id}/messages")
async def send_message(
    conversation_id: str,
    message: MessageCreate,
    current_user: dict = Depends(get_current_user),
):
    """Envoyer un message et obtenir une réponse de l'IA."""
    # Vérifier que la conversation appartient à l'utilisateur
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    # Sauvegarder le message utilisateur
    user_msg = {
        "conversation_id": conversation_id,
        "role": "user",
        "content": message.content,
        "created_at": datetime.utcnow(),
    }
    await messages_collection.insert_one(user_msg)

    # Récupérer l'historique pour le contexte
    history_cursor = messages_collection.find(
        {"conversation_id": conversation_id}
    ).sort("created_at", 1).limit(20)

    history = []
    async for msg in history_cursor:
        history.append({"role": msg["role"], "content": msg["content"]})

    # Générer la réponse IA
    ai_response = await chat_with_ai(history[:-1], message.content)

    # Sauvegarder la réponse IA
    ai_msg = {
        "conversation_id": conversation_id,
        "role": "assistant",
        "content": ai_response,
        "created_at": datetime.utcnow(),
    }
    await messages_collection.insert_one(ai_msg)

    # Mettre à jour le titre de la conversation si c'est le premier message
    if len(history) <= 1:
        short_title = message.content[:60] + ("..." if len(message.content) > 60 else "")
        await conversations_collection.update_one(
            {"_id": ObjectId(conversation_id)},
            {"$set": {"title": short_title, "updated_at": datetime.utcnow()}},
        )
    else:
        await conversations_collection.update_one(
            {"_id": ObjectId(conversation_id)},
            {"$set": {"updated_at": datetime.utcnow()}},
        )

    return {
        "user_message": message.content,
        "ai_response": ai_response,
    }


@router.get("/conversations/{conversation_id}/messages")
async def get_messages(
    conversation_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Récupérer tous les messages d'une conversation."""
    conv = await conversations_collection.find_one({
        "_id": ObjectId(conversation_id),
        "user_id": str(current_user["_id"]),
    })
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation introuvable")

    cursor = messages_collection.find(
        {"conversation_id": conversation_id}
    ).sort("created_at", 1)

    messages = []
    async for msg in cursor:
        msg["_id"] = str(msg["_id"])
        messages.append(msg)

    return {"conversation_id": conversation_id, "messages": messages}


# ─── RÉSUMÉ ARTICLE ───────────────────────────────────────────────────────────

@router.post("/summarize")
async def summarize_article_endpoint(
    data: dict,
    current_user: dict = Depends(get_current_user),
):
    """Générer un résumé IA pour un article."""
    title = data.get("title", "")
    content = data.get("content", "") or data.get("description", "")

    if not title and not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Titre ou contenu de l'article requis",
        )

    from services.ai_service import summarize_article
    summary = await summarize_article(title, content)
    return {"title": title, "summary": summary}
