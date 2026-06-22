import { useState, useEffect } from 'react'
import CustomerLayout from '../../components/layout/CustomerLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Calendar, Clock, MapPin, X, Star, User, Edit3 } from 'lucide-react'
import { Link } from 'react-router-dom'

const API = 'http://localhost:5000/api'

const STATUS = {
  pending:   { label: 'En attente', bg: 'rgba(245,158,11,0.20)',  color: '#fbbf24', border: 'rgba(245,158,11,0.35)' },
  confirmed: { label: 'Confirmé',   bg: 'rgba(59,130,246,0.20)',  color: '#60a5fa', border: 'rgba(59,130,246,0.35)' },
  completed: { label: 'Terminé',    bg: 'rgba(16,185,129,0.20)',  color: '#34d399', border: 'rgba(16,185,129,0.35)' },
  cancelled: { label: 'Annulé',     bg: 'rgba(239,68,68,0.20)',   color: '#f87171', border: 'rgba(239,68,68,0.35)' },
}

const DIMENSIONS = [
  { key: 'quality',         label: 'Qualité' },
  { key: 'punctuality',     label: 'Ponctualité' },
  { key: 'communication',   label: 'Communication' },
  { key: 'professionalism', label: 'Professionnalisme' },
  { key: 'value_for_money', label: 'Rapport qualité/prix' },
]

const DIMENSION_KEYS = DIMENSIONS.map(d => d.key)

const LABELS = ['', 'Très mauvais', 'Mauvais', 'Correct', 'Bien', 'Excellent']

function StarPicker({ value, onChange, size = 28 }) {
  const [hovered, setHovered] = useState(0)
  return (
    <div className="flex gap-1">
      {[1,2,3,4,5].map(i => (
        <button key={i} type="button"
          onClick={() => onChange(i)}
          onMouseEnter={() => setHovered(i)}
          onMouseLeave={() => setHovered(0)}
          className="transition-transform hover:scale-110">
          <Star size={size}
            className={i <= (hovered || value) ? 'text-amber-400 fill-amber-400' : 'text-white/15 fill-white/5'} />
        </button>
      ))}
    </div>
  )
}

// Étoiles en lecture seule (pour le score global calculé)
function StarDisplay({ value, size = 32 }) {
  return (
    <div className="flex gap-1">
      {[1,2,3,4,5].map(i => (
        <Star key={i} size={size}
          className={i <= Math.round(value) ? 'text-amber-400 fill-amber-400' : 'text-white/15 fill-white/5'} />
      ))}
    </div>
  )
}

