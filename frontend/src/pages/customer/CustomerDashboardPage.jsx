import { useState, useEffect } from 'react'
import CustomerLayout from '../../components/layout/CustomerLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Calendar, Clock, Search, MapPin, Star, Heart, ArrowRight, X, Check, TrendingUp, ChevronRight, Scissors, Car, UtensilsCrossed, Dumbbell, Sparkles, Activity } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

const API = 'http://localhost:5000/api'

const STATUS = {
  pending:   { label: 'En attente', color: '#fbbf24', bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.30)' },
  confirmed: { label: 'Confirmé',   color: '#60a5fa', bg: 'rgba(59,130,246,0.15)', border: 'rgba(59,130,246,0.30)' },
  completed: { label: 'Terminé',    color: '#34d399', bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.30)' },
  cancelled: { label: 'Annulé',     color: '#f87171', bg: 'rgba(239,68,68,0.15)',  border: 'rgba(239,68,68,0.30)'  },
}

// Design épuré — icônes Lucide + dégradés sobres
const TYPE_MAP = {
  hair_salon:     { label: 'Coiffure',    Icon: Scissors,       grad: 'linear-gradient(135deg,#6366f1,#4f46e5)', accent: '#818cf8', light: 'rgba(99,102,241,0.10)'  },
  driving_school: { label: 'Auto-École',  Icon: Car,            grad: 'linear-gradient(135deg,#0ea5e9,#0284c7)', accent: '#38bdf8', light: 'rgba(14,165,233,0.10)'  },
  restaurant:     { label: 'Restaurant',  Icon: UtensilsCrossed,grad: 'linear-gradient(135deg,#f97316,#ea580c)', accent: '#fb923c', light: 'rgba(249,115,22,0.10)'  },
  sport:          { label: 'Sport',       Icon: Activity,       grad: 'linear-gradient(135deg,#10b981,#059669)', accent: '#34d399', light: 'rgba(16,185,129,0.10)'  },
  gym:            { label: 'Gym',         Icon: Dumbbell,       grad: 'linear-gradient(135deg,#8b5cf6,#7c3aed)', accent: '#a78bfa', light: 'rgba(139,92,246,0.10)'  },
  beauty:         { label: 'Beauté',      Icon: Sparkles,       grad: 'linear-gradient(135deg,#ec4899,#db2777)', accent: '#f472b6', light: 'rgba(236,72,153,0.10)'  },
}
const getType = (t) => TYPE_MAP[t] || { label: t?.replace(/_/g,' ') || 'Autre', Icon: Star, grad: 'linear-gradient(135deg,#475569,#334155)', accent: '#94a3b8', light: 'rgba(71,85,105,0.10)' }

const fmtTime  = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const fmtDate  = (dt) => {
  const d = new Date(dt), today = new Date(), tom = new Date()
  today.setHours(0,0,0,0); tom.setDate(today.getDate()+1); tom.setHours(0,0,0,0)
  const day = new Date(d); day.setHours(0,0,0,0)
  if (day.getTime() === today.getTime()) return "Aujourd'hui"
  if (day.getTime() === tom.getTime())   return 'Demain'
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
}

const DIMENSIONS = ['quality','punctuality','communication','professionalism','value_for_money']
const DIM_LABELS  = { quality:'Qualité', punctuality:'Ponctualité', communication:'Communication', professionalism:'Professionnalisme', value_for_money:'Rapport qualité/prix' }

