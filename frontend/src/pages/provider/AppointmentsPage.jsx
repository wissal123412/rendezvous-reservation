import { useState, useEffect } from 'react'
import ProviderLayout from '../../components/layout/ProviderLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  Calendar, Check, X, CheckCircle, ChevronDown, ChevronUp, Package
} from 'lucide-react'

const API = 'http://localhost:5000/api'

const STATUS = {
  pending:   { label: 'En attente', bg: 'rgba(245,158,11,0.20)',  color: '#fbbf24', border: 'rgba(245,158,11,0.35)' },
  confirmed: { label: 'Confirmé',   bg: 'rgba(59,130,246,0.20)',  color: '#60a5fa', border: 'rgba(59,130,246,0.35)' },
  completed: { label: 'Terminé',    bg: 'rgba(16,185,129,0.20)',  color: '#34d399', border: 'rgba(16,185,129,0.35)' },
  cancelled: { label: 'Annulé',     bg: 'rgba(239,68,68,0.20)',   color: '#f87171', border: 'rgba(239,68,68,0.35)' },
  no_show:   { label: 'Absent',     bg: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.40)', border: 'rgba(255,255,255,0.15)' },
}

const FILTERS = [
  { key: 'all',       label: 'Tous' },
  { key: 'pending',   label: 'En attente' },
  { key: 'confirmed', label: 'Confirmés' },
  { key: 'completed', label: 'Terminés' },
  { key: 'cancelled', label: 'Annulés' },
]

const fmtTime      = (dt) => dt ? new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'
const fmtDateKey   = (dt) => new Date(dt).toISOString().slice(0, 10)
const fmtDateLabel = (dateKey) => {
  const d     = new Date(dateKey + 'T00:00:00')
  const today = new Date(); today.setHours(0,0,0,0)
  const tom   = new Date(today); tom.setDate(today.getDate() + 1)
  if (d.getTime() === today.getTime()) return { label: "Aujourd'hui", isToday: true }
  if (d.getTime() === tom.getTime())   return { label: "Demain",      isToday: false }
  return {
    label: d.toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }),
    isToday: false
  }
}
const getDuration = (start, end) => {
  if (!start || !end) return '—'
  const diff = Math.round((new Date(end) - new Date(start)) / 60000)
  if (diff < 60) return `${diff} min`
  return `${Math.floor(diff/60)}h${diff%60 > 0 ? diff%60 : ''}`
}

