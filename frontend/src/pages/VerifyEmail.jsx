import { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import { authAPI } from '../api'
import VoxaLogo from '../components/VoxaLogo'
import './Auth.css'
import './VerifyEmail.css'

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')
  const email = searchParams.get('email') // optional, for resend

  const [status, setStatus] = useState('loading') // loading | success | error | resent
  const [message, setMessage] = useState('')
  const [resendEmail, setResendEmail] = useState(email || '')
  const [resending, setResending] = useState(false)
  const calledRef = useRef(false)

  useEffect(() => {
    if (token) {
      if (calledRef.current) return
      calledRef.current = true
      verifyToken()
    } else {
      // Page affichée après inscription (pas de token → juste un message)
      setStatus('pending')
    }
  }, [token])

  const verifyToken = async () => {
    try {
      const res = await authAPI.verifyEmail(token)
      setMessage(res.data.message)
      setStatus('success')
      // Rediriger vers login après 3 secondes
      setTimeout(() => navigate('/login'), 3000)
    } catch (err) {
      setMessage(err.response?.data?.detail || 'Token invalide ou expiré.')
      setStatus('error')
    }
  }

  const handleResend = async (e) => {
    e.preventDefault()
    setResending(true)
    try {
      await authAPI.resendVerification(resendEmail)
      setStatus('resent')
    } catch (err) {
      setMessage(err.response?.data?.detail || 'Erreur lors de l\'envoi.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-bg-orb orb-1" />
      <div className="auth-bg-orb orb-2" />

      <div className="auth-card animate-fadeIn verify-card">
        <div className="auth-logo-wrap">
          <VoxaLogo size="lg" showText={true} />
        </div>

        {/* ── LOADING ── */}
        {status === 'loading' && (
          <div className="verify-state">
            <div className="verify-icon spin">⟳</div>
            <h2>Vérification en cours…</h2>
            <p>Patientez quelques secondes.</p>
          </div>
        )}

        {/* ── PENDING (après inscription) ── */}
        {status === 'pending' && (
          <div className="verify-state">
            <div className="verify-icon">📬</div>
            <h2>Vérifiez votre email</h2>
            <p>
              Un email de vérification a été envoyé à{' '}
              <strong>{resendEmail || 'votre adresse'}</strong>.
              <br />
              Cliquez sur le lien dans l'email pour activer votre compte.
            </p>
            <div className="verify-divider" />
            <p className="verify-hint">Vous n'avez pas reçu l'email ?</p>
            <form onSubmit={handleResend} className="verify-resend-form">
              <input
                type="email"
                placeholder="votre@email.com"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary" disabled={resending}>
                {resending ? <span className="spinner" /> : 'Renvoyer l\'email'}
              </button>
            </form>
          </div>
        )}

        {/* ── SUCCESS ── */}
        {status === 'success' && (
          <div className="verify-state">
            <div className="verify-icon success">✓</div>
            <h2>Email vérifié !</h2>
            <p>{message}</p>
            <p className="verify-hint">Redirection vers la connexion…</p>
            <Link to="/login" className="btn-primary" style={{ display: 'inline-block', marginTop: '8px' }}>
              Se connecter maintenant
            </Link>
          </div>
        )}

        {/* ── ERROR ── */}
        {status === 'error' && (
          <div className="verify-state">
            <div className="verify-icon error">✕</div>
            <h2>Lien invalide</h2>
            <p>{message}</p>
            <div className="verify-divider" />
            <p className="verify-hint">Demandez un nouveau lien :</p>
            <form onSubmit={handleResend} className="verify-resend-form">
              <input
                type="email"
                placeholder="votre@email.com"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                required
              />
              <button type="submit" className="btn-primary" disabled={resending}>
                {resending ? <span className="spinner" /> : 'Nouveau lien'}
              </button>
            </form>
          </div>
        )}

        {/* ── RESENT ── */}
        {status === 'resent' && (
          <div className="verify-state">
            <div className="verify-icon success">✓</div>
            <h2>Email renvoyé !</h2>
            <p>Si cet email est enregistré, un nouveau lien vous a été envoyé.</p>
            <Link to="/login" className="btn-secondary" style={{ marginTop: '16px', display: 'inline-block' }}>
              ← Retour à la connexion
            </Link>
          </div>
        )}

        {status === 'resent' ? (
          <p className="auth-link" style={{ marginTop: '20px' }}>
            Vous n'avez pas reçu l'email ?{' '}
            <button
              className="link-btn"
              onClick={() => setStatus('pending')}
            >
              Renvoyer
            </button>
          </p>
        ) : status !== 'pending' && (
          <p className="auth-link" style={{ marginTop: '20px' }}>
            <Link to="/login">← Retour à la connexion</Link>
          </p>
        )}
      </div>
    </div>
  )
}
