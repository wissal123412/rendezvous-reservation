import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

export default function useAuth(requiredRole) {
  const navigate = useNavigate()
  const [user, setUser]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token    = localStorage.getItem('token')
    const userData = localStorage.getItem('user')
    const role     = localStorage.getItem('role')

    if (!token || !userData) {
      setLoading(false)
      navigate('/login')
      return
    }

    if (requiredRole && role !== requiredRole) {
      setLoading(false)
      navigate('/login')
      return
    }

    setUser(JSON.parse(userData))
    setLoading(false)

  }, [])

  return { user, loading }
}