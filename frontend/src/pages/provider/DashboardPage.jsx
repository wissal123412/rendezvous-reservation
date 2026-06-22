import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  Calendar, TrendingUp, Users, Star,
  Clock, CheckCircle, AlertCircle, XCircle,
  Plus, ArrowRight, Receipt, Percent, DollarSign, Info
} from 'lucide-react'
import ProviderLayout from '../../components/layout/ProviderLayout'

const STATUS_CONFIG = {
  confirmed: { label: 'Confirmé',   className: 'bg-blue-500/25 text-blue-300 border border-blue-400/40',   icon: CheckCircle },
  pending:   { label: 'En attente', className: 'bg-amber-500/25 text-amber-300 border border-amber-400/40', icon: AlertCircle },
  cancelled: { label: 'Annulé',     className: 'bg-red-500/25 text-red-300 border border-red-400/40',       icon: XCircle },
  completed: { label: 'Terminé',    className: 'bg-white/15 text-white/85 border border-white/30',          icon: CheckCircle },
}

const fmt = v => parseFloat(v || 0).toLocaleString('fr-TN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function StatCard({ icon: Icon, label, value, sub, iconBg, iconColor }) {
  return (
    <div className="rounded-2xl p-5 transition-all hover:-translate-y-0.5"
      style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs text-white font-medium" style={{ opacity: 0.85 }}>{label}</span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg}`}>
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
      </div>
      <p className="text-2xl font-bold text-white mb-1">{value}</p>
      {sub && <p className="text-xs text-white" style={{ opacity: 0.80 }}>{sub}</p>}
    </div>
  )
}