// ============================================================
// MODAL DE MODIFICATION D'HEURE
// ============================================================
function RescheduleModal({ appointment, onClose, onSubmit }) {
  const [selectedDate, setSelectedDate] = useState('')
  const [slots, setSlots] = useState([])
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loadingSlots, setLoadingSlots] = useState(false)

  const token = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  // Date par défaut = demain
  useEffect(() => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    setSelectedDate(tomorrow.toISOString().split('T')[0])
  }, [])

  // Charger les créneaux quand la date change
  useEffect(() => {
    if (!selectedDate) return
    fetchSlots()
  }, [selectedDate])

  const fetchSlots = async () => {
    try {
      setLoadingSlots(true)
      const res = await axios.get(
        `${API}/customer/appointments/${appointment.appointment_id}/reschedule-slots`,
        { headers, params: { date: selectedDate } }
      )
      setSlots(res.data.slots || [])
      setSelectedSlot(null)
    } catch (err) {
      toast.error('Erreur de chargement des créneaux')
    } finally {
      setLoadingSlots(false)
    }
  }

  const handleSubmit = async () => {
    if (!selectedSlot) {
      toast.error('Veuillez sélectionner un créneau')
      return
    }
    try {
      setLoading(true)
      await onSubmit({
        new_start_time: selectedSlot.start_time,
        new_end_time: selectedSlot.end_time
      })
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  const fmtTime = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { 
    hour: '2-digit', minute: '2-digit' 
  })

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="rounded-2xl shadow-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto"
        style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
        
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-white">Modifier l'heure</h2>
            <p className="text-sm mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
              {appointment.service_name} — {appointment.provider_name}
            </p>
          </div>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.55)' }}>
            <X size={20} />
          </button>
        </div>

        {/* Info actuelle */}
        <div className="rounded-xl p-4 mb-4"
          style={{ background: 'rgba(59,130,246,0.10)', border: '1px solid rgba(59,130,246,0.25)' }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-1"
            style={{ color: 'rgba(96,165,250,0.80)' }}>
            Rendez-vous actuel
          </p>
          <p className="text-sm text-white">
            {new Date(appointment.start_time).toLocaleDateString('fr-FR', { 
              weekday: 'long', day: 'numeric', month: 'long' 
            })}
          </p>
          <p className="text-sm font-bold text-white">
            {fmtTime(appointment.start_time)} → {fmtTime(appointment.end_time)}
          </p>
        </div>

        {/* Sélecteur de date */}
        <div className="mb-4">
          <label className="block text-sm font-semibold mb-2 text-white">
            Nouvelle date
          </label>
          <input 
            type="date" 
            value={selectedDate}
            min={new Date().toISOString().split('T')[0]}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none"
            style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.18)' }}
          />
        </div>

        {/* Créneaux disponibles */}
        <div className="mb-5">
          <label className="block text-sm font-semibold mb-2 text-white">
            Créneaux disponibles
          </label>
          {loadingSlots ? (
            <div className="text-center py-8 text-sm" style={{ color: 'rgba(255,255,255,0.55)' }}>
              Chargement...
            </div>
          ) : slots.length === 0 ? (
            <div className="text-center py-6 rounded-xl text-sm"
              style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.55)' }}>
              Aucun créneau disponible pour cette date
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
              {slots.map((slot) => {
                const isSelected = selectedSlot?.slot_id === slot.slot_id
                return (
                  <button
                    key={slot.slot_id}
                    onClick={() => setSelectedSlot(slot)}
                    className="rounded-lg py-2 px-3 text-xs font-semibold transition-all"
                    style={isSelected
                      ? { background: 'rgba(59,130,246,0.30)', border: '1px solid rgba(59,130,246,0.60)', color: '#93c5fd' }
                      : { background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.75)' }
                    }
                  >
                    {fmtTime(slot.start_time)}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Avertissement si confirmé */}
        {appointment.status === 'confirmed' && (
          <div className="rounded-xl p-3 mb-5 text-xs"
            style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.25)', color: '#fbbf24' }}>
            ⚠️ La modification remettra le rendez-vous en attente de confirmation par le prestataire.
          </div>
        )}

        {/* Boutons */}
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all"
            style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }}>
            Annuler
          </button>
          <button onClick={handleSubmit} disabled={loading || !selectedSlot}
            className="flex-1 bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white rounded-xl py-2.5 text-sm font-bold transition-all">
            {loading ? 'Modification...' : '✓ Modifier'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// MODAL DE NOTATION
// ============================================================
function RatingModal({ appointment, onClose, onSubmit }) {
  const [scores, setScores] = useState({
    score_global: 0,
    quality: 0,
    punctuality: 0,
    communication: 0,
    professionalism: 0,
    value_for_money: 0
  })
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(false)

  // Calcul automatique du score_global à chaque changement de critère
  const setScore = (key, val) => {
    setScores(prev => {
      const updated = { ...prev, [key]: val }

      // Si c'est un critère (pas score_global), recalculer la moyenne
      if (DIMENSION_KEYS.includes(key)) {
        const filled = DIMENSION_KEYS.map(k => updated[k]).filter(v => v >= 1 && v <= 5)
        updated.score_global = filled.length > 0
          ? Math.round((filled.reduce((a, b) => a + b, 0) / filled.length) * 10) / 10
          : 0
      }

      return updated
    })
  }

  // Valide uniquement si tous les critères sont remplis (score_global est calculé auto)
  const isValid = DIMENSION_KEYS.every(k => scores[k] >= 1 && scores[k] <= 5)

  const handleSubmit = async () => {
    if (!isValid) return toast.error('Remplissez toutes les notes')
    try {
      setLoading(true)
      await onSubmit({ ...scores, appointment_id: appointment.appointment_id, comment })
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur')
    } finally {
      setLoading(false)
    }
  }

  // Nombre de critères déjà notés (pour la barre de progression)
  const filledCount = DIMENSION_KEYS.filter(k => scores[k] >= 1).length
  const progressPct = (filledCount / DIMENSION_KEYS.length) * 100

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="rounded-2xl shadow-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto"
        style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>

        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-white">Laisser un avis</h2>
            <p className="text-sm mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
              {appointment.service_name} — {appointment.provider_name}
            </p>
          </div>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.55)' }}>
            <X size={20} />
          </button>
        </div>

        {/* Note globale — calculée automatiquement, lecture seule */}
        <div className="rounded-xl p-4 mb-4"
          style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.25)' }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-white">Note globale</p>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium"
              style={{ background: 'rgba(245,158,11,0.20)', color: '#fbbf24' }}>
              Calculée automatiquement
            </span>
          </div>

          <div className="flex items-center gap-3">
            <StarDisplay value={scores.score_global} size={28} />
            {scores.score_global > 0 ? (
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-amber-400">
                  {scores.score_global.toFixed(1)}
                </span>
                <span className="text-sm text-amber-300 font-medium">
                  {LABELS[Math.round(scores.score_global)]}
                </span>
              </div>
            ) : (
              <span className="text-sm italic" style={{ color: 'rgba(255,255,255,0.35)' }}>
                Notez les critères ci-dessous
              </span>
            )}
          </div>

          {/* Barre de progression des critères */}
          <div className="mt-3">
            <div className="flex justify-between text-xs mb-1" style={{ color: 'rgba(255,255,255,0.45)' }}>
              <span>Critères notés</span>
              <span>{filledCount} / {DIMENSION_KEYS.length}</span>
            </div>
            <div className="w-full rounded-full h-1.5" style={{ background: 'rgba(255,255,255,0.12)' }}>
              <div
                className="h-1.5 rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  background: isValid ? '#34d399' : '#fbbf24'
                }}
              />
            </div>
          </div>
        </div>

        {/* Détail par critère */}
        <div className="rounded-xl p-4 mb-4 space-y-3"
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}>
          <p className="text-sm font-semibold text-white mb-1">Détail par critère</p>
          {DIMENSIONS.map(dim => (
            <div key={dim.key} className="flex items-center justify-between">
              <div className="flex items-center gap-2 w-44 shrink-0">
                <span className="text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                  {dim.label}
                </span>
                {scores[dim.key] > 0 && (
                  <span className="text-xs font-bold" style={{ color: 'rgba(251,191,36,0.80)' }}>
                    {scores[dim.key]}/5
                  </span>
                )}
              </div>
              <StarPicker value={scores[dim.key]} onChange={v => setScore(dim.key, v)} size={20} />
            </div>
          ))}
        </div>

        {/* Commentaire */}
        <div className="mb-5">
          <label className="block text-sm font-semibold mb-1.5 text-white">
            Commentaire <span style={{ color: 'rgba(255,255,255,0.45)' }}>(optionnel)</span>
          </label>
          <textarea value={comment} onChange={e => setComment(e.target.value)}
            placeholder="Partagez votre expérience..." rows={3}
            className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none resize-none placeholder-white/35"
            style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.18)' }} />
        </div>

        {/* Boutons */}
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all"
            style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }}>
            Annuler
          </button>
          <button onClick={handleSubmit} disabled={loading || !isValid}
            className="flex-1 bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white rounded-xl py-2.5 text-sm font-bold transition-all">
            {loading ? 'Envoi...' : '✓ Envoyer'}
          </button>
        </div>
      </div>
    </div>
  )
}

