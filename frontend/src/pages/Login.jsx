import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { authAPI } from '../api'
import VoxaLogo from '../components/VoxaLogo'
import GoogleAuthButton from '../components/GoogleAuthButton'
import './Auth.css'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [unverified, setUnverified] = useState(false)
  const [resendSent, setResendSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setUnverified(false)
    setNotFound(false)
    setResendSent(false)
    setLoading(true)
    try {
      await login(form.email, form.password)
      navigate('/chat')
    } catch (err) {
      const detail = err.response?.data?.detail
      if (detail === 'EMAIL_NOT_VERIFIED') {
        setUnverified(true)
      } else if (detail === 'USER_NOT_FOUND') {
        setNotFound(true)
      } else {
        setError(detail || 'Erreur de connexion')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    try {
      await authAPI.resendVerification(form.email)
      setResendSent(true)
    } catch {
      // silently ignore
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-bg-orb orb-1" />
      <div className="auth-bg-orb orb-2" />

      <div className="auth-card animate-fadeIn">
        <div className="auth-logo-wrap">
          <VoxaLogo size="xl" showText={true} />
        </div>
        <h2 className="auth-title">Bon retour 👋</h2>
        <p className="auth-subtitle">Connectez-vous pour accéder à vos actualités</p>

        {error && <div className="auth-error">{error}</div>}

        {notFound && (
          <div className="auth-error">
            Aucun compte trouvé pour cet email.{' '}
            <Link to="/register" style={{ color: 'var(--accent-purple)', fontWeight: 600 }}>Créer un compte</Link>
          </div>
        )}

        {unverified && (
          <div className="auth-warning">
            <span>📧 Votre email n'est pas encore vérifié.</span>
            {resendSent
              ? <span className="auth-warning-sent"> Email renvoyé !</span>
              : <button className="link-btn" onClick={handleResend}> Renvoyer l'email</button>
            }
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              placeholder="votre@email.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label>Mot de passe</label>
            <input
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <span className="spinner" /> : 'Se connecter'}
          </button>
        </form>

        <div className="auth-divider"><span>ou</span></div>
        <GoogleAuthButton label="Continuer avec Google" />

        <p className="auth-link">
          Pas encore de compte ?{' '}
          <Link to="/register">Créer un compte</Link>
        </p>
      </div>
    </div>
  )
}