function AppointmentCard({ appointment }) {
  const status = STATUS_CONFIG[appointment.status] || STATUS_CONFIG.pending
  const StatusIcon = status.icon
  const initials = appointment.customer_name
    ? appointment.customer_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : '??'
  const time = new Date(appointment.start_time).toLocaleTimeString('fr-FR', {
    hour: '2-digit', minute: '2-digit'
  })

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl transition-all"
      style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
      <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-blue-300 shrink-0"
        style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>
        {initials}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white truncate">{appointment.customer_name}</p>
        <p className="text-xs truncate text-white" style={{ opacity: 0.80 }}>
          {appointment.service_name}
          {appointment.staff_name && ` • ${appointment.staff_name}`}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-bold text-white">{time}</p>
        <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${status.className}`}>
          <StatusIcon className="w-3 h-3" />
          {status.label}
        </span>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const [stats, setStats]               = useState(null)
  const [appointments, setAppointments] = useState([])
  const [commission, setCommission]     = useState(null)
  const [loadingStats, setLoadingStats] = useState(true)
  const [loadingAppts, setLoadingAppts] = useState(true)

  const today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  })

  const getAuthHeader = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  })

  useEffect(() => {
    fetchStats()
    fetchTodayAppointments()
    fetchCommission()
  }, [])

  const fetchStats = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/provider/stats', getAuthHeader())
      setStats(res.data)
    } catch {
      toast.error('Erreur chargement des statistiques')
    } finally {
      setLoadingStats(false)
    }
  }

  const fetchTodayAppointments = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/provider/appointments/today', getAuthHeader())
      setAppointments(res.data)
    } catch {
      toast.error('Erreur chargement des rendez-vous')
    } finally {
      setLoadingAppts(false)
    }
  }

  const fetchCommission = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/provider/commission-info', getAuthHeader())
      setCommission(res.data)
    } catch {
      // Silencieux : si pas de commission, on n'affiche juste pas la carte
    }
  }

  const commLabel = commission
    ? (commission.commission_type === 'fixed'
        ? `${fmt(commission.commission_value)} DT par RDV`
        : `${parseFloat(commission.commission_value).toFixed(1)} % par RDV`)
    : ''

  return (
    <ProviderLayout>
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Tableau de bord</h1>
            <p className="text-sm mt-1 capitalize text-white" style={{ opacity: 0.85 }}>{today}</p>
          </div>
          <Link to="/provider/appointments"
            className="flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-blue-500/25">
            <Plus className="w-4 h-4" />
            Nouveau RDV
          </Link>
        </div>

        {/* Stats */}
        {loadingStats ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {[1,2,3,4].map(i => (
              <div key={i} className="rounded-2xl p-5 animate-pulse"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
                <div className="h-3 bg-white/15 rounded w-2/3 mb-4" />
                <div className="h-7 bg-white/15 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCard icon={Calendar} label="RDV aujourd'hui" value={stats?.appointmentsToday ?? 0} iconBg="bg-blue-500/25" iconColor="text-blue-300" />
            <StatCard icon={TrendingUp} label="Revenus du mois" value={`${stats?.revenueMonth?.toLocaleString('fr-TN') ?? 0} DT`} iconBg="bg-emerald-500/25" iconColor="text-emerald-300" />
            <StatCard icon={Users} label="Clients ce mois" value={stats?.clientsMonth ?? 0} iconBg="bg-violet-500/25" iconColor="text-violet-300" />
            <StatCard icon={Star} label="Note moyenne" value={`${stats?.ratingAvg ?? 0} / 5`} sub={`${stats?.ratingTotal ?? 0} avis`} iconBg="bg-amber-500/25" iconColor="text-amber-300" />
          </div>
        )}

        {/* ⭐ CARTE COMMISSION (lecture seule) ⭐ */}
        {commission && (
          <div className="rounded-2xl p-6 mb-8"
            style={{ background: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.30)' }}>
            <div className="flex items-center gap-2 mb-5">
              <Receipt className="w-5 h-5 text-purple-300" />
              <h2 className="text-base font-bold text-white">Ma commission plateforme</h2>
              <span className="ml-auto flex items-center gap-1.5 text-xs px-3 py-1 rounded-full font-bold"
                style={{ background: 'rgba(168,85,247,0.25)', color: '#ddd6fe', border: '1px solid rgba(168,85,247,0.45)' }}>
                {commission.commission_type === 'fixed' ? <DollarSign size={12} /> : <Percent size={12} />}
                {commLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="rounded-xl p-4" style={{ background: 'rgba(16,185,129,0.18)', border: '1px solid rgba(16,185,129,0.35)' }}>
                <p className="text-xs mb-1 font-medium text-white" style={{ opacity: 0.85 }}>Revenus bruts</p>
                <p className="text-xl font-bold" style={{ color: '#86efac' }}>{fmt(commission.total_revenue)} DT</p>
              </div>
              <div className="rounded-xl p-4" style={{ background: 'rgba(239,68,68,0.18)', border: '1px solid rgba(239,68,68,0.35)' }}>
                <p className="text-xs mb-1 font-medium text-white" style={{ opacity: 0.85 }}>Commission prélevée</p>
                <p className="text-xl font-bold" style={{ color: '#fca5a5' }}>{fmt(commission.total_commission)} DT</p>
              </div>
              <div className="rounded-xl p-4" style={{ background: 'rgba(59,130,246,0.18)', border: '1px solid rgba(59,130,246,0.35)' }}>
                <p className="text-xs mb-1 font-medium text-white" style={{ opacity: 0.85 }}>Mes revenus nets</p>
                <p className="text-xl font-bold" style={{ color: '#93c5fd' }}>{fmt(commission.net_revenue)} DT</p>
              </div>
              <div className="rounded-xl p-4" style={{ background: 'rgba(245,158,11,0.18)', border: '1px solid rgba(245,158,11,0.35)' }}>
                <p className="text-xs mb-1 font-medium text-white" style={{ opacity: 0.85 }}>Commission ce mois</p>
                <p className="text-xl font-bold" style={{ color: '#fde68a' }}>{fmt(commission.commission_this_month)} DT</p>
              </div>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-lg"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}>
              <Info className="w-3.5 h-3.5 shrink-0" style={{ color: 'rgba(255,255,255,0.70)' }} />
              <p className="text-xs text-white" style={{ opacity: 0.80 }}>
                Cette commission est définie par l'administrateur de la plateforme et calculée automatiquement sur chaque rendez-vous terminé.
              </p>
            </div>
          </div>
        )}

        {/* RDV du jour */}
        <div className="rounded-2xl p-6"
          style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-400" />
              <h2 className="text-base font-bold text-white">Rendez-vous du jour</h2>
              {appointments.length > 0 && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full text-blue-300"
                  style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>
                  {appointments.length}
                </span>
              )}
            </div>
            <Link to="/provider/appointments"
              className="flex items-center gap-1 text-sm text-blue-400 hover:text-blue-300 font-medium transition-all">
              Voir tous <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingAppts ? (
            <div className="flex flex-col gap-3">
              {[1,2,3].map(i => (
                <div key={i} className="h-16 rounded-xl animate-pulse"
                  style={{ background: 'rgba(255,255,255,0.08)' }} />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 mx-auto mb-3" style={{ color: 'rgba(255,255,255,0.50)' }} />
              <p className="text-sm text-white" style={{ opacity: 0.80 }}>Aucun rendez-vous aujourd'hui</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {appointments.map(appt => (
                <AppointmentCard key={appt.appointment_id} appointment={appt} />
              ))}
            </div>
          )}
        </div>
      </div>
    </ProviderLayout>
  )
}