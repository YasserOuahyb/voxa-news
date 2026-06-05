import { useState, useRef, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { chatAPI } from '../api'
import VoxaLogo from './VoxaLogo'
import './Sidebar.css'

/* ── Conversation item with 3-dot menu ───────────────────────────────────── */
function ConvItem({ conv, isActive, onSelect, onRename, onPin, onPreview, onDeleteRequest }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [renameVal, setRenameVal] = useState(conv.title)
  const menuRef = useRef(null)
  const inputRef = useRef(null)

  // Sync rename value when title changes from outside
  useEffect(() => { setRenameVal(conv.title) }, [conv.title])

  // Close menu on outside click
  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Focus input when rename mode activates
  useEffect(() => {
    if (renaming && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [renaming])

  const submitRename = () => {
    const v = renameVal.trim()
    if (v && v !== conv.title) onRename(conv._id, v)
    setRenaming(false)
  }

  const renameKeyDown = (e) => {
    if (e.key === 'Enter') submitRename()
    if (e.key === 'Escape') { setRenameVal(conv.title); setRenaming(false) }
  }

  return (
    <div
      className={`conv-item ${isActive ? 'conv-item--active' : ''}`}
      onClick={() => !renaming && onSelect(conv._id)}
    >
      {/* Pin icon */}
      {conv.is_pinned && (
        <svg className="conv-pin-icon" viewBox="0 0 24 24" fill="currentColor" width="10" height="10">
          <path d="M16 2v4l2 2v2l-5 1v4l-2 3-2-3v-4l-5-1V8l2-2V2h10z" />
        </svg>
      )}

      {/* Title or rename input */}
      {renaming ? (
        <input
          ref={inputRef}
          className="conv-rename-input"
          value={renameVal}
          onChange={(e) => setRenameVal(e.target.value)}
          onBlur={submitRename}
          onKeyDown={renameKeyDown}
          onClick={(e) => e.stopPropagation()}
          maxLength={100}
        />
      ) : (
        <span className="conv-title">{conv.title}</span>
      )}

      {/* 3-dot menu */}
      <div className="conv-menu-wrap" ref={menuRef} onClick={(e) => e.stopPropagation()}>
        <button
          className={`conv-menu-btn ${menuOpen ? 'conv-menu-btn--open' : ''}`}
          onClick={() => setMenuOpen((p) => !p)}
          title="Options"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>

        {menuOpen && (
          <div className="conv-dropdown">
            {/* Rename */}
            <button className="conv-dd-item" onClick={() => { setRenaming(true); setMenuOpen(false) }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              Renommer
            </button>

            {/* Pin / Unpin */}
            <button className="conv-dd-item" onClick={() => { onPin(conv._id); setMenuOpen(false) }}>
              <svg viewBox="0 0 24 24" fill={conv.is_pinned ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" width="13" height="13">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              {conv.is_pinned ? 'Désépingler' : 'Épingler'}
            </button>

            <div className="conv-dd-divider" />

            {/* Delete */}
            <button
              className="conv-dd-item conv-dd-item--danger"
              onClick={() => { onDeleteRequest(conv._id); setMenuOpen(false) }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4h6v2" />
              </svg>
              Supprimer
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ── Sidebar ─────────────────────────────────────────────────────────────── */
export default function Sidebar({
  conversations = [],
  activeConvId,
  onSelect,
  onNew,
  onDelete,
  onDeleteAll,
  onRename,
  onPin,
  onHide,
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [confirmId, setConfirmId] = useState(null)
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  // Preview modal state
  const [previewConvId, setPreviewConvId] = useState(null)
  const [previewTitle, setPreviewTitle] = useState('')
  const [previewMessages, setPreviewMessages] = useState([])
  const [previewLoading, setPreviewLoading] = useState(false)

  const isChat = location.pathname === '/chat'
  const isNews = location.pathname === '/news'

  const handleLogout = () => { logout(); navigate('/login') }

  // Footer menu
  const [footerMenuOpen, setFooterMenuOpen] = useState(false)
  const [renamingUser, setRenamingUser] = useState(false)
  const [renameUserVal, setRenameUserVal] = useState(user?.username || '')
  const footerMenuRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (footerMenuRef.current && !footerMenuRef.current.contains(e.target)) {
        setFooterMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const pinnedConvs = conversations.filter((c) => c.is_pinned)
  const normalConvs = conversations.filter((c) => !c.is_pinned)

  // Open preview — fetch messages
  const handlePreview = async (id, title) => {
    setPreviewConvId(id)
    setPreviewTitle(title)
    setPreviewMessages([])
    setPreviewLoading(true)
    try {
      const res = await chatAPI.getMessages(id)
      setPreviewMessages(res.data || [])
    } catch {
      setPreviewMessages([])
    } finally {
      setPreviewLoading(false)
    }
  }

  const closePreview = () => {
    setPreviewConvId(null)
    setPreviewMessages([])
  }

  const itemProps = (conv) => ({
    conv,
    isActive: activeConvId === conv._id,
    onSelect,
    onRename,
    onPin,
    onPreview: handlePreview,
    onDeleteRequest: setConfirmId,
  })

  return (
    <>
      <aside className="sidebar">
        {/* Logo */}
        <VoxaLogo size="md" onClick={() => navigate('/chat')} />

        {/* Navigation */}
        <nav className="sidebar-nav">
          <button className={`nav-btn ${isChat ? 'active' : ''}`} onClick={() => navigate('/chat')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            Chat IA
          </button>
          <button className={`nav-btn ${isNews ? 'active' : ''}`} onClick={() => navigate('/news')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
            </svg>
            Actualités
          </button>
        </nav>

        {/* New conversation */}
        {isChat && (
          <button className="new-chat-btn" onClick={onNew}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Nouvelle conversation
          </button>
        )}

        {/* Conversations list */}
        {isChat && (
          <div className="conversations-section">

            {/* ── Sticky header */}
            <div className="conversations-header">
              <span className="conversations-header__label">Conversations</span>
              <div className="conversations-header__actions">
                {conversations.length > 0 && (
                  <button
                    className="conv-header-btn"
                    onClick={() => setConfirmDeleteAll(true)}
                    title="Supprimer tout"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14H6L5 6" />
                      <path d="M10 11v6M14 11v6" />
                      <path d="M9 6V4h6v2" />
                    </svg>
                  </button>
                )}
                <button
                  className="conv-header-btn"
                  onClick={() => setCollapsed((p) => !p)}
                  title={collapsed ? 'Afficher' : 'Réduire'}
                >
                  <svg
                    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                    width="13" height="13"
                    style={{ transform: collapsed ? 'rotate(-90deg)' : 'none', transition: 'transform 0.2s' }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              </div>
            </div>

            {/* ── List (collapsible) */}
            {!collapsed && (
              <>
                {/* Épinglées */}
                {pinnedConvs.length > 0 && (
                  <>
                    <p className="section-label">
                      <svg viewBox="0 0 24 24" fill="currentColor" width="10" height="10">
                        <path d="M16 2v4l2 2v2l-5 1v4l-2 3-2-3v-4l-5-1V8l2-2V2h10z" />
                      </svg>
                      Épinglées
                    </p>
                    {pinnedConvs.map((c) => <ConvItem key={c._id} {...itemProps(c)} />)}
                    {normalConvs.length > 0 && <p className="section-label">Récentes</p>}
                  </>
                )}

                {/* Normales */}
                {normalConvs.map((c) => <ConvItem key={c._id} {...itemProps(c)} />)}

                {/* Empty state */}
                {conversations.length === 0 && (
                  <p className="conv-empty-hint">Aucune conversation</p>
                )}
              </>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="sidebar-footer" style={{ marginTop: 'auto' }}>
          <div className="user-info">
            <div className="user-avatar">
              {user?.avatar
                ? <img src={user.avatar} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                : user?.username?.[0]?.toUpperCase() || 'V'
              }
            </div>
            <div className="user-details">
              <span className="user-name">{user?.username}</span>
              <span className="user-email">{user?.email}</span>
            </div>
          </div>

          {/* Footer menu */}
          <div className="footer-menu-wrap" ref={footerMenuRef}>
            <button
              className={`footer-menu-btn ${footerMenuOpen ? 'footer-menu-btn--open' : ''}`}
              onClick={() => setFooterMenuOpen((p) => !p)}
              title="Options"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" width="15" height="15">
                <circle cx="12" cy="5" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="12" cy="19" r="1.8" />
              </svg>
            </button>

            {footerMenuOpen && (
              <div className="footer-dropdown">
                {/* Modifier */}
                <button className="conv-dd-item" onClick={() => { navigate('/profile'); setFooterMenuOpen(false) }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  Modifier le profil
                </button>

                <div className="conv-dd-divider" />

                {/* Se déconnecter */}
                <button className="conv-dd-item conv-dd-item--danger" onClick={() => { handleLogout(); setFooterMenuOpen(false) }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Se déconnecter
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── Confirm delete ALL dialog */}
      {confirmDeleteAll && (
        <div className="confirm-overlay" onClick={() => setConfirmDeleteAll(false)}>
          <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="26" height="26">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4h6v2" />
              </svg>
            </div>
            <h3>Supprimer toutes les conversations ?</h3>
            <p>Cette action est irréversible. Toutes vos conversations et messages seront supprimés définitivement.</p>
            <div className="confirm-actions">
              <button className="confirm-btn confirm-btn--cancel" onClick={() => setConfirmDeleteAll(false)}>
                Annuler
              </button>
              <button
                className="confirm-btn confirm-btn--delete"
                onClick={() => { onDeleteAll?.(); setConfirmDeleteAll(false) }}
              >
                Tout supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Confirm delete dialog */}
      {confirmId && (
        <div className="confirm-overlay" onClick={() => setConfirmId(null)}>
          <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="26" height="26">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6M14 11v6" />
                <path d="M9 6V4h6v2" />
              </svg>
            </div>
            <h3>Supprimer la conversation ?</h3>
            <p>Cette action est irréversible. Tous les messages seront supprimés définitivement.</p>
            <div className="confirm-actions">
              <button className="confirm-btn confirm-btn--cancel" onClick={() => setConfirmId(null)}>
                Annuler
              </button>
              <button
                className="confirm-btn confirm-btn--delete"
                onClick={() => { onDelete(confirmId); setConfirmId(null) }}
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Preview modal */}
      {previewConvId && (
        <div className="confirm-overlay" onClick={closePreview}>
          <div className="preview-dialog" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="preview-header">
              <div className="preview-title-row">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                </svg>
                <span className="preview-title">{previewTitle}</span>
              </div>
              <button className="preview-close" onClick={closePreview} title="Fermer">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Messages list */}
            <div className="preview-messages">
              {previewLoading && (
                <div className="preview-loading">
                  <span className="preview-dot" /><span className="preview-dot" /><span className="preview-dot" />
                </div>
              )}
              {!previewLoading && previewMessages.length === 0 && (
                <p className="preview-empty">Aucun message dans cette conversation.</p>
              )}
              {!previewLoading && previewMessages.map((msg, i) => (
                <div key={i} className={`preview-msg preview-msg--${msg.role}`}>
                  <span className="preview-msg-role">
                    {msg.role === 'user' ? 'Vous' : 'IA'}
                  </span>
                  <p className="preview-msg-content">{msg.content}</p>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="preview-footer">
              <button
                className="confirm-btn confirm-btn--cancel"
                onClick={() => { onSelect(previewConvId); closePreview() }}
              >
                Ouvrir la conversation
              </button>
              <button className="confirm-btn confirm-btn--cancel" onClick={closePreview}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