// ── Modal notation ────────────────────────────────────────────────────────────
function RatingModal({ appointment, onClose, onSubmit }) {
  const [scores, setScores] = useState({ score_global:0, quality:0, punctuality:0, communication:0, professionalism:0, value_for_money:0 })
  const [comment, setComment] = useState('')
  const [hovered, setHovered] = useState({})
  const [loading, setLoading] = useState(false)
  const isValid = Object.values(scores).every(v => v >= 1)
  const StarRow = ({ field, size=24 }) => (
    <div className="flex gap-1">
      {[1,2,3,4,5].map(i => (
        <button key={i} type="button"
          onClick={() => setScores(p => ({ ...p, [field]: i }))}
          onMouseEnter={() => setHovered(p => ({ ...p, [field]: i }))}
          onMouseLeave={() => setHovered(p => ({ ...p, [field]: 0 }))}>
          <Star size={size} className={i <= (hovered[field] || scores[field]) ? 'fill-amber-400 text-amber-400' : 'text-white/15 fill-white/5'} />
        </button>
      ))}
    </div>
  )
  const handleSubmit = async () => {
    if (!isValid) return toast.error('Remplissez toutes les notes')
    setLoading(true)
    try { await onSubmit({ ...scores, appointment_id: appointment.appointment_id, comment }); onClose() }
    catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setLoading(false) }
  }
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="rounded-3xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto" style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.18)' }}>
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-white">Laisser un avis</h2>
            <p className="text-sm mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>{appointment.service_name} — {appointment.provider_name}</p>
          </div>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.55)' }}><X size={20} /></button>
        </div>
        {/* Note globale */}
        <div className="rounded-2xl p-4 mb-4" style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.22)' }}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-white">Note globale</p>
            {scores.score_global > 0 && (
              <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(245,158,11,0.25)', color: '#fbbf24' }}>
                {scores.score_global}/5
              </span>
            )}
          </div>
          <StarRow field="score_global" size={32} />
        </div>

        {/* Détail par section */}
        <div className="rounded-2xl p-4 mb-4 space-y-3" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)' }}>
          <p className="text-xs font-semibold mb-2" style={{ color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Details par critere</p>
          {/* Prestataire */}
          <div className="pb-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <p className="text-xs font-semibold mb-2" style={{ color: 'rgba(255,255,255,0.55)' }}>🏢 {appointment.provider_name}</p>
            {['professionalism', 'value_for_money'].map(dim => (
              <div key={dim} className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>{DIM_LABELS[dim]}</span>
                <StarRow field={dim} size={16} />
              </div>
            ))}
          </div>
          {/* Service */}
          <div className="pb-2" style={{ borderBottom: appointment.staff_name ? '1px solid rgba(255,255,255,0.08)' : 'none' }}>
            <p className="text-xs font-semibold mb-2" style={{ color: 'rgba(255,255,255,0.55)' }}>🔧 {appointment.service_name}</p>
            {['quality', 'punctuality'].map(dim => (
              <div key={dim} className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>{DIM_LABELS[dim]}</span>
                <StarRow field={dim} size={16} />
              </div>
            ))}
          </div>
          {/* Staff (si applicable) */}
          {appointment.staff_name && (
            <div>
              <p className="text-xs font-semibold mb-2" style={{ color: 'rgba(255,255,255,0.55)' }}>👤 {appointment.staff_name}</p>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>{DIM_LABELS['communication']}</span>
                <StarRow field="communication" size={16} />
              </div>
            </div>
          )}
          {!appointment.staff_name && (
            <div>
              <p className="text-xs font-semibold mb-2" style={{ color: 'rgba(255,255,255,0.55)' }}>💬 Communication</p>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>{DIM_LABELS['communication']}</span>
                <StarRow field="communication" size={16} />
              </div>
            </div>
          )}
        </div>
        <textarea value={comment} onChange={e => setComment(e.target.value)}
          placeholder="Partagez votre expérience..." rows={3}
          className="w-full border rounded-2xl px-3 py-2.5 text-sm text-white outline-none resize-none placeholder-white/30 mb-5"
          style={{ background: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.15)' }} />
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-2xl py-2.5 text-sm font-semibold transition-all" style={{ border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.75)' }} onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.07)'} onMouseLeave={e => e.currentTarget.style.background='transparent'}>Annuler</button>
          <button onClick={handleSubmit} disabled={loading || !isValid} className="flex-1 rounded-2xl py-2.5 text-sm font-bold text-white disabled:opacity-40 flex items-center justify-center gap-2" style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check size={15} /> Envoyer</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Section titre ─────────────────────────────────────────────────────────────
function SectionTitle({ icon: Icon, iconColor, title, linkTo, linkLabel = 'Voir tout' }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2.5">
        <Icon className="w-4 h-4" style={{ color: iconColor }} />
        <h2 className="text-sm font-bold text-white">{title}</h2>
      </div>
      {linkTo && (
        <Link to={linkTo} className="flex items-center gap-1 text-xs font-medium transition-all" style={{ color: 'rgba(255,255,255,0.45)' }}
          onMouseEnter={e => e.currentTarget.style.color = iconColor}
          onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.45)'}>
          {linkLabel} <ChevronRight className="w-3 h-3" />
        </Link>
      )}
    </div>
  )
}

// ── Card prestataire ──────────────────────────────────────────────────────────
function ProviderCard({ p, onClick }) {
  const tp = getType(p.type)
  const IconComp = tp.Icon
  return (
    <div onClick={onClick}
      className="group shrink-0 flex flex-col rounded-2xl overflow-hidden cursor-pointer transition-all duration-200"
      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)', width: '148px' }}
      onMouseEnter={e => { e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.borderColor=`${tp.accent}50`; e.currentTarget.style.background='rgba(255,255,255,0.09)' }}
      onMouseLeave={e => { e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.borderColor='rgba(255,255,255,0.10)'; e.currentTarget.style.background='rgba(255,255,255,0.06)' }}>
      {/* Zone icône sobre */}
      <div className="h-[72px] flex items-center justify-center relative overflow-hidden" style={{ background: tp.light }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: tp.grad }}>
          <IconComp className="w-5 h-5 text-white" />
        </div>
        {parseFloat(p.avg_global) > 0 && (
          <div className="absolute top-2 right-2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg" style={{ background: 'rgba(0,0,0,0.35)' }}>
            <Star size={9} className="fill-amber-400 text-amber-400" />
            <span className="text-xs font-bold text-amber-400">{parseFloat(p.avg_global).toFixed(1)}</span>
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="text-xs font-bold text-white truncate">{p.name}</p>
        {p.cities && <p className="text-xs mt-0.5 flex items-center gap-0.5 truncate" style={{ color: 'rgba(255,255,255,0.45)' }}><MapPin size={9} />{p.cities}</p>}
        {p.next_slot && (
          <p className="text-xs mt-1.5 font-semibold flex items-center gap-1" style={{ color: '#34d399' }}>
            <Clock size={9} />
            {(() => {
              const d = new Date(p.next_slot), now = new Date(), diff = Math.floor((d-now)/86400000)
              if (diff === 0) return `Auj. ${d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`
              if (diff === 1) return `Dem. ${d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`
              return d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'})
            })()}
          </p>
        )}
      </div>
    </div>
  )
}

// ── Page principale ───────────────────────────────────────────────────────────
export default function CustomerDashboardPage() {
  const [appointments,  setAppointments]  = useState([])
  const [favorites,     setFavorites]     = useState([])
  const [allProviders,  setAllProviders]  = useState([])
  const [loading,       setLoading]       = useState(true)
  const [ratingAppt,    setRatingAppt]    = useState(null)
  const [activeTypeTab, setActiveTypeTab] = useState(null)
  const navigate = useNavigate()

  const user      = JSON.parse(localStorage.getItem('user') || '{}')
  const token     = localStorage.getItem('token')
  const headers   = { Authorization: `Bearer ${token}` }
  const firstName = user?.name?.split(' ')[0] || 'Client'
  const hour      = new Date().getHours()
  const greeting  = hour < 12 ? '☀️ Bonjour' : hour < 18 ? '🌤️ Bon après-midi' : '🌙 Bonsoir'

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      const [a, f, rec] = await Promise.all([
        axios.get(`${API}/customer/appointments`,          { headers }),
        axios.get(`${API}/customer/favorites`,             { headers }),
        axios.get(`${API}/customer/providers?sort=rating`, { headers }),
      ])
      setAppointments(a.data  || [])
      setFavorites(f.data      || [])
      setAllProviders(rec.data || [])
    } catch {} finally { setLoading(false) }
  }

  const handleRemoveFavorite = async (providerId, e) => {
    e.stopPropagation()
    try {
      await axios.delete(`${API}/customer/favorites/${providerId}`, { headers })
      setFavorites(prev => prev.filter(f => f.provider_id !== providerId))
      toast.success('Retiré des favoris')
    } catch { toast.error('Erreur') }
  }

  const handleSubmitRating = async (data) => {
    await axios.post(`${API}/customer/ratings`, data, { headers })
    toast.success('Avis envoyé ✓ Merci !')
    fetchAll()
  }

  const upcoming = appointments
    .filter(a => ['pending','confirmed'].includes(a.status) && new Date(a.start_time) >= new Date())
    .sort((a,b) => new Date(a.start_time) - new Date(b.start_time))

  // Dédupliquer : garder 1 RDV à noter par provider (pas 3 fois le même)
  const canRate = appointments
    .filter(a => a.status === 'completed' && !a.has_rating)
    .reduce((acc, appt) => {
      const key = `${appt.provider_id}-${appt.service_id}`
      if (!acc.find(a => `${a.provider_id}-${a.service_id}` === key)) acc.push(appt)
      return acc
    }, [])

  // ── Prestataires habituels ──
  const providerFrequency = appointments.reduce((acc, a) => {
    if (!a.provider_id) return acc
    if (!acc[a.provider_id]) acc[a.provider_id] = { count: 0, name: a.provider_name, type: a.provider_type, provider_id: a.provider_id }
    acc[a.provider_id].count++
    return acc
  }, {})
  const frequentProviders = Object.values(providerFrequency).sort((a,b) => b.count - a.count).slice(0, 6)

  // ── Groupes par type ──
  const providerGroups = allProviders.reduce((acc, p) => {
    if (!acc[p.type]) acc[p.type] = []
    acc[p.type].push(p)
    return acc
  }, {})
  const groupTypes = Object.keys(providerGroups)
  const activeTab  = activeTypeTab || groupTypes[0] || null

  const stats = [
    { label: 'À venir',    val: upcoming.length,                                       color: '#60a5fa' },
    { label: 'En attente', val: appointments.filter(a=>a.status==='pending').length,   color: '#fbbf24' },
    { label: 'Terminés',   val: appointments.filter(a=>a.status==='completed').length, color: '#34d399' },
    { label: 'Annulés',    val: appointments.filter(a=>a.status==='cancelled').length, color: '#f87171' },
  ]

  return (
    <CustomerLayout>
      <div className="max-w-5xl mx-auto">

        {/* ── HEADER ── */}
        <div className="flex items-center justify-between pt-2 mb-7">
          <div>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>{greeting}</p>
            <h1 className="text-2xl font-black text-white mt-0.5 tracking-tight">{firstName} 👋</h1>
          </div>
          <button onClick={() => navigate('/customer/search')}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:scale-105"
            style={{ background: 'rgba(59,130,246,0.25)', border: '1px solid rgba(59,130,246,0.40)' }}>
            <Search className="w-4 h-4" /> Rechercher
          </button>
        </div>

        {/* ── STATS ── */}
        <div className="grid grid-cols-4 gap-3 mb-7">
          {stats.map(({ label, val, color }) => (
            <div key={label} onClick={() => navigate('/customer/appointments')}
              className="rounded-2xl p-4 cursor-pointer transition-all hover:-translate-y-0.5"
              style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.10)' }}>
              <p className="text-2xl font-black text-white">{val}</p>
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
                <p className="text-xs" style={{ color: 'rgba(255,255,255,0.50)' }}>{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── PRESTATAIRES HABITUELS ── */}
        {frequentProviders.length > 0 && (
          <div className="mb-7">
            <SectionTitle icon={TrendingUp} iconColor="#60a5fa" title="Mes habituels" />
            <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
              {frequentProviders.map(p => {
                const tp = getType(p.type)
                const IconComp = tp.Icon
                return (
                  <div key={p.provider_id}
                    onClick={() => navigate(`/customer/providers/${p.provider_id}`)}
                    className="shrink-0 flex flex-col items-center gap-2 rounded-2xl p-3.5 cursor-pointer transition-all"
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)', minWidth: '82px' }}
                    onMouseEnter={e => { e.currentTarget.style.background = tp.light; e.currentTarget.style.borderColor = `${tp.accent}40`; e.currentTarget.style.transform='translateY(-2px)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.10)'; e.currentTarget.style.transform='translateY(0)' }}>
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: tp.grad }}>
                      <IconComp className="w-5 h-5 text-white" />
                    </div>
                    <p className="text-xs font-semibold text-white text-center truncate w-full">{p.name}</p>
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: 'rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.55)' }}>
                      {p.count}×
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── PRESTATAIRES PAR GROUPE — onglets ── */}
        {!loading && groupTypes.length > 0 && (
          <div className="mb-7">
            <SectionTitle icon={Star} iconColor="#f59e0b" title="Prestataires" linkTo="/customer/search" />

            {/* Onglets */}
            <div className="flex gap-2 mb-4 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
              {groupTypes.map(type => {
                const t = getType(type)
                const IconComp = t.Icon
                const isActive = activeTab === type
                return (
                  <button key={type}
                    onClick={() => setActiveTypeTab(type)}
                    className="shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all"
                    style={isActive
                      ? { background: t.grad, color: 'white', boxShadow: `0 4px 14px ${t.accent}35` }
                      : { background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.10)' }
                    }>
                    <IconComp className="w-3.5 h-3.5" />
                    {t.label}
                    <span className="text-xs px-1.5 py-0.5 rounded-full font-bold"
                      style={{ background: isActive ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.10)', color: isActive ? 'white' : 'rgba(255,255,255,0.45)' }}>
                      {providerGroups[type]?.length}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Grille du groupe actif */}
            {activeTab && providerGroups[activeTab] && (
              <div className="rounded-2xl p-4" style={{ background: getType(activeTab).light, border: `1px solid ${getType(activeTab).accent}20` }}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold" style={{ color: getType(activeTab).accent }}>
                    {providerGroups[activeTab].length} prestataire(s) disponible(s)
                  </p>
                  <button onClick={() => navigate(`/customer/search?type=${activeTab}`)}
                    className="text-xs font-semibold flex items-center gap-1 transition-all"
                    style={{ color: getType(activeTab).accent }}>
                    Voir tout <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
                  {providerGroups[activeTab].map(p => (
                    <ProviderCard key={p.provider_id} p={p}
                      onClick={() => navigate(`/customer/providers/${p.provider_id}`)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── FAVORIS ── */}
        {!loading && favorites.length > 0 && (
          <div className="mb-7">
            <SectionTitle icon={Heart} iconColor="#f87171" title="Mes favoris" linkTo="/customer/favorites" />
            <div className="flex gap-3 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
              {favorites.slice(0,8).map(fav => {
                const t = getType(fav.type)
                const IconComp = t.Icon
                return (
                  <div key={fav.provider_id}
                    onClick={() => navigate(`/customer/providers/${fav.provider_id}`)}
                    className="group relative shrink-0 rounded-2xl overflow-hidden cursor-pointer transition-all"
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)', width: '110px' }}
                    onMouseEnter={e => { e.currentTarget.style.transform='translateY(-3px)'; e.currentTarget.style.borderColor=`${t.accent}50` }}
                    onMouseLeave={e => { e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.borderColor='rgba(255,255,255,0.10)' }}>
                    <button onClick={(e) => handleRemoveFavorite(fav.provider_id, e)}
                      className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all z-10"
                      style={{ background: 'rgba(239,68,68,0.80)' }}>
                      <X size={10} className="text-white" />
                    </button>
                    <div className="h-14 flex items-center justify-center" style={{ background: t.light }}>
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: t.grad }}>
                        <IconComp className="w-4 h-4 text-white" />
                      </div>
                    </div>
                    <div className="p-2.5">
                      <p className="text-xs font-bold text-white truncate">{fav.name}</p>
                      <p className="text-xs mt-0.5" style={{ color: t.accent }}>{t.label}</p>
                      {parseFloat(fav.avg_global) > 0 && (
                        <div className="flex items-center gap-0.5 mt-1">
                          <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                          <span className="text-xs font-bold text-amber-400">{parseFloat(fav.avg_global).toFixed(1)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── À NOTER ── */}
        {canRate.length > 0 && (
          <div className="mb-7">
            <div className="flex items-center gap-2 mb-4">
              <Star className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">A noter</h2>
              <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: 'rgba(245,158,11,0.20)', color: '#fbbf24' }}>
                {canRate.length}
              </span>
            </div>
            <div className="space-y-2">
              {canRate.map(appt => {
                const t = getType(appt.provider_type)
                const IconComp = t.Icon
                return (
                  <div key={appt.appointment_id}
                    className="flex items-center gap-3 rounded-2xl p-3.5"
                    style={{ background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.20)' }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: t.grad }}>
                      <IconComp className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{appt.service_name}</p>
                      <p className="text-xs" style={{ color: 'rgba(255,255,255,0.45)' }}>{appt.provider_name}</p>
                    </div>
                    <button onClick={() => setRatingAppt(appt)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white shrink-0 transition-all hover:scale-105"
                      style={{ background: 'rgba(245,158,11,0.25)', border: '1px solid rgba(245,158,11,0.40)', color: '#fbbf24' }}>
                      <Star size={11} className="fill-amber-400" /> Noter
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* ── RDV À VENIR ── */}
        <div>
          <SectionTitle icon={Calendar} iconColor="#60a5fa" title="Rendez-vous à venir" linkTo="/customer/appointments" linkLabel="Voir tous" />
          {loading ? (
            <div className="space-y-3">{[1,2].map(i => <div key={i} className="rounded-2xl h-20 animate-pulse" style={{ background: 'rgba(255,255,255,0.07)' }} />)}</div>
          ) : upcoming.length === 0 ? (
            <div className="rounded-2xl p-8 text-center" style={{ background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(255,255,255,0.12)' }}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: 'rgba(59,130,246,0.15)' }}>
                <Calendar className="w-6 h-6 text-blue-400" />
              </div>
              <p className="font-semibold text-white text-sm mb-1">Aucun RDV à venir</p>
              <p className="text-xs mb-4" style={{ color: 'rgba(255,255,255,0.40)' }}>Réservez votre prochain rendez-vous</p>
              <button onClick={() => navigate('/customer/search')}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:scale-105"
                style={{ background: 'rgba(59,130,246,0.25)', border: '1px solid rgba(59,130,246,0.40)' }}>
                <Search className="w-3.5 h-3.5" /> Trouver un prestataire
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {upcoming.slice(0,5).map(appt => {
                const s = STATUS[appt.status] || STATUS.pending
                const t = getType(appt.provider_type)
                const IconComp = t.Icon
                return (
                  <div key={appt.appointment_id}
                    className="rounded-2xl p-4 transition-all"
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
                    onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.09)'}
                    onMouseLeave={e => e.currentTarget.style.background='rgba(255,255,255,0.06)'}>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: t.grad }}>
                        <IconComp className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{appt.service_name}</p>
                        <p className="text-xs" style={{ color: t.accent }}>{appt.provider_name}</p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-xs flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.45)' }}>
                            <Calendar className="w-3 h-3" />{fmtDate(appt.start_time)}
                          </span>
                          <span className="text-xs flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.45)' }}>
                            <Clock className="w-3 h-3" />{fmtTime(appt.start_time)}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-xl shrink-0" style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
                        {s.label}
                      </span>
                    </div>
                    {(appt.staff_name || appt.location_name) && (
                      <div className="flex items-center gap-3 mt-2.5 pt-2.5 flex-wrap" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                        {appt.staff_name && (
                          <span className="text-xs flex items-center gap-1.5" style={{ color: 'rgba(255,255,255,0.45)' }}>
                            <div className="w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: 'rgba(59,130,246,0.25)', color: '#93c5fd' }}>{appt.staff_name.charAt(0)}</div>
                            {appt.staff_name}
                          </span>
                        )}
                        {appt.location_name && (
                          <span className="text-xs flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.45)' }}>
                            <MapPin className="w-3 h-3" />{appt.location_name}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

      </div>

      {ratingAppt && (
        <RatingModal appointment={ratingAppt} onClose={() => setRatingAppt(null)} onSubmit={handleSubmitRating} />
      )}
    </CustomerLayout>
  )
}