const fmtDate = (dt) => new Date(dt).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const fmtTime = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================
export default function CustomerAppointmentsPage() {
  const [appointments, setAppointments] = useState([])
  const [loading,      setLoading]      = useState(true)
  const [filter,       setFilter]       = useState('all')
  const [ratingAppt,   setRatingAppt]   = useState(null)
  const [rescheduleAppt, setRescheduleAppt] = useState(null)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchAppointments() }, [])

  const fetchAppointments = async () => {
    try {
      const res = await axios.get(`${API}/customer/appointments`, { headers })
      setAppointments(res.data || [])
    } catch { toast.error('Erreur de chargement') }
    finally  { setLoading(false) }
  }

  const handleCancel = async (id) => {
    if (!confirm('Annuler ce rendez-vous ?')) return
    try {
      await axios.patch(`${API}/customer/appointments/${id}/cancel`, {}, { headers })
      toast.success('RDV annulé')
      fetchAppointments()
    } catch { toast.error('Erreur') }
  }

  const handleSubmitRating = async (data) => {
    await axios.post(`${API}/customer/ratings`, data, { headers })
    toast.success('Avis envoyé ✓ Merci !')
    fetchAppointments()
  }

  const handleSubmitReschedule = async (data) => {
    await axios.patch(
      `${API}/customer/appointments/${rescheduleAppt.appointment_id}/reschedule`,
      data,
      { headers }
    )
    toast.success('Rendez-vous modifié ✓')
    fetchAppointments()
  }

  const now = new Date()

  const FILTERS = [
    { key: 'all',       label: 'Tous',        dot: '#94a3b8', match: () => true },
    { key: 'pending',   label: 'En attente',  dot: '#fbbf24', match: (a) => a.status === 'pending' },
    { key: 'confirmed', label: 'Confirmés',   dot: '#60a5fa', match: (a) => a.status === 'confirmed' },
    { key: 'completed', label: 'Terminés',    dot: '#34d399', match: (a) => a.status === 'completed' },
    { key: 'cancelled', label: 'Annulés',     dot: '#f87171', match: (a) => a.status === 'cancelled' },
  ]

  const filtered = appointments.filter(a =>
    FILTERS.find(f => f.key === filter)?.match(a) ?? true
  )

  const counts = Object.fromEntries(
    FILTERS.map(f => [f.key, appointments.filter(f.match).length])
  )

  return (
    <CustomerLayout>
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-6">Mes rendez-vous</h1>

        {/* Filtres */}
        <div className="grid grid-cols-5 gap-2 mb-6">
          {FILTERS.map(f => {
            const isActive = filter === f.key
            const count    = counts[f.key]
            return (
              <button key={f.key} onClick={() => setFilter(f.key)}
                className="flex items-center gap-2 py-2 px-4 rounded-2xl text-xs font-semibold transition-all"
                style={isActive
                  ? { background: 'rgba(59,130,246,0.25)', border: '1px solid rgba(59,130,246,0.50)', color: '#60a5fa' }
                  : { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.60)' }
                }>
                <div className="w-2 h-2 rounded-full" style={{ background: f.dot }} />
                <span>{f.label}</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                  style={{
                    background: isActive ? 'rgba(59,130,246,0.35)' : 'rgba(255,255,255,0.12)',
                    color: isActive ? '#93c5fd' : 'rgba(255,255,255,0.55)'
                  }}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Liste */}
        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="rounded-2xl h-32 animate-pulse"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)' }} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 rounded-2xl"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <Calendar className="w-10 h-10 mx-auto mb-3" style={{ color: 'rgba(255,255,255,0.25)' }} />
            <p className="font-semibold text-white mb-1">
              {filter === 'all' ? 'Aucun rendez-vous' : `Aucun rendez-vous ${FILTERS.find(f=>f.key===filter)?.label.toLowerCase()}`}
            </p>
            {filter === 'all' && (
              <Link to="/customer/search" className="text-blue-400 text-sm hover:text-blue-300 transition-all">
                Réserver maintenant →
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(appt => {
              const s             = STATUS[appt.status] || STATUS.pending
              const canCancel     = ['pending','confirmed'].includes(appt.status) && new Date(appt.start_time) > now
              const canReschedule = canCancel
              const canRate       = appt.status === 'completed' && !appt.has_rating

              return (
                <div key={appt.appointment_id}
                  className="rounded-2xl p-5 transition-all"
                  style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}>

                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                      style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
                      {s.label}
                    </span>
                    <div className="flex gap-2">
                      {canReschedule && (
                        <button onClick={() => setRescheduleAppt(appt)}
                          className="flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-all"
                          style={{ background: 'rgba(59,130,246,0.12)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.25)' }}>
                          <Edit3 size={12} /> Modifier
                        </button>
                      )}
                      {canCancel && (
                        <button onClick={() => handleCancel(appt.appointment_id)}
                          className="flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium transition-all"
                          style={{ background: 'rgba(239,68,68,0.12)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)' }}>
                          <X size={12} /> Annuler
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Service + Provider */}
                  <p className="font-bold text-white text-base">{appt.service_name}</p>
                  <p className="text-sm font-medium text-blue-400 mt-0.5 mb-3">{appt.provider_name}</p>

                  {/* Détails */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span className="capitalize">{fmtDate(appt.start_time)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      {fmtTime(appt.start_time)} → {fmtTime(appt.end_time)}
                    </div>
                    {appt.staff_name && (
                      <div className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                        <User className="w-3.5 h-3.5 shrink-0" />
                        {appt.staff_name}
                      </div>
                    )}
                    {appt.location_name && (
                      <div className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {appt.location_name}{appt.location_city && ` — ${appt.location_city}`}
                      </div>
                    )}
                  </div>

                  {/* Prix */}
                  {appt.total_price && (
                    <div className="flex justify-between items-center mt-4 pt-3"
                      style={{ borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                      <span className="text-sm" style={{ color: 'rgba(255,255,255,0.55)' }}>Montant</span>
                      <span className="font-bold text-emerald-400">{appt.total_price} DT</span>
                    </div>
                  )}

                  {/* Avis */}
                  {canRate && (
                    <button onClick={() => setRatingAppt(appt)}
                      className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all"
                      style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.30)', color: '#fbbf24' }}>
                      <Star size={15} className="fill-amber-400 text-amber-400" />
                      Laisser un avis
                    </button>
                  )}

                  {appt.status === 'completed' && appt.has_rating && (
                    <div className="mt-3 flex items-center justify-center gap-2 text-sm rounded-xl py-2"
                      style={{ background: 'rgba(16,185,129,0.10)', border: '1px solid rgba(16,185,129,0.22)', color: '#34d399' }}>
                      <Star size={14} className="fill-emerald-400 text-emerald-400" />
                      Avis soumis — merci !
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal de modification */}
      {rescheduleAppt && (
        <RescheduleModal appointment={rescheduleAppt}
          onClose={() => setRescheduleAppt(null)}
          onSubmit={handleSubmitReschedule} />
      )}

      {/* Modal d'avis */}
      {ratingAppt && (
        <RatingModal appointment={ratingAppt}
          onClose={() => setRatingAppt(null)}
          onSubmit={handleSubmitRating} />
      )}
    </CustomerLayout>
  )
}