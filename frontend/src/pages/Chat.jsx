import { useState, useEffect, useRef } from 'react'
import { chatAPI } from '../api'
import { useAuth } from '../context/AuthContext'
import Sidebar from '../components/Sidebar'
import MessageBubble from '../components/MessageBubble'
import './Chat.css'

export default function Chat() {
  const { user } = useAuth()
  const [conversations, setConversations] = useState([])
  const [activeConvId, setActiveConvId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  const autoResize = (el) => {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }

  useEffect(() => {
    loadConversations()
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const loadConversations = async () => {
    try {
      const res = await chatAPI.getConversations()
      setConversations(res.data.conversations)
    } catch {}
  }

  const openConversation = async (id) => {
    setActiveConvId(id)
    try {
      const res = await chatAPI.getMessages(id)
      setMessages(res.data.messages)
    } catch {}
  }

  const startNewConversation = async () => {
    try {
      const res = await chatAPI.createConversation()
      const conv = res.data
      conv._id = conv._id || res.data.id
      setConversations((prev) => [conv, ...prev])
      setActiveConvId(conv._id)
      setMessages([])
    } catch {}
  }

  const deleteConversation = async (id) => {
    try {
      await chatAPI.deleteConversation(id)
      setConversations((prev) => prev.filter((c) => c._id !== id))
      if (activeConvId === id) {
        setActiveConvId(null)
        setMessages([])
      }
    } catch {}
  }

  const renameConversation = async (id, title) => {
    try {
      await chatAPI.renameConversation(id, title)
      setConversations((prev) =>
        prev.map((c) => (c._id === id ? { ...c, title } : c))
      )
    } catch {}
  }

  const pinConversation = async (id) => {
    try {
      const res = await chatAPI.pinConversation(id)
      const { is_pinned } = res.data
      setConversations((prev) => {
        const updated = prev.map((c) => (c._id === id ? { ...c, is_pinned } : c))
        const pinned = updated.filter((c) => c.is_pinned && !c.is_hidden)
        const normal = updated.filter((c) => !c.is_pinned && !c.is_hidden)
        const hidden = updated.filter((c) => c.is_hidden)
        return [...pinned, ...normal, ...hidden]
      })
    } catch {}
  }

  const hideConversation = async (id) => {
    try {
      const res = await chatAPI.hideConversation(id)
      const { is_hidden } = res.data
      setConversations((prev) =>
        prev.map((c) => (c._id === id ? { ...c, is_hidden, is_pinned: is_hidden ? false : c.is_pinned } : c))
      )
      if (activeConvId === id && is_hidden) {
        setActiveConvId(null)
        setMessages([])
      }
    } catch {}
  }

  const sendMessage = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    let convId = activeConvId
    if (!convId) {
      try {
        const res = await chatAPI.createConversation()
        convId = res.data._id
        setActiveConvId(convId)
        setConversations((prev) => [res.data, ...prev])
      } catch { return }
    }

    const userMsg = {
      _id: `tmp-${Date.now()}`,
      role: 'user',
      content: input,
      liked: false,
      is_edited: false,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    if (textareaRef.current) { textareaRef.current.style.height = 'auto' }
    setLoading(true)

    try {
      const res = await chatAPI.sendMessage(convId, input)
      const { user_message, ai_message } = res.data

      setMessages((prev) => {
        // Remplacer le message temporaire par le vrai
        const updated = prev.map((m) =>
          m._id === userMsg._id ? { ...m, _id: user_message?._id || m._id } : m
        )
        return [
          ...updated,
          ai_message || {
            _id: `ai-${Date.now()}`,
            role: 'assistant',
            content: res.data.ai_response,
            liked: false,
            is_edited: false,
            created_at: new Date().toISOString(),
          },
        ]
      })

      loadConversations()
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          _id: `err-${Date.now()}`,
          role: 'assistant',
          content: "Désolé, une erreur s'est produite.",
          liked: false,
          is_edited: false,
          created_at: new Date().toISOString(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  // ── Message actions ──────────────────────────────────────────────────────
  const handleLike = async (messageId) => {
    if (!messageId || messageId.startsWith('tmp') || messageId.startsWith('ai-') || messageId.startsWith('err-')) return
    try {
      const res = await chatAPI.likeMessage(messageId)
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, liked: res.data.liked } : m))
      )
    } catch {}
  }

  const handleEdit = async (messageId, newContent) => {
    if (!messageId || messageId.startsWith('tmp')) return
    try {
      await chatAPI.editMessage(messageId, newContent)
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, content: newContent, is_edited: true } : m))
      )
    } catch {}
  }

  const handleDelete = async (messageId) => {
    if (!messageId || messageId.startsWith('tmp')) return
    try {
      await chatAPI.deleteMessage(messageId)
      setMessages((prev) => prev.filter((m) => m._id !== messageId))
    } catch {}
  }

  const handleDeleteAll = async () => {
    try {
      await Promise.all(conversations.map((c) => chatAPI.deleteConversation(c._id)))
      setConversations([])
      setActiveConvId(null)
      setMessages([])
    } catch {}
  }

  return (
    <div className="chat-layout">
      <Sidebar
        conversations={conversations}
        activeConvId={activeConvId}
        onSelect={openConversation}
        onNew={startNewConversation}
        onDelete={deleteConversation}
        onDeleteAll={handleDeleteAll}
        onRename={renameConversation}
        onPin={pinConversation}
        onHide={hideConversation}
      />

      <main className="chat-main">
        {messages.length === 0 ? (
          <div className="chat-empty animate-fadeIn">
            <div className="chat-empty-logo gradient-text">Voxa News</div>
            <p className="chat-empty-subtitle">Posez une question sur l'actualité mondiale</p>
            <div className="chat-suggestions">
              {["Quelles sont les dernières nouvelles tech ?", "Résumé du sport aujourd'hui", "Actualité économique"].map((s) => (
                <button key={s} className="suggestion-chip" onClick={() => setInput(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-messages">
            {messages.map((msg) => (
              <MessageBubble
                key={msg._id}
                message={msg}
                onLike={handleLike}
                onEdit={handleEdit}
                onDelete={handleDelete}
                userAvatar={user?.avatar || null}
                userInitial={user?.username?.[0]?.toUpperCase() || 'U'}
              />
            ))}
            {loading && (
              <div className="typing-row">
                <div className="typing-indicator">
                  <span /><span /><span />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}

        <form className="chat-input-area" onSubmit={sendMessage}>
          <div className="chat-input-wrapper">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => { setInput(e.target.value); autoResize(e.target) }}
              placeholder="Posez une question sur l'actualité..."
              rows={1}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  sendMessage(e)
                }
              }}
            />
            <button type="submit" className="send-btn" disabled={!input.trim() || loading}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
          <p className="chat-hint">Entrée pour envoyer · Shift+Entrée pour nouvelle ligne</p>
        </form>
      </main>
    </div>
  )
}

