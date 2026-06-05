import os
import smtplib
import asyncio
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from dotenv import load_dotenv

load_dotenv()

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
FROM_EMAIL = os.getenv("FROM_EMAIL", SMTP_USER)
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")


def _build_verification_email(username: str, verification_url: str) -> str:
    """Retourne un template HTML d'email de vérification."""
    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Vérifiez votre email – Voxa News</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0f;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#12121a;border-radius:16px;border:1px solid rgba(139,92,246,0.2);overflow:hidden;">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#8b5cf6,#3b82f6);padding:32px;text-align:center;">
            <div style="display:inline-block;background:rgba(255,255,255,0.15);border-radius:12px;padding:10px 14px;margin-bottom:12px;">
              <span style="font-size:28px;font-weight:900;color:white;letter-spacing:-1px;">V</span>
            </div>
            <h1 style="margin:0;color:white;font-size:22px;font-weight:700;letter-spacing:-0.5px;">Voxa News</h1>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:40px 36px;">
            <h2 style="margin:0 0 8px;color:white;font-size:20px;font-weight:700;">
              Bienvenue, {username} ! 👋
            </h2>
            <p style="margin:0 0 24px;color:rgba(255,255,255,0.6);font-size:15px;line-height:1.6;">
              Merci de vous être inscrit sur <strong style="color:rgba(255,255,255,0.9);">Voxa News</strong>.
              Cliquez sur le bouton ci-dessous pour vérifier votre adresse email et activer votre compte.
            </p>

            <div style="text-align:center;margin:32px 0;">
              <a href="{verification_url}"
                 style="display:inline-block;background:linear-gradient(135deg,#8b5cf6,#3b82f6);
                        color:white;text-decoration:none;padding:14px 36px;border-radius:10px;
                        font-size:15px;font-weight:600;letter-spacing:0.3px;">
                ✉️ Vérifier mon email
              </a>
            </div>

            <p style="margin:0 0 8px;color:rgba(255,255,255,0.4);font-size:13px;text-align:center;">
              Ce lien expire dans <strong style="color:rgba(255,255,255,0.6);">24 heures</strong>.
            </p>
            <p style="margin:0;color:rgba(255,255,255,0.35);font-size:12px;text-align:center;">
              Si vous n'avez pas créé de compte, ignorez cet email.
            </p>

            <!-- Fallback URL -->
            <div style="margin-top:28px;padding:16px;background:rgba(255,255,255,0.04);border-radius:8px;border:1px solid rgba(255,255,255,0.08);">
              <p style="margin:0 0 6px;color:rgba(255,255,255,0.4);font-size:11px;">Lien de vérification :</p>
              <p style="margin:0;word-break:break-all;">
                <a href="{verification_url}" style="color:#8b5cf6;font-size:12px;">{verification_url}</a>
              </p>
            </div>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="padding:20px 36px;border-top:1px solid rgba(255,255,255,0.06);">
            <p style="margin:0;color:rgba(255,255,255,0.25);font-size:12px;text-align:center;">
              © 2026 Voxa News · Votre assistant actualités IA
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>"""


def _send_email_sync(to_email: str, subject: str, html_body: str) -> bool:
    """Envoyer un email de manière synchrone (utilisé dans executor)."""
    if not SMTP_USER or not SMTP_PASSWORD:
        # Mode développement : afficher dans les logs
        print(f"\n{'='*60}")
        print(f"[EMAIL – MODE DEV] Destinataire : {to_email}")
        print(f"[EMAIL – MODE DEV] Sujet : {subject}")
        print(f"[EMAIL – MODE DEV] (configurez SMTP_USER et SMTP_PASSWORD dans .env pour l'envoi réel)")
        print(f"{'='*60}\n")
        return True

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"Voxa News <{FROM_EMAIL}>"
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.ehlo()
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(FROM_EMAIL, to_email, msg.as_string())
        return True
    except Exception as e:
        print(f"[EMAIL ERROR] Impossible d'envoyer à {to_email}: {e}")
        return False


async def send_verification_email(to_email: str, username: str, token: str) -> bool:
    """Envoyer l'email de vérification de manière asynchrone."""
    verification_url = f"{FRONTEND_URL}/verify-email?token={token}"
    subject = "✅ Vérifiez votre email – Voxa News"
    html_body = _build_verification_email(username, verification_url)

    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _send_email_sync, to_email, subject, html_body)
