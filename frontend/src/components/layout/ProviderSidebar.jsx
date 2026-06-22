import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Calendar, Clock,
  Users, Tag, MapPin, DollarSign,
  Star, LogOut, Menu, X, Bell, Package
} from 'lucide-react'
import { useState, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:5000/api'

const navItems = [
  { path: '/provider/dashboard',    icon: LayoutDashboard, label: 'Tableau de bord' },
  { path: '/provider/appointments', icon: Calendar,        label: 'Rendez-vous' },
  { path: '/provider/availability', icon: Clock,           label: 'Disponibilités' },
  { path: '/provider/staff',        icon: Users,           label: 'Staff' },
  { path: '/provider/services',     icon: Tag,             label: 'Services' },
  { path: '/provider/locations',    icon: MapPin,          label: 'Locations' },
  { path: '/provider/resources',    icon: Package,         label: 'Ressources' },
  { path: '/provider/payments',     icon: DollarSign,      label: 'Paiements' },
  { path: '/provider/ratings',      icon: Star,            label: 'Avis' },
]

export default function ProviderSidebar({ user }) {
  const location = useLocation()
  const navigate  = useNavigate()
  const [isOpen, setIsOpen]               = useState(false)
  const [unreadCount, setUnreadCount]     = useState(0)
  const [notifications, setNotifications] = useState([])
  const [showNotifs, setShowNotifs]       = useState(false)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => {
    fetchUnread()
    const interval = setInterval(fetchUnread, 30000)
    return () => clearInterval(interval)
  }, [])

  const fetchUnread = async () => {
    try {
      const res = await axios.get(`${API}/notifications/provider?unread_only=true`, { headers })
      setUnreadCount(res.data.unread_count || 0)
    } catch {}
  }

  const fetchNotifications = async () => {
    try {
      const res = await axios.get(`${API}/notifications/provider`, { headers })
      setNotifications(res.data.notifications || [])
    } catch {}
  }

  const handleBellClick = async () => {
    if (!showNotifs) await fetchNotifications()
    setShowNotifs(!showNotifs)
  }

  const markAsRead = async (id) => {
    try {
      await axios.patch(`${API}/notifications/${id}/read`, {}, { headers })
      setNotifications(prev => prev.map(n => n.notification_id === id ? { ...n, is_read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch {}
  }

  const markAllRead = async () => {
    try {
      await axios.patch(`${API}/notifications/read-all`, {}, { headers })
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
      setUnreadCount(0)
    } catch {}
  }

  const formatTime = (dt) => {
    if (!dt) return ''
    const d = new Date(dt), diff = Math.floor((new Date() - d) / 60000)
    if (diff < 1)    return "À l'instant"
    if (diff < 60)   return `Il y a ${diff} min`
    if (diff < 1440) return `Il y a ${Math.floor(diff/60)}h`
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    localStorage.removeItem('role')
    navigate('/login')
  }

  const initials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2)
    : 'PR'

  const SidebarContent = () => (
    <div className="flex flex-col h-full">

      {/* Logo */}
      <div className="flex items-center justify-between px-2 mb-8">
        <div className="flex items-center gap-2.5">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%)',
              boxShadow: '0 8px 25px rgba(59,130,246,0.35)'
            }}
          >
            <Calendar className="w-5 h-5 text-white" />
          </div>

          <span className="font-extrabold text-xl text-white">
            RDV<span className="text-blue-300">Pro</span>
          </span>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={handleBellClick}
            className="relative p-2 rounded-xl transition-all"
            style={{
              color: '#ffffff',
              background: 'rgba(255,255,255,0.10)',
              border: '1px solid rgba(255,255,255,0.12)'
            }}
          >
            <Bell size={18} />

            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div
              className="absolute left-0 top-12 w-80 rounded-3xl shadow-2xl z-50 overflow-hidden backdrop-blur-xl"
              style={{
                background: 'rgba(58, 80, 120, 0.95)',
                border: '1px solid rgba(255,255,255,0.18)'
              }}
            >
              <div
                className="flex items-center justify-between px-4 py-3"
                style={{ borderBottom: '1px solid rgba(255,255,255,0.12)' }}
              >
                <span className="text-white font-semibold text-sm">
                  Notifications
                </span>

                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-xs text-blue-300 hover:text-blue-200"
                  >
                    Tout lire
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="text-center py-8">
                    <Bell
                      size={24}
                      className="mx-auto mb-2"
                      style={{ color: 'rgba(255,255,255,0.35)' }}
                    />
                    <p className="text-white/85 text-sm">
                      Aucune notification
                    </p>
                  </div>
                ) : notifications.map(notif => (
                  <div
                    key={notif.notification_id}
                    onClick={() => markAsRead(notif.notification_id)}
                    className="px-4 py-3 cursor-pointer transition-all"
                    style={{
                      borderBottom: '1px solid rgba(255,255,255,0.08)',
                      background: !notif.is_read
                        ? 'rgba(96,165,250,0.12)'
                        : 'transparent'
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                        style={{
                          background: !notif.is_read ? '#93c5fd' : 'transparent'
                        }}
                      />

                      <div className="flex-1 min-w-0">
                        <p
                          className="text-sm font-medium"
                          style={{
                            color: !notif.is_read
                              ? '#ffffff'
                              : 'rgba(255,255,255,0.92)'
                          }}
                        >
                          {notif.title}
                        </p>

                        <p
                          className="text-xs mt-0.5"
                          style={{ color: 'rgba(255,255,255,0.78)' }}
                        >
                          {notif.message}
                        </p>

                        <p
                          className="text-xs mt-1"
                          style={{ color: 'rgba(255,255,255,0.60)' }}
                        >
                          {formatTime(notif.scheduled_at)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-2 flex-1">
        {navItems.map(({ path, icon: Icon, label }) => {
          const isActive = location.pathname === path

          return (
            <Link
              key={path}
              to={path}
              onClick={() => {
                setIsOpen(false)
                setShowNotifs(false)
              }}
              className="flex items-center gap-3 px-3 py-3 rounded-2xl text-sm font-medium transition-all duration-200"
              style={{
                background: isActive
                  ? 'rgba(96,165,250,0.18)'
                  : 'rgba(255,255,255,0.04)',

                border: isActive
                  ? '1px solid rgba(96,165,250,0.35)'
                  : '1px solid rgba(255,255,255,0.06)',

                color: isActive
                  ? '#bfdbfe'
                  : 'rgba(255,255,255,0.92)',

                backdropFilter: 'blur(12px)'
              }}
              onMouseEnter={e => {
                if (!isActive) {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.08)'
                }
              }}
              onMouseLeave={e => {
                if (!isActive) {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.04)'
                }
              }}
            >
              <Icon
                className="w-4 h-4 shrink-0"
                style={{
                  color: isActive
                    ? '#93c5fd'
                    : 'rgba(255,255,255,0.82)'
                }}
              />

              {label}
            </Link>
          )
        })}
      </nav>

      {/* User */}
      <div
        className="pt-4 mt-4"
        style={{ borderTop: '1px solid rgba(255,255,255,0.10)' }}
      >
        <div className="flex items-center gap-3 px-2 mb-3">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
            style={{
              background: 'rgba(96,165,250,0.18)',
              border: '1px solid rgba(96,165,250,0.30)',
              color: '#bfdbfe'
            }}
          >
            {initials}
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {user?.name}
            </p>

            <p
              className="text-xs truncate"
              style={{ color: 'rgba(255,255,255,0.72)' }}
            >
              {user?.type}
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm w-full transition-all"
          style={{
            color: '#fca5a5',
            background: 'rgba(239,68,68,0.06)',
            border: '1px solid rgba(239,68,68,0.12)'
          }}
        >
          <LogOut className="w-4 h-4" />
          Déconnexion
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="md:hidden fixed top-4 left-4 z-50 p-2 rounded-xl"
        style={{
          background: 'rgba(58,80,120,0.95)',
          border: '1px solid rgba(255,255,255,0.14)',
          backdropFilter: 'blur(14px)'
        }}
      >
        {isOpen
          ? <X className="w-5 h-5 text-white" />
          : <Menu className="w-5 h-5 text-white" />
        }
      </button>

      {/* Overlay */}
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setIsOpen(false)}
        />
      )}

      {showNotifs && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => setShowNotifs(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed md:static inset-y-0 left-0 z-40 w-60 p-4 flex flex-col
          transform transition-transform duration-200
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
        style={{
          background: 'linear-gradient(180deg, #3b4f73 0%, #42597f 50%, #3a5075 100%)',
          borderRight: '1px solid rgba(255,255,255,0.10)',
          backdropFilter: 'blur(20px)'
        }}
      >
        <SidebarContent />
      </aside>
    </>
  )
}