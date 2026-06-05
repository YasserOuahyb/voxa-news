import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { userAPI } from '../api'
import './Profile.css'

/** Resize an image File to max 256×256 and return a base64 data URL */
function resizeImage(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = (e) => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let w = img.width, h = img.height
        if (w > h) { h = Math.round(h * maxSize / w); w = maxSize }
        else        { w = Math.round(w * maxSize / h); h = maxSize }
        canvas.width = w; canvas.height = h
        canvas.getContext('2d').drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  })
}

export default function Profile() {
  const { user, updateUser } = useAuth()
  const navigate  = useNavigate()
  const fileRef   = useRef(null)

  const [username, setUsername]   = useState(user?.username || '')
  const [bio, setBio]             = useState('')
  const [email]                   = useState(user?.email || '')
  const [createdAt, setCreatedAt] = useState(null)
  const [avatar, setAvatar]       = useState(null)   // current saved avatar (base64)
  const [preview, setPreview]     = useState(null)   // newly picked preview
  const [loading, setLoading]     = useState(true)
  const [saving, setSaving]       = useState(false)
  const [success, setSuccess]     = useState(false)
  const [error, setError]         = useState('')

  useEffect(() => {
    userAPI.getProfile().then((res) => {
      setUsername(res.data.username || '')
      setBio(res.data.bio || '')
      setCreatedAt(res.data.created_at)
      setAvatar(res.data.avatar || null)
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Fichier non supporté.'); return }
    try {
      const b64 = await resizeImage(file)
      setPreview(b64)
      setError('')
    } catch {
      setError('Impossible de lire l\'image.')
    }
    // Reset input so same file can be re-selected
    e.target.value = ''
  }

  const handleRemovePhoto = () => {
    setPreview('')    // empty string = remove on save
    setAvatar(null)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    setSuccess(false)
    try {
      const payload = { username: username.trim(), bio: bio.trim() }
      // Only send avatar if it changed (preview !== null means changed)
      if (preview !== null) payload.avatar = preview   // '' = remove, base64 = new photo
      const res = await userAPI.updateProfile(payload)
      const newAvatar = res.data.avatar ?? avatar
      setAvatar(newAvatar)
      setPreview(null)
      // Sync sidebar / context immediately
      updateUser({ username: username.trim(), bio: bio.trim(), avatar: newAvatar })
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la mise à jour.')
    } finally {
      setSaving(false)
    }
  }

  const formatDate = (dt) => {
    if (!dt) return '—'
    return new Date(dt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  }

  const displayPhoto = preview !== null ? preview : avatar   // '' → no photo (removed)
  const initials     = username?.[0]?.toUpperCase() || 'V'

  return (
    <div className="profile-page">
      <button className="profile-back" onClick={() => navigate(-1)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        Retour
      </button>

      <div className="profile-card">
        {/* Avatar */}
        <div className="profile-avatar-section">
          <div className="profile-avatar-wrap">
            <div className="profile-avatar" onClick={() => fileRef.current?.click()}>
              {displayPhoto
                ? <img src={displayPhoto} alt="avatar" className="profile-avatar-img" />
                : <span>{initials}</span>
              }
              <div className="profile-avatar-overlay">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                  <circle cx="12" cy="13" r="4"/>
                </svg>
              </div>
            </div>
            {displayPhoto && (
              <button type="button" className="profile-avatar-remove" title="Supprimer la photo" onClick={handleRemovePhoto}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="11" height="11">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <div className="profile-avatar-info">
            <h1 className="profile-display-name">{username}</h1>
            <p className="profile-display-email">{email}</p>
            <button type="button" className="profile-change-photo-btn" onClick={() => fileRef.current?.click()}>
              Changer la photo
            </button>
          </div>
        </div>

        {loading ? (
          <div className="profile-loading">
            <span className="profile-dot" /><span className="profile-dot" /><span className="profile-dot" />
          </div>
        ) : (
          <form className="profile-form" onSubmit={handleSave}>

            <div className="profile-field">
              <label className="profile-label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                </svg>
                Nom d'utilisateur
              </label>
              <input className="profile-input" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} minLength={3} required placeholder="Votre nom d'utilisateur" />
            </div>

            <div className="profile-field">
              <label className="profile-label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
                </svg>
                Email
              </label>
              <input className="profile-input profile-input--readonly" value={email} readOnly tabIndex={-1} />
              <span className="profile-field-hint">L'email ne peut pas être modifié.</span>
            </div>

            <div className="profile-field">
              <label className="profile-label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
                </svg>
                Bio courte
              </label>
              <textarea className="profile-textarea" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} rows={3} placeholder="Quelques mots sur vous…" />
              <span className="profile-field-hint">{bio.length}/200 caractères</span>
            </div>

            <div className="profile-field">
              <label className="profile-label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                Date de création du compte
              </label>
              <input className="profile-input profile-input--readonly" value={formatDate(createdAt)} readOnly tabIndex={-1} />
            </div>

            {error   && <p className="profile-error">{error}</p>}
            {success && <p className="profile-success">Profil mis à jour avec succès !</p>}

            <div className="profile-actions">
              <button type="button" className="profile-btn profile-btn--cancel" onClick={() => navigate(-1)}>Annuler</button>
              <button type="submit" className="profile-btn profile-btn--save" disabled={saving}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
