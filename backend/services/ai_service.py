import os
import httpx
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_API_URL = os.getenv("GROQ_API_URL", "https://api.groq.com/openai/v1/chat/completions")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama3-8b-8192")

SYSTEM_PROMPT = """Tu es Voxa, un assistant IA spécialisé dans l'actualité.
Tu aides les utilisateurs à comprendre les dernières nouvelles, tu résumes des articles,
et tu réponds à leurs questions sur l'actualité mondiale.
Tu communiques principalement en français, de manière claire, concise et professionnelle.
Si l'utilisateur pose une question hors actualité, tu peux répondre mais tu rappelles ton domaine d'expertise."""

DEMO_RESPONSES = [
    "Je suis Voxa, votre assistant actualités ! Pour activer l'IA complète, ajoutez votre clé **GROQ_API_KEY** dans le fichier `.env` (gratuit sur [console.groq.com](https://console.groq.com)).",
    "En mode démonstration. Inscrivez-vous sur **console.groq.com** (gratuit) pour obtenir une clé API et activer les réponses intelligentes.",
    "Voxa News fonctionne ! Les actualités sont chargées via RSS. Pour le chat IA, configurez `GROQ_API_KEY` dans `backend/.env`.",
]

_demo_counter = 0


async def chat_with_ai(messages: list, user_message: str) -> str:
    """Envoyer un message au LLM Groq et récupérer la réponse."""
    global _demo_counter

    if not GROQ_API_KEY:
        resp = DEMO_RESPONSES[_demo_counter % len(DEMO_RESPONSES)]
        _demo_counter += 1
        return f"🤖 **Mode démo** (aucune clé Groq configurée)\n\n{resp}"

    conversation = [{"role": "system", "content": SYSTEM_PROMPT}]
    for msg in messages[-10:]:
        conversation.append({"role": msg["role"], "content": msg["content"]})
    conversation.append({"role": "user", "content": user_message})

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": GROQ_MODEL,
        "messages": conversation,
        "max_tokens": 1024,
        "temperature": 0.7,
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(GROQ_API_URL, json=payload, headers=headers, timeout=30.0)

    if response.status_code != 200:
        return f"❌ Erreur API Groq ({response.status_code}). Vérifiez votre clé dans `.env`."

    data = response.json()
    return data["choices"][0]["message"]["content"]


async def summarize_article(title: str, content: str) -> str:
    """Générer un résumé court d'un article avec l'IA."""
    if not GROQ_API_KEY:
        return (
            f"📰 **{title}**\n\n"
            "Résumé IA indisponible en mode démo. "
            "Ajoutez `GROQ_API_KEY` dans `backend/.env` pour activer les résumés intelligents."
        )

    prompt = f"""Résume cet article en 3-4 phrases courtes et claires en français.
Titre : {title}
Contenu : {content[:2000]}
Résumé :"""

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": "Tu es un assistant spécialisé dans le résumé d'articles de presse."},
            {"role": "user", "content": prompt},
        ],
        "max_tokens": 300,
        "temperature": 0.5,
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(GROQ_API_URL, json=payload, headers=headers, timeout=30.0)

    if response.status_code != 200:
        return "Impossible de générer un résumé pour le moment."

    data = response.json()
    return data["choices"][0]["message"]["content"]

SYSTEM_PROMPT = """Tu es Voxa, un assistant IA spécialisé dans l'actualité.
Tu aides les utilisateurs à comprendre les dernières nouvelles, tu résumes des articles,
et tu réponds à leurs questions sur l'actualité mondiale.
Tu communiques principalement en français, de manière claire, concise et professionnelle.
Si l'utilisateur pose une question hors actualité, tu peux répondre mais tu rappelles ton domaine d'expertise."""


async def chat_with_ai(messages: list, user_message: str) -> str:
    """Envoyer un message au LLM Groq et récupérer la réponse."""
    if not GROQ_API_KEY:
        return "⚠️ Clé API Groq non configurée. Ajoutez GROQ_API_KEY dans le fichier .env"

    # Construire l'historique de conversation
    conversation = [{"role": "system", "content": SYSTEM_PROMPT}]
    for msg in messages[-10:]:  # Garder les 10 derniers messages (contexte)
        conversation.append({"role": msg["role"], "content": msg["content"]})
    conversation.append({"role": "user", "content": user_message})

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

    payload = {
        "model": GROQ_MODEL,
        "messages": conversation,
        "max_tokens": 1024,
        "temperature": 0.7,
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(GROQ_API_URL, json=payload, headers=headers, timeout=30.0)

    if response.status_code != 200:
        return f"Erreur lors de la communication avec l'IA : {response.status_code}"

    data = response.json()
    return data["choices"][0]["message"]["content"]


async def summarize_article(title: str, content: str) -> str:
    """Générer un résumé court d'un article avec l'IA."""
    if not GROQ_API_KEY:
        return "⚠️ Clé API Groq non configurée."

    prompt = f"""Résume cet article en 3-4 phrases courtes et claires en français.
Titre : {title}
Contenu : {content[:2000]}
Résumé :"""

    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

    payload = {
        "model": GROQ_MODEL,
        "messages": [
            {"role": "system", "content": "Tu es un assistant spécialisé dans le résumé d'articles de presse."},
            {"role": "user", "content": prompt},
        ],
        "max_tokens": 300,
        "temperature": 0.5,
    }

    async with httpx.AsyncClient() as client:
        response = await client.post(GROQ_API_URL, json=payload, headers=headers, timeout=30.0)

    if response.status_code != 200:
        return "Impossible de générer un résumé pour le moment."

    data = response.json()
    return data["choices"][0]["message"]["content"]
