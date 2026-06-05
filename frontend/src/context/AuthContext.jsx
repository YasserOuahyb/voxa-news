import { createContext, useContext, useState, useEffect } from 'react'
import { authAPI, userAPI } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('voxa_token')
    const savedUser = localStorage.getItem('voxa_user')
    if (token && savedUser) {
      setUser(JSON.parse(savedUser))
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    const res = await authAPI.login({ email, password })
    const { access_token } = res.data
    localStorage.setItem('voxa_token', access_token)

    const profileRes = await userAPI.getProfile()
    const userData = profileRes.data
    localStorage.setItem('voxa_user', JSON.stringify(userData))
    setUser(userData)
    return userData
  }

  const loginWithGoogle = async (access_token) => {
    const res = await authAPI.googleLogin(access_token)
    const { access_token: jwt } = res.data
    localStorage.setItem('voxa_token', jwt)

    const profileRes = await userAPI.getProfile()
    const userData = profileRes.data
    localStorage.setItem('voxa_user', JSON.stringify(userData))
    setUser(userData)
    return userData
  }

  const register = async (username, email, password) => {
    const res = await authAPI.register({ username, email, password })
    return res.data
  }

  const logout = () => {
    localStorage.removeItem('voxa_token')
    localStorage.removeItem('voxa_user')
    setUser(null)
  }

  const updateUserPreferences = (preferences) => {
    const updated = { ...user, preferences }
    setUser(updated)
    localStorage.setItem('voxa_user', JSON.stringify(updated))
  }

  const updateUser = (fields) => {
    const updated = { ...user, ...fields }
    setUser(updated)
    localStorage.setItem('voxa_user', JSON.stringify(updated))
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, register, logout, updateUserPreferences, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
