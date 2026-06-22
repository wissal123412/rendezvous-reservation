import { useState, useEffect } from 'react'
import AdminLayout from './AdminLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  Building2, Users, DollarSign, TrendingUp, BarChart2,
  Percent, Activity, Trophy, Star, Zap, Receipt
} from 'lucide-react'

const API = 'http://localhost:5000/api'

function StatCard({ label, value, sub, icon: Icon, iconBg, iconColor, accent }) {
  return (
    <div className="rounded-2xl p-5 transition-all hover:-translate-y-0.5"
      style={{
        background: 'rgba(255,255,255,0.10)',
        border: `1px solid ${accent || 'rgba(255,255,255,0.20)'}`,
        backdropFilter: 'blur(12px)'
      }}>
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs font-semibold" style={{ color: '#ffffff' }}>{label}</p>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg}`}>
          <Icon size={16} className={iconColor} />
        </div>
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
      {sub && <p className="text-xs mt-1 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>{sub}</p>}
    </div>
  )
}

function KpiRow({ label, value, color }) {
  return (
    <div className="flex items-center justify-between py-2.5"
      style={{ borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
      <p className="text-sm font-medium" style={{ color: '#ffffff' }}>{label}</p>
      <p className="text-sm font-bold" style={{ color: color || '#ffffff' }}>{value}</p>
    </div>
  )
}

const fmt  = v => parseFloat(v || 0).toLocaleString('fr-TN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtN = v => parseInt(v || 0).toLocaleString('fr-TN')

export default function AdminDashboardPage() {
  const [stats, setStats]         = useState(null)
  const [providers, setProviders] = useState([])
  const [loading, setLoading]     = useState(true)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchData() }, [])

  const fetchData = async () => {
    try {
      const [statsRes, providersRes] = await Promise.all([
        axios.get(`${API}/admin/stats`, { headers }),
        axios.get(`${API}/admin/providers`, { headers }),
      ])
      setStats(statsRes.data)
      setProviders(providersRes.data)
    } catch {
      toast.error('Erreur de chargement')
    } finally {
      setLoading(false)
    }
  }

  const totalCommission     = parseFloat(stats?.total_commission || 0)
  const commissionThisMonth = parseFloat(stats?.commission_this_month || 0)
  const netRevenue          = parseFloat(stats?.total_revenue || 0) - totalCommission

  const mostActiveProvider = [...providers].sort(
    (a, b) => (b.total_appointments || 0) - (a.total_appointments || 0)
  )[0]

  const topCommissionProvider = [...providers].sort(
    (a, b) => parseFloat(b.total_commission || 0) - parseFloat(a.total_commission || 0)
  )[0]

  const cards = stats ? [
    {
      label: 'Prestataires actifs',
      value: fmtN(stats.total_providers),
      sub: `${fmtN(stats.total_providers_all)} inscrits au total`,
      icon: Building2,
      iconBg: 'bg-blue-500/30',
      iconColor: 'text-blue-200',
    },
    {
      label: 'Clients inscrits',
      value: fmtN(stats.total_customers),
      sub: `+${fmtN(stats.new_customers_week)} cette semaine`,
      icon: Users,
      iconBg: 'bg-emerald-500/30',
      iconColor: 'text-emerald-200',
    },
    {
      label: 'Revenus bruts cumulés',
      value: `${fmt(stats.total_revenue)} DT`,
      sub: 'Tous RDV terminés',
      icon: DollarSign,
      iconBg: 'bg-green-500/30',
      iconColor: 'text-green-200',
      accent: 'rgba(16,185,129,0.40)',
    },
    {
      label: '💰 Commission CUMULÉE',
      value: `${fmt(totalCommission)} DT`,
      sub: 'Toutes opérations confondues',
      icon: Receipt,
      iconBg: 'bg-red-500/30',
      iconColor: 'text-red-200',
      accent: 'rgba(239,68,68,0.50)',
    },
    {
      label: 'Revenus ce mois',
      value: `${fmt(stats.revenue_this_month)} DT`,
      sub: `${fmtN(stats.appointments_this_month)} RDV ce mois`,
      icon: TrendingUp,
      iconBg: 'bg-amber-500/30',
      iconColor: 'text-amber-200',
    },
    {
      label: 'Commission ce mois',
      value: `${fmt(commissionThisMonth)} DT`,
      sub: 'Cumulée toutes opérations',
      icon: BarChart2,
      iconBg: 'bg-violet-500/30',
      iconColor: 'text-violet-200',
    },
  ] : []

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto">

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Dashboard Admin</h1>
          <p className="text-sm mt-1 font-medium" style={{ color: 'rgba(255,255,255,0.90)' }}>
            Vue globale — Commission par opération (% ou montant fixe)
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-3 gap-4">
            {[1,2,3,4,5,6].map(i => (
              <div key={i} className="rounded-2xl animate-pulse h-28"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }} />
            ))}
          </div>
        ) : (
          <>
            {/* 6 cartes KPI */}
            <div className="grid grid-cols-3 gap-4 mb-6">
              {cards.map((card, i) => <StatCard key={i} {...card} />)}
            </div>

            {/* Modes de commission */}
            <div className="rounded-2xl p-5 mb-6"
              style={{
                background: 'rgba(168,85,247,0.15)',
                border: '1px solid rgba(168,85,247,0.35)',
                backdropFilter: 'blur(12px)'
              }}>
              <div className="flex items-center gap-2 mb-4">
                <Zap className="w-4 h-4 text-purple-200" />
                <p className="text-sm font-bold text-white">Modes de commission appliqués</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl p-4 flex items-center justify-between"
                  style={{ background: 'rgba(59,130,246,0.20)', border: '1px solid rgba(59,130,246,0.40)' }}>
                  <div>
                    <p className="text-xs mb-1 font-medium" style={{ color: '#ffffff' }}>Mode Pourcentage</p>
                    <p className="text-2xl font-bold text-white">{fmtN(stats.providers_percentage)}</p>
                    <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>prestataires</p>
                  </div>
                  <Percent className="w-10 h-10" style={{ color: 'rgba(255,255,255,0.50)' }} />
                </div>

                <div className="rounded-xl p-4 flex items-center justify-between"
                  style={{ background: 'rgba(16,185,129,0.20)', border: '1px solid rgba(16,185,129,0.40)' }}>
                  <div>
                    <p className="text-xs mb-1 font-medium" style={{ color: '#ffffff' }}>Mode Montant fixe</p>
                    <p className="text-2xl font-bold text-white">{fmtN(stats.providers_fixed)}</p>
                    <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>prestataires</p>
                  </div>
                  <DollarSign className="w-10 h-10" style={{ color: 'rgba(255,255,255,0.50)' }} />
                </div>
              </div>
            </div>

            {/* Top prestataires */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="rounded-2xl p-5"
                style={{
                  background: 'rgba(255,255,255,0.10)',
                  border: '1px solid rgba(255,255,255,0.20)',
                  backdropFilter: 'blur(12px)'
                }}>
                <div className="flex items-center gap-2 mb-4">
                  <Trophy className="w-4 h-4 text-amber-200" />
                  <p className="text-sm font-bold text-white">Prestataire le plus actif</p>
                </div>
                {mostActiveProvider ? (
                  <>
                    <p className="text-lg font-bold text-white mb-1">{mostActiveProvider.name}</p>
                    <p className="text-sm font-bold mb-3" style={{ color: '#fde68a' }}>
                      {fmtN(mostActiveProvider.total_appointments)} RDV
                    </p>
                    <div className="space-y-2">
                      <KpiRow label="Revenus générés" value={`${fmt(mostActiveProvider.total_revenue)} DT`} color="#86efac" />
                      <KpiRow label="Commission cumulée" value={`${fmt(mostActiveProvider.total_commission)} DT`} color="#fca5a5" />
                      <KpiRow label="Type appliqué" 
                        value={mostActiveProvider.commission_type === 'fixed' 
                          ? `${fmt(mostActiveProvider.commission_value)} DT/RDV` 
                          : `${parseFloat(mostActiveProvider.commission_value || 10).toFixed(1)}% / RDV`} 
                        color="#ddd6fe" />
                    </div>
                  </>
                ) : <p className="text-sm font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>Aucun prestataire</p>}
              </div>

              <div className="rounded-2xl p-5"
                style={{
                  background: 'rgba(255,255,255,0.10)',
                  border: '1px solid rgba(255,255,255,0.20)',
                  backdropFilter: 'blur(12px)'
                }}>
                <div className="flex items-center gap-2 mb-4">
                  <Receipt className="w-4 h-4 text-red-200" />
                  <p className="text-sm font-bold text-white">Top commission cumulée</p>
                </div>
                {topCommissionProvider ? (
                  <>
                    <p className="text-lg font-bold text-white mb-1">{topCommissionProvider.name}</p>
                    <p className="text-sm font-bold mb-3" style={{ color: '#fca5a5' }}>
                      {fmt(topCommissionProvider.total_commission)} DT prélevés
                    </p>
                    <div className="space-y-2">
                      <KpiRow label="Nombre de RDV" value={fmtN(topCommissionProvider.total_appointments)} color="#fde68a" />
                      <KpiRow label="Revenus générés" value={`${fmt(topCommissionProvider.total_revenue)} DT`} color="#86efac" />
                      <KpiRow label="Type appliqué" 
                        value={topCommissionProvider.commission_type === 'fixed' 
                          ? `${fmt(topCommissionProvider.commission_value)} DT/RDV` 
                          : `${parseFloat(topCommissionProvider.commission_value || 10).toFixed(1)}% / RDV`} 
                        color="#ddd6fe" />
                    </div>
                  </>
                ) : <p className="text-sm font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>Aucun prestataire</p>}
              </div>
            </div>

            {/* Détail financier */}
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl p-5"
                style={{
                  background: 'rgba(255,255,255,0.10)',
                  border: '1px solid rgba(255,255,255,0.20)',
                  backdropFilter: 'blur(12px)'
                }}>
                <div className="flex items-center gap-2 mb-4">
                  <DollarSign className="w-4 h-4 text-emerald-200" />
                  <p className="text-sm font-bold text-white">Détail financier CUMULÉ</p>
                </div>
                <KpiRow label="Revenus bruts totaux" value={`${fmt(stats.total_revenue)} DT`} color="#86efac" />
                <KpiRow label="Commission CUMULÉE plateforme" value={`${fmt(totalCommission)} DT`} color="#fca5a5" />
                <KpiRow label="Net reversé aux prestataires" value={`${fmt(netRevenue)} DT`} color="#93c5fd" />
                <KpiRow label="Panier moyen / RDV" value={`${fmt(stats.avg_order_value)} DT`} color="#fde68a" />
                <KpiRow label="RDV terminés" value={fmtN(stats.completed_appointments)} />
                <KpiRow label="RDV annulés" value={fmtN(stats.cancelled_appointments)} color="#fca5a5" />
              </div>

              <div className="rounded-2xl p-5"
                style={{
                  background: 'rgba(255,255,255,0.10)',
                  border: '1px solid rgba(255,255,255,0.20)',
                  backdropFilter: 'blur(12px)'
                }}>
                <div className="flex items-center gap-2 mb-4">
                  <Activity className="w-4 h-4 text-blue-200" />
                  <p className="text-sm font-bold text-white">Activité & croissance</p>
                </div>
                <KpiRow label="Nouveaux prestataires (7j)" value={`+${fmtN(stats.new_providers_week)}`} color="#93c5fd" />
                <KpiRow label="Nouveaux clients (7j)" value={`+${fmtN(stats.new_customers_week)}`} color="#86efac" />
                <KpiRow label="RDV ce mois" value={fmtN(stats.appointments_this_month)} />
                <KpiRow label="Commission ce mois" value={`${fmt(commissionThisMonth)} DT`} color="#fca5a5" />
                <KpiRow label="Revenus ce mois" value={`${fmt(stats.revenue_this_month)} DT`} color="#fde68a" />
                <KpiRow label="RDV en attente" value={fmtN(stats.pending_appointments)} color="#fde68a" />
              </div>
            </div>
          </>
        )}
      </div>
    </AdminLayout>
  )
}