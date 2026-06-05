import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import './MessageBubble.css'

export default function MessageBubble({ message, onLike, onEdit, onDelete, userAvatar, userInitial }) {
  const isUser = message.role === 'user'
  const time = message.created_at
    ? new Date(message.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : null
  const [copied, setCopied] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(message.content)
  const textareaRef = useRef(null)

  // Auto-resize textarea
  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus()
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'
    }
  }, [editing])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  const handleEditSave = () => {
    if (editValue.trim() && editValue !== message.content) {
      onEdit?.(message._id, editValue.trim())
    }
    setEditing(false)
  }

  const handleEditKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleEditSave()
    }
    if (e.key === 'Escape') {
      setEditValue(message.content)
      setEditing(false)
    }
  }

  return (
    <div className={`msg ${isUser ? 'msg--user' : 'msg--assistant'}`}>
      {/* Avatar */}
      {!isUser && (
        <div className="msg__avatar msg__avatar--ai">
          <svg width="16" height="16" viewBox="0 0 48 48" fill="none">
            <defs>
              <linearGradient id="av" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                <stop stopColor="#8b5cf6" /><stop offset="1" stopColor="#3b82f6" />
              </linearGradient>
            </defs>
            <path d="M12 14L24 33L36 14" stroke="url(#av)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}

      {/* Content */}
      <div className="msg__body">
        {editing ? (
          <div className="msg__edit-area">
            <textarea
              ref={textareaRef}
              value={editValue}
              onChange={(e) => {
                setEditValue(e.target.value)
                e.target.style.height = 'auto'
                e.target.style.height = e.target.scrollHeight + 'px'
              }}
              onKeyDown={handleEditKeyDown}
              className="msg__edit-textarea"
              rows={1}
            />
            <div className="msg__edit-actions">
              <button className="msg__edit-save" onClick={handleEditSave}>Enregistrer</button>
              <button className="msg__edit-cancel" onClick={() => { setEditValue(message.content); setEditing(false) }}>Annuler</button>
            </div>
          </div>
        ) : (
          <div className="msg__content">
            {isUser ? (
              <>
                {message.content}
                {message.is_edited && <span className="msg__edited-badge">modifié</span>}
              </>
            ) : (
              <>
                <div className="msg__md">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {message.content}
                  </ReactMarkdown>
                </div>
                {message.is_edited && <span className="msg__edited-badge">modifié</span>}
              </>
            )}
          </div>
        )}

        <div className="msg__footer">
          {time && <span className="msg__time">{time}</span>}
          {/* Actions bar */}
          {!editing && (
            <div className="msg__actions">

              {/* Copy */}
              <button className={`msg__action-btn ${copied ? 'active' : ''}`} onClick={handleCopy} title="Copier">
                {copied ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                )}
              </button>

              {/* Like */}
              {onLike && (
                <button
                  className={`msg__action-btn msg__like-btn ${message.liked ? 'liked' : ''}`}
                  onClick={() => onLike?.(message._id)}
                  title={message.liked ? 'Retirer le like' : 'Aimer'}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill={message.liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
              )}

              {/* Edit — user messages only */}
              {isUser && onEdit && (
                <button
                  className="msg__action-btn"
                  onClick={() => setEditing(true)}
                  title="Modifier"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
              )}

              {/* Delete */}
              {onDelete && (
                <button
                  className="msg__action-btn msg__action-btn--danger"
                  onClick={() => onDelete?.(message._id)}
                  title="Supprimer"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" />
                  </svg>
                </button>
              )}

            </div>
          )}
        </div>
      </div>

      {isUser && (
        <div className="msg__avatar msg__avatar--user">
          {userAvatar
            ? <img src={userAvatar} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
            : (userInitial || 'U')
          }
        </div>
      )}
    </div>
  )
}

