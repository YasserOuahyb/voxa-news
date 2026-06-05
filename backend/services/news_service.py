import asyncio
import feedparser
import httpx
from datetime import datetime

# ─── Flux RSS gratuits par catégorie ─────────────────────────────────────────
RSS_FEEDS = {
    "monde": [
        "https://www.france24.com/fr/rss",
        "https://www.rfi.fr/fr/rss",
        "https://www.lemonde.fr/international/rss_full.xml",
        "https://feeds.bbci.co.uk/news/world/rss.xml",
    ],
    "technologie": [
        "https://www.lemonde.fr/technologies/rss_full.xml",
        "https://www.01net.com/rss/info/flux-rss/flux-toutes-les-actualites/",
        "https://feeds.feedburner.com/TechCrunch",
        "https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml",
    ],
    "sport": [
        "https://www.lemonde.fr/sport/rss_full.xml",
        "https://www.lequipe.fr/rss/actu_rss.xml",
        "https://feeds.bbci.co.uk/sport/rss.xml",
    ],
    "business": [
        "https://www.lemonde.fr/economie/rss_full.xml",
        "https://feeds.a.dj.com/rss/RSSWorldNews.xml",
        "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml",
    ],
    "sante": [
        "https://www.lemonde.fr/sante/rss_full.xml",
        "https://rss.nytimes.com/services/xml/rss/nyt/Health.xml",
        "https://www.who.int/feeds/entity/mediacentre/news/en",
    ],
}


def _parse_feed(feed_url: str, category: str, limit: int = 10) -> list:
    """Parser un flux RSS et retourner les articles formatés."""
    try:
        feed = feedparser.parse(feed_url)
        articles = []
        for entry in feed.entries[:limit]:
            # Image : chercher dans media_thumbnail ou media_content
            image_url = ""
            if hasattr(entry, "media_thumbnail") and entry.media_thumbnail:
                image_url = entry.media_thumbnail[0].get("url", "")
            elif hasattr(entry, "media_content") and entry.media_content:
                image_url = entry.media_content[0].get("url", "")
            elif hasattr(entry, "enclosures") and entry.enclosures:
                image_url = entry.enclosures[0].get("href", "")

            # Date
            published = ""
            if hasattr(entry, "published"):
                published = entry.published
            elif hasattr(entry, "updated"):
                published = entry.updated

            # Source
            source = feed.feed.get("title", "Source inconnue")

            title = entry.get("title", "").strip()
            description = entry.get("summary", "").strip()
            # Nettoyer le HTML basique dans la description
            import re
            description = re.sub(r"<[^>]+>", "", description)[:300]

            if not title:
                continue

            articles.append({
                "title": title,
                "description": description,
                "content": description,
                "url": entry.get("link", ""),
                "image_url": image_url,
                "source": source,
                "published_at": published,
                "category": category,
            })
        return articles
    except Exception:
        return []


async def fetch_news(category: str = "monde", query: str = None, page: int = 1, page_size: int = 10) -> list:
    """Récupérer les actualités via RSS (100% gratuit, aucune clé requise)."""
    if query:
        return await _search_news_rss(query, page_size)

    feeds = RSS_FEEDS.get(category.lower(), RSS_FEEDS["monde"])
    all_articles = []

    # Parser les flux en parallèle via asyncio
    loop = asyncio.get_event_loop()
    tasks = [
        loop.run_in_executor(None, _parse_feed, feed_url, category, page_size)
        for feed_url in feeds[:2]  # 2 sources max par catégorie
    ]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    for result in results:
        if isinstance(result, list):
            all_articles.extend(result)

    # Dédupliquer par URL
    seen_urls = set()
    unique_articles = []
    for article in all_articles:
        if article["url"] not in seen_urls and article["url"]:
            seen_urls.add(article["url"])
            unique_articles.append(article)

    # Pagination
    start = (page - 1) * page_size
    return unique_articles[start: start + page_size]


async def _search_news_rss(query: str, limit: int = 10) -> list:
    """Recherche via Google News RSS (aucune clé requise)."""
    import urllib.parse
    encoded_query = urllib.parse.quote(query)
    google_rss = f"https://news.google.com/rss/search?q={encoded_query}&hl=fr&gl=FR&ceid=FR:fr"

    loop = asyncio.get_event_loop()
    articles = await loop.run_in_executor(None, _parse_feed, google_rss, "recherche", limit)
    return articles
