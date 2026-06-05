import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

// Injecter le token JWT automatiquement
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('voxa_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Rediriger vers login si token expiré
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('voxa_token')
      localStorage.removeItem('voxa_user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// ─── AUTH ────────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  verifyEmail: (token) => api.get(`/auth/verify/${token}`),
  resendVerification: (email) => api.post('/auth/resend-verification', { email }),
  googleLogin: (access_token) => api.post('/auth/google', { access_token }),
}

// ─── NEWS ────────────────────────────────────────────────────────────────────
export const newsAPI = {
  getNews: (category = 'monde', page = 1) =>
    api.get('/news/', { params: { category, page, page_size: 10 } }),
  searchNews: (q, page = 1) =>
    api.get('/news/search', { params: { q, page, page_size: 10 } }),
  getPersonalized: () => api.get('/news/personalized'),
}

// ─── CHAT ────────────────────────────────────────────────────────────────────
export const chatAPI = {
  createConversation: (title = 'Nouvelle conversation') =>
    api.post('/chat/conversations', { title }),
  getConversations: () => api.get('/chat/conversations'),
  deleteConversation: (id) => api.delete(`/chat/conversations/${id}`),
  renameConversation: (id, title) => api.patch(`/chat/conversations/${id}/rename`, { title }),
  pinConversation: (id) => api.patch(`/chat/conversations/${id}/pin`),
  hideConversation: (id) => api.patch(`/chat/conversations/${id}/hide`),
  getMessages: (conversationId) =>
    api.get(`/chat/conversations/${conversationId}/messages`),
  sendMessage: (conversationId, content) =>
    api.post(`/chat/conversations/${conversationId}/messages`, { content }),
  summarizeArticle: (title, content) =>
    api.post('/chat/summarize', { title, content }),
  // Message actions
  editMessage: (messageId, content) =>
    api.put(`/chat/messages/${messageId}`, { content }),
  likeMessage: (messageId) =>
    api.post(`/chat/messages/${messageId}/like`),
  deleteMessage: (messageId) =>
    api.delete(`/chat/messages/${messageId}`),
}

// ─── USER ────────────────────────────────────────────────────────────────────
export const userAPI = {
  getProfile: () => api.get('/user/profile'),
  updatePreferences: (preferences) =>
    api.put('/user/preferences', { preferences }),
  addArticleToHistory: (article) =>
    api.post('/user/history/articles', article),
  getArticlesHistory: () => api.get('/user/history/articles'),
  clearArticlesHistory: () => api.delete('/user/history/articles'),
  updateProfile: (data) => api.put('/user/profile', data),
}

export default api
