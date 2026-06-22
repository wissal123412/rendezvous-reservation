import { useState, useEffect } from 'react'
import AdminLayout from './AdminLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  Building2, Star, ToggleLeft, ToggleRight, Search,
  X, ChevronRight, Percent, DollarSign, Edit3, Check, Receipt
} from 'lucide-react'

const API = 'http://localhost:5000/api'

const TYPE_MAP = {
  hair_salon:     '✂️ Coiffure',
  driving_school: '🚗 Auto-école',
  restaurant:     '🍽️ Restaurant',
  sport:          '💪 Sport',
  gym:            '🏋️ Gym',
  beauty:         '💅 Beauté',
}

const STATUS_STYLE = {
  pending:   { label: 'En attente', bg: 'rgba(245,158,11,0.25)',  color: '#fde68a', border: 'rgba(245,158,11,0.45)' },
  confirmed: { label: 'Confirmé',   bg: 'rgba(59,130,246,0.25)',  color: '#93c5fd', border: 'rgba(59,130,246,0.45)' },
  completed: { label: 'Terminé',    bg: 'rgba(16,185,129,0.25)',  color: '#86efac', border: 'rgba(16,185,129,0.45)' },
  cancelled: { label: 'Annulé',     bg: 'rgba(239,68,68,0.25)',   color: '#fca5a5', border: 'rgba(239,68,68,0.45)' },
}

