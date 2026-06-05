import { useState } from 'react'
import { chatAPI, userAPI } from '../api'
import './ArticleCard.css'

export default function ArticleCard({ article }) {
  const [summary, setSummary] = useState('')
  const [loadingSummary, setLoadingSummary] = useState(false)
  const [showSummary, setShowSummary] = useState(false)

  const handleSummarize = async () => {
    if (summary) { setShowSummary(!showSummary); return }
    setLoadingSummary(true)
    try {
      const res = await chatAPI.summarizeArticle(article.title, article.description || article.content || '')
      setSummary(res.data.summary)
      setShowSummary(true)
    } catch {
      setSummary('Impossible de générer un résumé.')
      setShowSummary(true)
    } finally {
      setLoadingSummary(false)
    }
  }

  const handleReadArticle = async () => {
    // Sauvegarder dans l'historique
    try {
      await userAPI.addArticleToHistory({
        title: article.title,
        url: article.url,
        source: article.source,
        category: article.category,
        image_url: article.image_url,
      })
    } catch {}
    window.open(article.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="article-card animate-fadeIn">
      {article.image_url && (
        <div className="article-image">
          <img src={article.image_url} alt={article.title} loading="lazy" />
          <span className="article-category">{article.category}</span>
        </div>
      )}
      {!article.image_url && (
        <div className="article-no-image">
          <span className="article-category">{article.category}</span>
        </div>
      )}

      <div className="article-body">
        <div className="article-meta">
          <span className="article-source">{article.source}</span>
          {article.published_at && (
            <span className="article-date">
              {new Date(article.published_at).toLocaleDateString('fr-FR')}
            </span>
          )}
        </div>

        <h3 className="article-title">{article.title}</h3>

        {article.description && (
          <p className="article-description">{article.description}</p>
        )}

        {showSummary && summary && (
          <div className="article-summary">
            <p className="summary-label">✨ Résumé IA</p>
            <p>{summary}</p>
          </div>
        )}

        <div className="article-actions">
          <button className="btn-summarize" onClick={handleSummarize} disabled={loadingSummary}>
            {loadingSummary ? (
              <span className="spinner-sm" />
            ) : showSummary ? '🙈 Masquer' : '✨ Résumer'}
          </button>
          <button className="btn-read" onClick={handleReadArticle}>
            Lire l'article →
          </button>
        </div>
      </div>
    </div>
  )
}
