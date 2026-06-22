import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Building2, LogOut, Shield } from 'lucide-react'

const navItems = [
  { path: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { path: '/admin/providers', icon: Building2,       label: 'Prestataires' },
]

export default function AdminLayout({ children }) {
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    localStorage.removeItem('role')
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex"
      style={{ background: 'linear-gradient(135deg, #31476f 0%, #3d5a8a 50%, #31476f 100%)' }}>

      {/* Sidebar */}
      <aside className="w-60 p-4 flex flex-col shrink-0"
        style={{
          background: 'linear-gradient(180deg, #3b4f73 0%, #42597f 50%, #3a5075 100%)',
          borderRight: '1px solid rgba(255,255,255,0.15)',
          backdropFilter: 'blur(20px)'
        }}>

        {/* Logo */}
        <div className="flex items-center gap-2.5 px-2 mb-8">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #f87171 0%, #dc2626 100%)',
              boxShadow: '0 8px 25px rgba(220,38,38,0.40)'
            }}>
            <Shield className="w-5 h-5 text-white" />
          </div>
          <span className="font-extrabold text-xl text-white">
            RDV<span className="text-red-300">Admin</span>
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex flex-col gap-2 flex-1">
          {navItems.map(({ path, icon: Icon, label }) => {
            const isActive = location.pathname === path
            return (
              <Link key={path} to={path}
                className="flex items-center gap-3 px-3 py-3 rounded-2xl text-sm font-semibold transition-all duration-200"
                style={{
                  background: isActive ? 'rgba(248,113,113,0.22)' : 'rgba(255,255,255,0.06)',
                  border: isActive ? '1px solid rgba(248,113,113,0.45)' : '1px solid rgba(255,255,255,0.10)',
                  color: '#ffffff',
                  backdropFilter: 'blur(12px)'
                }}
                onMouseEnter={e => {
                  if (!isActive) e.currentTarget.style.background = 'rgba(255,255,255,0.12)'
                }}
                onMouseLeave={e => {
                  if (!isActive) e.currentTarget.style.background = 'rgba(255,255,255,0.06)'
                }}>
                <Icon className="w-4 h-4 shrink-0" style={{ color: '#ffffff' }} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Bas */}
        <div className="pt-4 mt-4" style={{ borderTop: '1px solid rgba(255,255,255,0.15)' }}>
          <div className="flex items-center gap-3 px-2 mb-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
              style={{
                background: 'rgba(220,38,38,0.30)',
                border: '1px solid rgba(220,38,38,0.50)',
                color: '#ffffff'
              }}>
              A
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate">Admin</p>
              <p className="text-xs font-medium truncate" style={{ color: 'rgba(255,255,255,0.90)' }}>Super Admin</p>
            </div>
          </div>
          <button onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-semibold w-full transition-all"
            style={{
              color: '#ffffff',
              background: 'rgba(239,68,68,0.20)',
              border: '1px solid rgba(239,68,68,0.40)'
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.30)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(239,68,68,0.20)'}>
            <LogOut className="w-4 h-4" />
            Déconnexion
          </button>
        </div>
      </aside>

      {/* Contenu */}
      <main className="flex-1 overflow-auto p-6 md:p-8">
        {children}
      </main>
    </div>
  )
}