const fmtDate  = dt => dt ? new Date(dt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const fmtTime  = dt => dt ? new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : ''
const fmtMoney = v  => parseFloat(v || 0).toLocaleString('fr-TN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function MiniStat({ label, value, color = 'text-white', sub }) {
  return (
    <div className="rounded-xl p-3 text-center"
      style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs font-bold" style={{ color }}>{sub}</p>}
      <p className="text-xs mt-0.5 font-medium" style={{ color: '#ffffff' }}>{label}</p>
    </div>
  )
}

function ProviderDetailModal({ providerId, onClose, onUpdate }) {
  const [data, setData]                       = useState(null)
  const [loading, setLoading]                 = useState(true)
  const [editingCommission, setEditingCommission] = useState(false)
  const [commissionForm, setCommissionForm]   = useState({ commission_type: 'percentage', commission_value: 10 })
  const [savingCommission, setSavingCommission] = useState(false)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  const loadDetail = () => {
    setLoading(true)
    axios.get(`${API}/admin/providers/${providerId}/detail`, { headers })
      .then(r => {
        setData(r.data)
        setCommissionForm({
          commission_type: r.data.provider?.commission_type || 'percentage',
          commission_value: parseFloat(r.data.provider?.commission_value || 10)
        })
      })
      .catch(() => toast.error('Erreur de chargement'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadDetail() }, [providerId])

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const handleSaveCommission = async () => {
    if (commissionForm.commission_value < 0) return toast.error('Valeur invalide')
    if (commissionForm.commission_type === 'percentage' && commissionForm.commission_value > 100)
      return toast.error('Le pourcentage ne peut pas dépasser 100%')

    setSavingCommission(true)
    try {
      await axios.patch(`${API}/admin/providers/${providerId}/commission`, commissionForm, { headers })
      toast.success('Commission mise à jour ✓')
      setEditingCommission(false)
      loadDetail()
      if (onUpdate) onUpdate()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur')
    } finally {
      setSavingCommission(false)
    }
  }

  const p  = data?.provider    || {}
  const f  = data?.financials  || {}
  const mr = data?.monthlyRevenue || []
  const sv = data?.services    || []
  const ra = data?.recentAppointments || []

  const maxRev = Math.max(...mr.map(m => parseFloat(m.revenue || 0)), 1)

  const commissionLabel = p.commission_type === 'fixed'
    ? `${fmtMoney(p.commission_value)} DT / RDV`
    : `${parseFloat(p.commission_value || 10).toFixed(2)} % / RDV`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>

      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl"
        style={{
          background: 'linear-gradient(180deg, #3b4f73 0%, #42597f 50%, #3a5075 100%)',
          border: '1px solid rgba(255,255,255,0.25)'
        }}>

        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4"
          style={{
            background: 'rgba(58,80,120,0.98)',
            borderBottom: '1px solid rgba(255,255,255,0.20)',
            backdropFilter: 'blur(20px)'
          }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold"
              style={{ background: 'rgba(96,165,250,0.30)', border: '1px solid rgba(96,165,250,0.50)', color: '#ffffff' }}>
              {p.name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <p className="font-bold text-white text-lg leading-tight">{p.name || '…'}</p>
              <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>
                {TYPE_MAP[p.type] || p.type} {p.address ? `— ${p.address}` : ''}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl transition-all"
            style={{ color: '#ffffff' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="p-6 space-y-6">

            {/* Infos contact */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
                <p className="text-xs mb-1 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>Email</p>
                <p className="text-sm font-semibold text-white truncate">{p.email || '—'}</p>
              </div>
              <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
                <p className="text-xs mb-1 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>Téléphone</p>
                <p className="text-sm font-semibold text-white">{p.phone || '—'}</p>
              </div>
              <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
                <p className="text-xs mb-1 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>Inscrit le</p>
                <p className="text-sm font-semibold text-white">{fmtDate(p.created_at)}</p>
              </div>
            </div>

            {/* CONFIGURATION COMMISSION */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#ffffff' }}>
                  Configuration commission
                </p>
                {!editingCommission && (
                  <button onClick={() => setEditingCommission(true)}
                    className="flex items-center gap-1.5 text-xs font-bold transition-all"
                    style={{ color: '#93c5fd' }}>
                    <Edit3 size={12} /> Modifier
                  </button>
                )}
              </div>

              <div className="rounded-xl p-4"
                style={{ background: 'rgba(168,85,247,0.20)', border: '1px solid rgba(168,85,247,0.45)' }}>
                {!editingCommission ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs mb-1 font-medium" style={{ color: '#ffffff' }}>Type de commission appliqué</p>
                      <p className="text-xl font-bold text-white">{commissionLabel}</p>
                      <p className="text-xs mt-1 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>
                        {p.commission_type === 'fixed' 
                          ? 'Montant prélevé pour chaque RDV terminé' 
                          : 'Pourcentage prélevé sur chaque RDV terminé'}
                      </p>
                    </div>
                    {p.commission_type === 'fixed' 
                      ? <DollarSign className="w-10 h-10" style={{ color: 'rgba(255,255,255,0.60)' }} />
                      : <Percent className="w-10 h-10" style={{ color: 'rgba(255,255,255,0.60)' }} />}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-white mb-2">Type de commission</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => setCommissionForm({ ...commissionForm, commission_type: 'percentage' })}
                          className="py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2"
                          style={commissionForm.commission_type === 'percentage'
                            ? { background: 'rgba(59,130,246,0.40)', color: '#ffffff', border: '1px solid rgba(59,130,246,0.60)' }
                            : { background: 'rgba(255,255,255,0.10)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.20)' }}>
                          <Percent size={14} /> Pourcentage
                        </button>
                        <button onClick={() => setCommissionForm({ ...commissionForm, commission_type: 'fixed' })}
                          className="py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2"
                          style={commissionForm.commission_type === 'fixed'
                            ? { background: 'rgba(16,185,129,0.40)', color: '#ffffff', border: '1px solid rgba(16,185,129,0.60)' }
                            : { background: 'rgba(255,255,255,0.10)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.20)' }}>
                          <DollarSign size={14} /> Montant fixe
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-white mb-2">
                        {commissionForm.commission_type === 'percentage' 
                          ? 'Pourcentage (%) — Ex: 10 pour 10%' 
                          : 'Montant fixe (DT par RDV) — Ex: 5 pour 5 DT'}
                      </label>
                      <input type="number" min="0" step="0.01"
                        max={commissionForm.commission_type === 'percentage' ? 100 : 9999}
                        value={commissionForm.commission_value}
                        onChange={e => setCommissionForm({ ...commissionForm, commission_value: parseFloat(e.target.value) || 0 })}
                        className="w-full rounded-xl px-3 py-2.5 text-sm text-white font-semibold outline-none"
                        style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.30)' }} />
                    </div>

                    <div className="flex gap-2 mt-3">
                      <button onClick={() => setEditingCommission(false)} disabled={savingCommission}
                        className="flex-1 py-2 rounded-xl text-sm font-bold transition-all disabled:opacity-50"
                        style={{ background: 'rgba(255,255,255,0.10)', color: '#ffffff', border: '1px solid rgba(255,255,255,0.20)' }}>
                        Annuler
                      </button>
                      <button onClick={handleSaveCommission} disabled={savingCommission}
                        className="flex-1 disabled:opacity-50 text-white py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
                        style={{ background: '#3b82f6' }}>
                        {savingCommission 
                          ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          : <><Check size={14} /> Enregistrer</>}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Stats RDV */}
            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#ffffff' }}>
                Rendez-vous
              </p>
              <div className="grid grid-cols-5 gap-2">
                <MiniStat label="Total"      value={f.total_appointments || 0} />
                <MiniStat label="Terminés"   value={f.completed || 0}  color="text-emerald-200" />
                <MiniStat label="Confirmés"  value={f.confirmed || 0}  color="text-blue-200" />
                <MiniStat label="En attente" value={f.pending   || 0}  color="text-amber-200" />
                <MiniStat label="Annulés"    value={f.cancelled || 0}  color="text-red-200" />
              </div>
            </div>

            {/* Finances CUMULÉES */}
            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#ffffff' }}>
                Finances cumulées ({commissionLabel})
              </p>
              <div className="grid grid-cols-4 gap-3">
                <div className="rounded-xl p-4" style={{ background: 'rgba(16,185,129,0.20)', border: '1px solid rgba(16,185,129,0.40)' }}>
                  <p className="text-xs mb-1 font-medium" style={{ color: '#ffffff' }}>Revenus bruts</p>
                  <p className="text-xl font-bold" style={{ color: '#86efac' }}>{fmtMoney(f.total_revenue)}</p>
                  <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>DT cumulés</p>
                </div>
                <div className="rounded-xl p-4" style={{ background: 'rgba(239,68,68,0.20)', border: '1px solid rgba(239,68,68,0.40)' }}>
                  <p className="text-xs mb-1 font-medium" style={{ color: '#ffffff' }}>Commission plateforme</p>
                  <p className="text-xl font-bold" style={{ color: '#fca5a5' }}>{fmtMoney(f.total_commission)}</p>
                  <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>DT cumulés</p>
                </div>
                <div className="rounded-xl p-4" style={{ background: 'rgba(59,130,246,0.20)', border: '1px solid rgba(59,130,246,0.40)' }}>
                  <p className="text-xs mb-1 font-medium" style={{ color: '#ffffff' }}>Net prestataire</p>
                  <p className="text-xl font-bold" style={{ color: '#93c5fd' }}>{fmtMoney(f.net_revenue)}</p>
                  <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>DT cumulés</p>
                </div>
                <div className="rounded-xl p-4" style={{ background: 'rgba(168,85,247,0.20)', border: '1px solid rgba(168,85,247,0.40)' }}>
                  <p className="text-xs mb-1 font-medium" style={{ color: '#ffffff' }}>Panier moyen</p>
                  <p className="text-xl font-bold" style={{ color: '#ddd6fe' }}>{fmtMoney(f.avg_order_value)}</p>
                  <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>DT / RDV</p>
                </div>
              </div>
            </div>

            {/* Revenus mensuels */}
            {mr.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#ffffff' }}>
                  Revenus 6 derniers mois
                </p>
                <div className="rounded-xl p-4 space-y-2"
                  style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.18)' }}>
                  {mr.map(m => {
                    const rev = parseFloat(m.revenue || 0)
                    const pct = (rev / maxRev) * 100
                    return (
                      <div key={m.month} className="flex items-center gap-3">
                        <p className="text-xs w-16 shrink-0 font-bold" style={{ color: '#ffffff' }}>
                          {new Date(m.month + '-01').toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' })}
                        </p>
                        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.15)' }}>
                          <div className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #34d399, #10b981)' }} />
                        </div>
                        <p className="text-xs w-20 text-right font-bold shrink-0" style={{ color: '#86efac' }}>
                          {fmtMoney(rev)} DT
                        </p>
                        <p className="text-xs w-20 text-right font-bold shrink-0" style={{ color: '#fca5a5' }}>
                          -{fmtMoney(m.commission)} DT
                        </p>
                        <p className="text-xs w-12 text-right shrink-0 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>
                          {m.appointments} RDV
                        </p>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Services */}
            {sv.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#ffffff' }}>
                  Services ({sv.length})
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {sv.map(s => (
                    <div key={s.service_id} className="rounded-xl p-3 flex items-center justify-between"
                      style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
                      <div>
                        <p className="text-sm font-semibold text-white">{s.name}</p>
                        <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>
                          {s.duration} min — {fmtMoney(s.price)} DT
                        </p>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <p className="text-sm font-bold" style={{ color: '#86efac' }}>{fmtMoney(s.service_revenue)} DT</p>
                        <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>{s.booking_count} resas</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* COMMISSION PAR OPÉRATION */}
            {ra.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Receipt className="w-4 h-4 text-red-200" />
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#ffffff' }}>
                    Commission par opération (20 derniers RDV)
                  </p>
                </div>
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.20)' }}>
                  <table className="w-full text-sm">
                    <thead style={{ background: 'rgba(255,255,255,0.15)' }}>
                      <tr>
                        {['Date', 'Client', 'Service', 'Prix', 'Commission', 'Statut'].map((h, i) => (
                          <th key={i} className={`py-2.5 text-xs font-bold uppercase tracking-wide text-left ${i === 0 ? 'pl-4' : 'px-3'}`}
                            style={{ color: '#ffffff' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ra.map((appt) => {
                        const s = STATUS_STYLE[appt.status] || STATUS_STYLE.pending
                        return (
                          <tr key={appt.appointment_id}
                            style={{ borderTop: '1px solid rgba(255,255,255,0.10)' }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            <td className="pl-4 py-2.5 whitespace-nowrap">
                              <p className="font-semibold text-white">{fmtDate(appt.start_time)}</p>
                              <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>{fmtTime(appt.start_time)}</p>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-white">{appt.customer_name}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap font-medium" style={{ color: '#ffffff' }}>{appt.service_name}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap font-bold" style={{ color: '#86efac' }}>
                              {appt.total_price ? `${fmtMoney(appt.total_price)} DT` : '—'}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap font-bold" style={{ color: '#fca5a5' }}>
                              {appt.status === 'completed' ? `${fmtMoney(appt.commission_amount)} DT` : '—'}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold"
                                style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
                                {s.label}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: 'rgba(239,68,68,0.20)', borderTop: '2px solid rgba(239,68,68,0.50)' }}>
                        <td colSpan={4} className="pl-4 py-3 text-sm font-bold text-white">
                          TOTAL COMMISSION CUMULÉE (toutes opérations)
                        </td>
                        <td className="px-3 py-3 text-base font-bold" style={{ color: '#fca5a5' }}>
                          {fmtMoney(f.total_commission)} DT
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  )
}

// ─── Page principale ─────────────────────────────────────────────────────────
export default function AdminProvidersPage() {
  const [providers, setProviders]     = useState([])
  const [loading, setLoading]         = useState(true)
  const [search, setSearch]           = useState('')
  const [filter, setFilter]           = useState('all')
  const [detailId, setDetailId]       = useState(null)
  const [togglingId, setTogglingId]   = useState(null)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchProviders() }, [])

  const fetchProviders = async () => {
    try {
      const res = await axios.get(`${API}/admin/providers`, { headers })
      setProviders(res.data)
    } catch { toast.error('Erreur de chargement') }
    finally  { setLoading(false) }
  }

  const handleToggle = async (id, currentStatus) => {
    if (togglingId === id) return
    const newStatus  = currentStatus === 'active' ? 'inactive' : 'active'
    const action     = newStatus === 'active' ? 'activé' : 'désactivé'
    setTogglingId(id)
    const toastId = toast.loading(`${newStatus === 'active' ? 'Activation' : 'Désactivation'} en cours…`)
    try {
      await axios.patch(`${API}/admin/providers/${id}/toggle`, { status: newStatus }, { headers })
      toast.success(`Prestataire ${action} avec succès`, { id: toastId })
      setProviders(prev => prev.map(p => p.provider_id === id ? { ...p, status: newStatus } : p))
    } catch {
      toast.error('Erreur lors de la mise à jour', { id: toastId })
    } finally {
      setTogglingId(null)
    }
  }

  const filtered = providers.filter(p => {
    const matchSearch =
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.email?.toLowerCase().includes(search.toLowerCase()) ||
      p.type?.toLowerCase().includes(search.toLowerCase())
    const matchFilter =
      filter === 'all' ||
      (filter === 'active'   && p.status === 'active') ||
      (filter === 'inactive' && p.status !== 'active')
    return matchSearch && matchFilter
  })

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto">

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Prestataires</h1>
            <p className="text-sm mt-1 font-medium" style={{ color: 'rgba(255,255,255,0.90)' }}>
              {providers.length} prestataires inscrits
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1 p-1 rounded-xl"
              style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
              {[
                { key: 'all',      label: 'Tous' },
                { key: 'active',   label: 'Actifs' },
                { key: 'inactive', label: 'Inactifs' },
              ].map(f => (
                <button key={f.key} onClick={() => setFilter(f.key)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={filter === f.key
                    ? { background: 'rgba(96,165,250,0.35)', color: '#ffffff' }
                    : { color: 'rgba(255,255,255,0.85)' }}>
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 rounded-xl px-3 py-2"
              style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
              <Search className="w-3.5 h-3.5 shrink-0" style={{ color: '#ffffff' }} />
              <input type="text" placeholder="Rechercher..."
                value={search} onChange={e => setSearch(e.target.value)}
                className="bg-transparent outline-none text-sm text-white font-medium placeholder-white/60 w-44" />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="rounded-2xl animate-pulse h-24"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 rounded-2xl"
            style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
            <Building2 className="w-12 h-12 mx-auto mb-4" style={{ color: 'rgba(255,255,255,0.50)' }} />
            <p className="font-bold text-white">Aucun prestataire trouvé</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(provider => {
              const commLabel = provider.commission_type === 'fixed'
                ? `${fmtMoney(provider.commission_value)} DT/RDV`
                : `${parseFloat(provider.commission_value || 10).toFixed(1)}%`
              return (
                <div key={provider.provider_id}
                  className="rounded-2xl p-4 flex items-center gap-4 transition-all cursor-pointer"
                  style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)', backdropFilter: 'blur(12px)' }}
                  onClick={() => setDetailId(provider.provider_id)}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.10)'}>

                  <div className="w-11 h-11 rounded-xl flex items-center justify-center text-base font-bold shrink-0"
                    style={{ background: 'rgba(96,165,250,0.30)', border: '1px solid rgba(96,165,250,0.50)', color: '#ffffff' }}>
                    {provider.name?.charAt(0).toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <p className="font-bold text-white">{provider.name}</p>
                      <span className="text-xs px-2 py-0.5 rounded-full font-bold"
                        style={provider.status === 'active'
                          ? { background: 'rgba(16,185,129,0.30)', color: '#86efac', border: '1px solid rgba(16,185,129,0.50)' }
                          : { background: 'rgba(239,68,68,0.30)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.50)' }}>
                        {provider.status === 'active' ? 'Actif' : 'Inactif'}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full font-bold flex items-center gap-1"
                        style={{ background: 'rgba(168,85,247,0.30)', color: '#ddd6fe', border: '1px solid rgba(168,85,247,0.50)' }}>
                        {provider.commission_type === 'fixed' ? <DollarSign size={10} /> : <Percent size={10} />}
                        {commLabel}
                      </span>
                    </div>
                    <p className="text-sm font-medium truncate" style={{ color: 'rgba(255,255,255,0.85)' }}>{provider.email}</p>
                    <p className="text-xs mt-0.5 font-medium" style={{ color: 'rgba(255,255,255,0.75)' }}>
                      {TYPE_MAP[provider.type] || provider.type}
                      {provider.address && ` — ${provider.address}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <div className="text-center">
                      <p className="text-lg font-bold text-white">{provider.total_appointments || 0}</p>
                      <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>RDV</p>
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold" style={{ color: '#86efac' }}>
                        {parseFloat(provider.total_revenue || 0).toLocaleString('fr-TN')}
                      </p>
                      <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>DT brut</p>
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold" style={{ color: '#fca5a5' }}>
                        {parseFloat(provider.total_commission || 0).toLocaleString('fr-TN')}
                      </p>
                      <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.85)' }}>DT comm.</p>
                    </div>
                    {parseFloat(provider.avg_global) > 0 && (
                      <div className="flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                        <span className="text-sm font-bold text-amber-200">
                          {parseFloat(provider.avg_global).toFixed(1)}
                        </span>
                      </div>
                    )}
                    <ChevronRight className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.50)' }} />
                  </div>

                  <button
                    onClick={e => { e.stopPropagation(); handleToggle(provider.provider_id, provider.status) }}
                    disabled={togglingId === provider.provider_id}
                    className="p-2 rounded-xl transition-all shrink-0 disabled:opacity-50"
                    style={{ color: provider.status === 'active' ? '#86efac' : '#fca5a5' }}>
                    {provider.status === 'active' ? <ToggleRight size={26} /> : <ToggleLeft size={26} />}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {detailId && (
        <ProviderDetailModal
          providerId={detailId}
          onClose={() => setDetailId(null)}
          onUpdate={fetchProviders}
        />
      )}
    </AdminLayout>
  )
}