/* ─── DayTable ────────────────────────────────────────────────────── */
function DayTable({ dateKey, appointments, onAction }) {
  const [open, setOpen] = useState(true)
  const { label, isToday } = fmtDateLabel(dateKey)

  const pending   = appointments.filter(a => a.status === 'pending').length
  const confirmed = appointments.filter(a => a.status === 'confirmed').length
  const completed = appointments.filter(a => a.status === 'completed').length
  const totalDT   = appointments
    .filter(a => a.status !== 'cancelled')
    .reduce((s, a) => s + (parseFloat(a.total_price) || 0), 0)

  return (
    <div
      style={{
        borderRadius: '16px',
        overflow: 'hidden',
        background: 'rgba(255,255,255,0.07)',
        border: `1px solid ${isToday ? 'rgba(59,130,246,0.45)' : 'rgba(255,255,255,0.13)'}`,
      }}
    >
      {/* ── header row ── */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 20px',
          background: isToday ? 'rgba(59,130,246,0.18)' : 'rgba(255,255,255,0.05)',
          border: 'none',
          cursor: 'pointer',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* dot */}
          <span style={{
            width: 10, height: 10, borderRadius: '50%', flexShrink: 0,
            background: isToday ? '#60a5fa' : 'rgba(255,255,255,0.30)',
          }} />

          {/* date label */}
          <span style={{
            fontWeight: 700,
            fontSize: 15,
            color: isToday ? '#93c5fd' : '#ffffff',
            textTransform: 'capitalize',
          }}>
            {label}
          </span>

          {/* total RDV */}
          <Pill bg="rgba(255,255,255,0.10)" color="rgba(255,255,255,0.65)" border="rgba(255,255,255,0.18)">
            {appointments.length} RDV
          </Pill>

          {pending   > 0 && <Pill bg="rgba(245,158,11,0.20)"  color="#fbbf24" border="rgba(245,158,11,0.35)">{pending} en attente</Pill>}
          {confirmed > 0 && <Pill bg="rgba(59,130,246,0.20)"  color="#60a5fa" border="rgba(59,130,246,0.35)">{confirmed} confirmés</Pill>}
          {completed > 0 && <Pill bg="rgba(16,185,129,0.20)"  color="#34d399" border="rgba(16,185,129,0.35)">{completed} terminés</Pill>}
          {totalDT   > 0 && (
            <Pill bg="rgba(16,185,129,0.15)" color="#6ee7b7" border="rgba(16,185,129,0.25)">
              {totalDT.toFixed(2)} DT
            </Pill>
          )}
        </div>

        {open
          ? <ChevronUp  size={16} style={{ color: 'rgba(255,255,255,0.40)', flexShrink: 0 }} />
          : <ChevronDown size={16} style={{ color: 'rgba(255,255,255,0.40)', flexShrink: 0 }} />}
      </button>

      {/* ── table ── */}
      {open && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
              <tr>
                {['Heure','Staff / Ressource','Service','Client','Durée','Prix','Site','Statut','Actions'].map((h, i) => (
                  <th
                    key={h}
                    style={{
                      padding: '10px 14px',
                      textAlign: i === 8 ? 'center' : 'left',
                      paddingLeft: i === 0 ? 20 : 14,
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      color: 'rgba(255,255,255,0.40)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {appointments.map((appt, i) => {
                const st = STATUS[appt.status] || STATUS.pending
                const initials = appt.staff_name
                  ? appt.staff_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                  : '?'
                const isLast = i === appointments.length - 1

                return (
                  <tr
                    key={appt.appointment_id}
                    style={{ borderBottom: isLast ? 'none' : '1px solid rgba(255,255,255,0.07)' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    {/* Heure */}
                    <td style={{ paddingLeft: 20, paddingTop: 14, paddingBottom: 14, paddingRight: 14, verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 700, color: '#ffffff', fontSize: 14 }}>{fmtTime(appt.start_time)}</div>
                      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.38)', marginTop: 2 }}>{fmtTime(appt.end_time)}</div>
                    </td>

                    {/* Staff + Ressource */}
                    <td style={{ padding: '14px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {appt.staff_name && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {/* Avatar initiales */}
                            <div style={{
                              width: 30, height: 30, borderRadius: '50%',
                              background: 'rgba(59,130,246,0.22)',
                              border: '1px solid rgba(59,130,246,0.40)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 11, fontWeight: 700, color: '#93c5fd',
                              flexShrink: 0,
                            }}>
                              {initials}
                            </div>
                            <span style={{ color: '#ffffff', fontWeight: 500, whiteSpace: 'nowrap', fontSize: 13 }}>
                              {appt.staff_name}
                            </span>
                          </div>
                        )}

                        {appt.resource_name && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {/* Icône ressource */}
                            <div style={{
                              width: 30, height: 30, borderRadius: 8,
                              background: 'rgba(168,85,247,0.22)',
                              border: '1px solid rgba(168,85,247,0.40)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              flexShrink: 0,
                            }}>
                              <Package size={14} style={{ color: '#c4b5fd' }} />
                            </div>
                            <span style={{ color: 'rgba(255,255,255,0.82)', fontSize: 13, whiteSpace: 'nowrap' }}>
                              {appt.resource_name}
                            </span>
                          </div>
                        )}

                        {!appt.staff_name && !appt.resource_name && (
                          <span style={{ color: '#ffffff' }}>—</span>
                        )}
                      </div>
                    </td>

                    {/* Service */}
                    <td style={{ padding: '14px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      <span style={{ color: 'rgba(255,255,255,0.85)', fontWeight: 500, fontSize: 13 }}>
                        {appt.service_name || '—'}
                      </span>
                    </td>

                    {/* Client */}
                    <td style={{ padding: '14px', verticalAlign: 'top' }}>
                      <div style={{ color: '#ffffff', fontWeight: 500, whiteSpace: 'nowrap', fontSize: 13 }}>
                        {appt.customer_name || '—'}
                      </div>
                      {appt.customer_phone && (
                        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.38)', marginTop: 2 }}>
                          {appt.customer_phone}
                        </div>
                      )}
                    </td>

                    {/* Durée */}
                    <td style={{ padding: '14px', verticalAlign: 'top', whiteSpace: 'nowrap', color: 'rgba(255,255,255,0.60)', fontSize: 13 }}>
                      {getDuration(appt.start_time, appt.end_time)}
                    </td>

                    {/* Prix */}
                    <td style={{ padding: '14px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      {parseFloat(appt.total_price) > 0
                        ? <span style={{ color: '#34d399', fontWeight: 600, fontSize: 13 }}>{appt.total_price} DT</span>
                        : <span style={{ color: '#fb923c', fontSize: 12, fontWeight: 500 }}>Conso.</span>
                      }
                    </td>

                    {/* Site */}
                    <td style={{ padding: '14px', verticalAlign: 'top', whiteSpace: 'nowrap', color: 'rgba(255,255,255,0.50)', fontSize: 13 }}>
                      {appt.location_name || '—'}
                    </td>

                    {/* Statut */}
                    <td style={{ padding: '14px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                      <span style={{
                        padding: '4px 12px',
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 600,
                        background: st.bg,
                        color: st.color,
                        border: `1px solid ${st.border}`,
                      }}>
                        {st.label}
                      </span>
                    </td>

                    {/* Actions */}
                    <td style={{ padding: '14px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        {appt.status === 'pending' && (
                          <ActionBtn
                            onClick={() => onAction(appt.appointment_id, 'confirm')}
                            title="Confirmer"
                            bg="rgba(59,130,246,0.20)" color="#60a5fa" border="rgba(59,130,246,0.35)"
                            hoverBg="rgba(59,130,246,0.40)"
                          >
                            <Check size={14} />
                          </ActionBtn>
                        )}
                        {appt.status === 'confirmed' && new Date(appt.start_time) < new Date() && (
                          <ActionBtn
                            onClick={() => onAction(appt.appointment_id, 'complete')}
                            title="Terminer"
                            bg="rgba(16,185,129,0.20)" color="#34d399" border="rgba(16,185,129,0.35)"
                            hoverBg="rgba(16,185,129,0.40)"
                          >
                            <CheckCircle size={14} />
                          </ActionBtn>
                        )}
                        {['pending', 'confirmed'].includes(appt.status) && (
                          <ActionBtn
                            onClick={() => onAction(appt.appointment_id, 'cancel')}
                            title="Annuler"
                            bg="rgba(239,68,68,0.20)" color="#f87171" border="rgba(239,68,68,0.35)"
                            hoverBg="rgba(239,68,68,0.40)"
                          >
                            <X size={14} />
                          </ActionBtn>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/* ─── Helpers ─────────────────────────────────────────────────────── */
function Pill({ bg, color, border, children }) {
  return (
    <span style={{
      fontSize: 12, fontWeight: 500,
      padding: '3px 10px', borderRadius: 999,
      background: bg, color, border: `1px solid ${border}`,
    }}>
      {children}
    </span>
  )
}

function ActionBtn({ onClick, title, bg, color, border, hoverBg, children }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      onClick={onClick}
      title={title}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: '6px',
        borderRadius: 8,
        background: hovered ? hoverBg : bg,
        color,
        border: `1px solid ${border}`,
        cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.15s',
      }}
    >
      {children}
    </button>
  )
}

/* ─── Page principale ─────────────────────────────────────────────── */
export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading]           = useState(true)
  const [filter, setFilter]             = useState('all')

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchAppointments() }, [filter])

  const fetchAppointments = async () => {
    try {
      setLoading(true)
      const url = filter === 'all'
        ? `${API}/appointments`
        : `${API}/appointments?status=${filter}`
      const res = await axios.get(url, { headers })
      setAppointments(res.data.appointments || res.data || [])
    } catch {
      toast.error('Erreur de chargement')
    } finally {
      setLoading(false)
    }
  }

  const handleAction = async (id, action) => {
    const labels = { confirm: 'confirmer', cancel: 'annuler', complete: 'terminer' }
    if (!window.confirm(`Voulez-vous ${labels[action]} ce RDV ?`)) return
    try {
      await axios.patch(`${API}/appointments/${id}/${action}`, {}, { headers })
      toast.success('Mise à jour effectuée')
      fetchAppointments()
    } catch {
      toast.error('Erreur lors de la mise à jour')
    }
  }

  const now = new Date()

  const visibleAppointments = appointments.filter(appt => {
    if (appt.status === 'pending' && new Date(appt.start_time) < now) return false
    return true
  })

  const stats = {
    pending:   visibleAppointments.filter(a => a.status === 'pending').length,
    confirmed: visibleAppointments.filter(a => a.status === 'confirmed').length,
    completed: visibleAppointments.filter(a => a.status === 'completed').length,
    cancelled: visibleAppointments.filter(a => a.status === 'cancelled').length,
  }

  const grouped = visibleAppointments.reduce((acc, appt) => {
    const key = fmtDateKey(appt.start_time)
    if (!acc[key]) acc[key] = []
    acc[key].push(appt)
    return acc
  }, {})

  const sortedDays = Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a))

  const STAT_CARDS = [
    { label: 'En attente', count: stats.pending,   bg: 'rgba(245,158,11,0.15)',  color: '#fbbf24', border: 'rgba(245,158,11,0.30)' },
    { label: 'Confirmés',  count: stats.confirmed, bg: 'rgba(59,130,246,0.15)',  color: '#60a5fa', border: 'rgba(59,130,246,0.30)' },
    { label: 'Terminés',   count: stats.completed, bg: 'rgba(16,185,129,0.15)',  color: '#34d399', border: 'rgba(16,185,129,0.30)' },
    { label: 'Annulés',    count: stats.cancelled, bg: 'rgba(239,68,68,0.15)',   color: '#f87171', border: 'rgba(239,68,68,0.30)'  },
  ]

  return (
    <ProviderLayout>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>

        {/* ── Header ── */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 24, fontWeight: 700, color: '#ffffff', margin: 0 }}>
              Rendez-vous
            </h1>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.50)', marginTop: 4 }}>
              {visibleAppointments.length} RDV trouvés
            </p>
          </div>
        </div>

        {/* ── Stat cards ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
          {STAT_CARDS.map(s => (
            <div
              key={s.label}
              style={{
                borderRadius: 14,
                padding: '16px 12px',
                textAlign: 'center',
                background: s.bg,
                border: `1px solid ${s.border}`,
              }}
            >
              <div style={{ fontSize: 28, fontWeight: 700, color: s.color, lineHeight: 1 }}>
                {s.count}
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 6 }}>
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* ── Filtres ── */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
          {FILTERS.map(f => {
            const active = filter === f.key
            return (
              <FilterBtn
                key={f.key}
                active={active}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </FilterBtn>
            )
          })}
        </div>

        {/* ── Contenu ── */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[1, 2].map(i => (
              <div
                key={i}
                style={{
                  borderRadius: 16,
                  height: 120,
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.13)',
                  animation: 'pulse 1.5s infinite',
                }}
              />
            ))}
          </div>
        ) : visibleAppointments.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '60px 20px',
            borderRadius: 16,
            background: 'rgba(255,255,255,0.07)',
            border: '1px solid rgba(255,255,255,0.13)',
          }}>
            <Calendar size={44} style={{ color: 'rgba(255,255,255,0.22)', marginBottom: 16 }} />
            <p style={{ fontWeight: 600, color: '#ffffff', marginBottom: 6 }}>Aucun rendez-vous</p>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.42)' }}>
              Les réservations clients apparaîtront ici
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {sortedDays.map(dateKey => (
              <DayTable
                key={dateKey}
                dateKey={dateKey}
                appointments={grouped[dateKey].sort(
                  (a, b) => new Date(a.start_time) - new Date(b.start_time)
                )}
                onAction={handleAction}
              />
            ))}
          </div>
        )}
      </div>
    </ProviderLayout>
  )
}

function FilterBtn({ active, onClick, children }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        padding: '7px 18px',
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 500,
        cursor: 'pointer',
        border: active ? 'none' : '1px solid rgba(255,255,255,0.15)',
        background: active
          ? '#3b82f6'
          : hovered
          ? 'rgba(255,255,255,0.12)'
          : 'rgba(255,255,255,0.07)',
        color: active ? '#ffffff' : 'rgba(255,255,255,0.65)',
        transition: 'background 0.15s',
      }}
    >
      {children}
    </button>
  )
}