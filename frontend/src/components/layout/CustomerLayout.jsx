import CustomerSidebar from './CustomerSidebar'
import useAuth from '../../hooks/useAuth'
import ChatWidget from '../ChatWidget'

export default function CustomerLayout({ children }) {
  const { user, loading } = useAuth('customer')

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #31476f 0%, #3d5a8a 50%, #31476f 100%)' }}>
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-white/60 text-sm">Chargement...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex"
      style={{ background: 'linear-gradient(135deg, #31476f 0%, #3d5a8a 50%, #31476f 100%)' }}>
      <CustomerSidebar user={user} />
      <main className="flex-1 overflow-auto md:ml-0 p-6 md:p-8">
        {children}
      </main>
      <ChatWidget />
    </div>
  )
}