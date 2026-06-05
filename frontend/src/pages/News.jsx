import { useState, useEffect } from 'react'
import Sidebar from '../components/Sidebar'
import ArticleCard from '../components/ArticleCard'
import { newsAPI } from '../api'
import './News.css'

const CATEGORIES = [
  { id: 'monde', label: '🌍 Monde' },
  { id: 'technologie', label: '💻 Technologie' },
  { id: 'sport', label: '⚽ Sport' },
  { id: 'business', label: '💼 Business' },
  { id: 'sante', label: '🏥 Santé' },
]

export default function News() {
  const [activeCategory, setActiveCategory] = useState('monde')
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMode, setSearchMode] = useState(false)

  useEffect(() => {
    fetchNews()
  }, [activeCategory])

  const fetchNews = async () => {
    setLoading(true)
    setSearchMode(false)
    try {
      const res = await newsAPI.getNews(activeCategory)
      setArticles(res.data.articles)
    } catch {
      setArticles([])
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    setLoading(true)
    setSearchMode(true)
    try {
      const res = await newsAPI.searchNews(searchQuery)
      setArticles(res.data.articles)
    } catch {
      setArticles([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="chat-layout">
      <Sidebar />
      <main className="news-main animate-fadeIn">
        {/* Header */}
        <div className="news-header">
          <h1>
            {searchMode ? `Résultats : "${searchQuery}"` : `Actualités ${CATEGORIES.find((c) => c.id === activeCategory)?.label}`}
          </h1>
          <form className="news-search" onSubmit={handleSearch}>
            <input
              type="text"
              placeholder="Rechercher des actualités..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit">🔍</button>
          </form>
        </div>

        {/* Categories */}
        <div className="news-categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              className={`category-btn ${activeCategory === cat.id && !searchMode ? 'active' : ''}`}
              onClick={() => { setActiveCategory(cat.id); setSearchQuery('') }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Articles grid */}
        {loading ? (
          <div className="news-loading">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="article-skeleton" />
            ))}
          </div>
        ) : articles.length === 0 ? (
          <div className="news-empty">
            <p>Aucun article trouvé. Vérifiez votre clé NewsAPI dans le fichier .env</p>
          </div>
        ) : (
          <div className="news-grid">
            {articles.map((article, i) => (
              <ArticleCard key={i} article={article} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
