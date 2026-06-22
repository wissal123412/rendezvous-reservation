import { useState, useEffect } from 'react'
import ProviderLayout from '../../components/layout/ProviderLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Plus, Trash2, X, Check, MapPin, Building2, User, Package, AlertTriangle } from 'lucide-react'

const API        = 'http://localhost:5000/api'
const LABEL      = "block text-sm font-semibold text-white/85 mb-1.5"
const ICON_STYLE = { background: 'rgba(255,255,255,0.10)', borderColor: 'rgba(255,255,255,0.20)' }
const SEL_STYLE  = { background: '#1e2d4a', borderColor: 'rgba(255,255,255,0.20)', color: 'white' }

const fmtDate = (dt) => new Date(dt).toLocaleDateString('fr-FR', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
})

// ─── Onglet Fermetures salon ──────────────────────────────────────────────────
function ClosuresTab() {
  const [locations, setLocations] = useState([])
  const [closures,  setClosures]  = useState([])
  const [loading,   setLoading]   = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({
    location_id: '', date: '', start_time: '',
    end_time: '', reason: '', is_closed: true
  })

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }
  const today   = new Date().toISOString().slice(0, 10)

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [locRes, closureRes] = await Promise.all([
        axios.get(`${API}/locations`, { headers }),
        axios.get(`${API}/availability/closures`, { headers }),
      ])
      setLocations(locRes.data || [])
      setClosures(closureRes.data || [])
    } catch { toast.error('Erreur de chargement') }
    finally  { setLoading(false) }
  }

  const handleCreate = async () => {
    if (!form.location_id) return toast.error('Choisir un site')
    if (!form.date)        return toast.error('Date obligatoire')
    if (!form.is_closed && (!form.start_time || !form.end_time))
      return toast.error('Heures obligatoires pour une fermeture partielle')
    try {
      await axios.post(`${API}/availability/closures`, {
        location_id: form.location_id,
        date:        form.date,
        is_closed:   form.is_closed,
        start_time:  form.is_closed ? null : form.start_time,
        end_time:    form.is_closed ? null : form.end_time,
        reason:      form.reason || null
      }, { headers })
      toast.success('Fermeture enregistree')
      setShowModal(false)
      setForm({ location_id: '', date: '', start_time: '', end_time: '', reason: '', is_closed: true })
      fetchAll()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer cette fermeture ?')) return
    try {
      await axios.delete(`${API}/availability/closures/${id}`, { headers })
      toast.success('Supprimee')
      fetchAll()
    } catch { toast.error('Erreur') }
  }

  const grouped            = locations.map(loc => ({ ...loc, closures: closures.filter(c => c.location_id === loc.location_id).sort((a,b) => new Date(a.date)-new Date(b.date)) }))
  const sitesAvecFermeture = grouped.filter(loc => loc.closures.length > 0)
  const sitesSansFermeture = grouped.filter(loc => loc.closures.length === 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.55)' }}>Jours exceptionnels de fermeture par site</p>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all">
          <Plus size={15} /> Nouvelle fermeture
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2].map(i => <div key={i} className="rounded-2xl animate-pulse h-24" style={{ background: 'rgba(255,255,255,0.08)' }} />)}</div>
      ) : (
        <div className="space-y-4">
          {sitesAvecFermeture.map(loc => (
            <div key={loc.location_id} className="rounded-2xl overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}>
              <div className="flex items-center gap-3 px-5 py-3.5"
                style={{ borderBottom: '1px solid rgba(255,255,255,0.10)', background: 'rgba(255,255,255,0.04)' }}>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(239,68,68,0.20)', border: '1px solid rgba(239,68,68,0.35)' }}>
                  <MapPin className="w-4 h-4 text-red-400" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-white text-sm">{loc.name}</p>
                  {loc.city && <p className="text-xs" style={{ color: 'rgba(255,255,255,0.50)' }}>{loc.city}</p>}
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(239,68,68,0.20)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.35)' }}>
                  {loc.closures.length} fermeture(s)
                </span>
              </div>
              {loc.closures.map((c, i) => (
                <div key={c.closure_id} className="flex items-center gap-4 px-5 py-3 transition-all"
                  style={{ borderTop: i > 0 ? '1px solid rgba(255,255,255,0.07)' : 'none' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <div className="flex-1">
                    <p className="font-medium text-white capitalize text-sm">{fmtDate(c.date)}</p>
                    {c.reason && <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>{c.reason}</p>}
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-semibold shrink-0 ${c.is_closed ? 'bg-red-500/25 text-red-300 border border-red-400/40' : 'bg-amber-500/25 text-amber-300 border border-amber-400/40'}`}>
                    {c.is_closed ? '🔴 Journée entière' : `🟡 ${c.start_time?.slice(0,5)} → ${c.end_time?.slice(0,5)}`}
                  </span>
                  <button onClick={() => handleDelete(c.closure_id)}
                    className="p-1.5 rounded-lg transition-all shrink-0" style={{ color: 'rgba(255,255,255,0.30)' }}
                    onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239,68,68,0.12)' }}
                    onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.30)'; e.currentTarget.style.background = 'transparent' }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          ))}

          {sitesSansFermeture.length > 0 && (
            <div className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(255,255,255,0.12)' }}>
              <p className="text-xs font-semibold mb-3 uppercase tracking-wide" style={{ color: 'rgba(255,255,255,0.35)' }}>Sites ouverts normalement</p>
              <div className="flex flex-wrap gap-2">
                {sitesSansFermeture.map(loc => (
                  <div key={loc.location_id} className="flex items-center gap-2 px-3 py-1.5 rounded-xl"
                    style={{ background: 'rgba(16,185,129,0.10)', border: '1px solid rgba(16,185,129,0.20)' }}>
                    <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-xs text-emerald-300 font-medium">{loc.name}</span>
                    {loc.city && <span className="text-xs" style={{ color: 'rgba(255,255,255,0.40)' }}>{loc.city}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {sitesAvecFermeture.length === 0 && (
            <div className="text-center py-14 rounded-2xl" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
              <Building2 size={40} className="mx-auto mb-3" style={{ color: 'rgba(255,255,255,0.20)' }} />
              <p className="font-medium text-white mb-1">Aucune fermeture prevue</p>
              <p className="text-sm mb-4" style={{ color: 'rgba(255,255,255,0.50)' }}>Tous vos sites sont ouverts normalement</p>
              <button onClick={() => setShowModal(true)}
                className="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all">
                <Plus size={15} /> Ajouter une fermeture
              </button>
            </div>
          )}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="rounded-2xl shadow-2xl p-6 w-full max-w-md" style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-white">Nouvelle fermeture</h2>
              <button onClick={() => setShowModal(false)} style={{ color: 'rgba(255,255,255,0.60)' }}><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className={LABEL}>Site *</label>
                <select value={form.location_id} onChange={e => setForm({ ...form, location_id: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm outline-none" style={SEL_STYLE}>
                  <option value="">Choisir un site...</option>
                  {locations.filter(l => l.status === 'active').map(loc => (
                    <option key={loc.location_id} value={loc.location_id}>{loc.name}{loc.city && ` — ${loc.city}`}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL}>Date *</label>
                <input type="date" value={form.date} min={today}
                  onChange={e => setForm({ ...form, date: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} />
              </div>
              <div>
                <label className={LABEL}>Type de fermeture</label>
                <div className="flex gap-3">
                  <button onClick={() => setForm({ ...form, is_closed: true })}
                    className="flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all"
                    style={form.is_closed
                      ? { background: 'rgba(239,68,68,0.20)', color: '#f87171', borderColor: 'rgba(239,68,68,0.40)' }
                      : { background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.60)', borderColor: 'rgba(255,255,255,0.18)' }}>
                    🔴 Journée entière
                  </button>
                  <button onClick={() => setForm({ ...form, is_closed: false })}
                    className="flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all"
                    style={!form.is_closed
                      ? { background: 'rgba(245,158,11,0.20)', color: '#fbbf24', borderColor: 'rgba(245,158,11,0.40)' }
                      : { background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.60)', borderColor: 'rgba(255,255,255,0.18)' }}>
                    🟡 Partielle
                  </button>
                </div>
              </div>
              {!form.is_closed && (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={LABEL}>De</label><input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
                  <div><label className={LABEL}>À</label><input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
                </div>
              )}
              <div>
                <label className={LABEL}>Raison</label>
                <input type="text" placeholder="Ex: Aïd el-Fitr, Travaux, Conge annuel..."
                  value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/35 outline-none" style={ICON_STYLE} />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowModal(false)}
                className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all"
                style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                Annuler
              </button>
              <button onClick={handleCreate}
                className="flex-1 bg-blue-500 hover:bg-blue-400 text-white rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-all">
                <Check size={15} /> Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Helper : ligne exception réutilisable ────────────────────────────────────
function ExceptionRow({ ex, onDelete }) {
  return (
    <div className="flex items-center gap-4 px-5 py-3 transition-all"
      onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
      <div className="flex-1">
        <p className="font-medium text-white capitalize text-sm">{fmtDate(ex.date)}</p>
        {ex.reason && <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>{ex.reason}</p>}
      </div>
      <span className={`text-xs px-2.5 py-1 rounded-full font-semibold shrink-0 ${ex.is_closed ? 'bg-red-500/20 text-red-300 border border-red-400/30' : 'bg-blue-500/20 text-blue-300 border border-blue-400/30'}`}>
        {ex.is_closed ? '🔴 Journee entiere' : `🔵 ${ex.start_time?.slice(0,5)} → ${ex.end_time?.slice(0,5)}`}
      </span>
      <button onClick={() => onDelete(ex.exception_id)}
        className="p-1.5 rounded-lg transition-all shrink-0" style={{ color: 'rgba(255,255,255,0.30)' }}
        onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239,68,68,0.12)' }}
        onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.30)'; e.currentTarget.style.background = 'transparent' }}>
        <Trash2 size={14} />
      </button>
    </div>
  )
}

// ─── Modal exception générique ────────────────────────────────────────────────
function ExceptionModal({ type, items, onClose, onSave }) {
  // type = 'staff' ou 'resource'
  const [selectedId, setSelectedId] = useState('')
  const [form, setForm] = useState({ date: '', is_closed: true, start_time: '', end_time: '', reason: '' })
  const [saving, setSaving] = useState(false)
  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }
  const today   = new Date().toISOString().slice(0, 10)

  const handleSave = async () => {
    if (!selectedId) return toast.error(type === 'staff' ? 'Choisir un employe' : 'Choisir une ressource')
    if (!form.date)  return toast.error('Date obligatoire')
    if (!form.is_closed && (!form.start_time || !form.end_time))
      return toast.error('Heures obligatoires')
    setSaving(true)
    try {
      await axios.post(`${API}/availability-exceptions`, {
        staff_id:    type === 'staff'    ? selectedId : null,
        resource_id: type === 'resource' ? selectedId : null,
        date:        form.date,
        is_closed:   form.is_closed,
        start_time:  form.is_closed ? null : form.start_time,
        end_time:    form.is_closed ? null : form.end_time,
        reason:      form.reason || null
      }, { headers })
      toast.success('Exception creee — creneaux bloques')
      onSave()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setSaving(false) }
  }

  const label = type === 'staff' ? 'employe' : 'ressource'
  const accentColor = type === 'staff' ? '#60a5fa' : '#c4b5fd'
  const accentBg    = type === 'staff' ? 'rgba(59,130,246,0.20)' : 'rgba(139,92,246,0.20)'
  const accentBorder= type === 'staff' ? 'rgba(59,130,246,0.40)' : 'rgba(139,92,246,0.40)'

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="rounded-2xl shadow-2xl p-6 w-full max-w-md" style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-white">Nouvelle exception</h2>
            <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.50)' }}>Les creneaux seront bloques automatiquement</p>
          </div>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.60)' }}><X size={20} /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className={LABEL}>{type === 'staff' ? 'Employe' : 'Ressource'} *</label>
            <select value={selectedId} onChange={e => setSelectedId(e.target.value)}
              className="w-full border rounded-xl px-3 py-2.5 text-sm outline-none" style={SEL_STYLE}>
              <option value="">Choisir {label === 'employe' ? 'un' : 'une'} {label}...</option>
              {items.filter(i => i.status === 'active').map(i => (
                <option key={i.staff_id || i.resource_id} value={i.staff_id || i.resource_id}>
                  {i.name}{i.role ? ` — ${i.role}` : i.type ? ` — ${i.type}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL}>Date *</label>
            <input type="date" value={form.date} min={today}
              onChange={e => setForm({ ...form, date: e.target.value })}
              className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} />
          </div>
          <div>
            <label className={LABEL}>Type</label>
            <div className="flex gap-3">
              <button onClick={() => setForm({ ...form, is_closed: true })}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all"
                style={form.is_closed
                  ? { background: 'rgba(239,68,68,0.20)', color: '#f87171', borderColor: 'rgba(239,68,68,0.40)' }
                  : { background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.60)', borderColor: 'rgba(255,255,255,0.18)' }}>
                🔴 Journee entiere
              </button>
              <button onClick={() => setForm({ ...form, is_closed: false })}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all"
                style={!form.is_closed
                  ? { background: accentBg, color: accentColor, borderColor: accentBorder }
                  : { background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.60)', borderColor: 'rgba(255,255,255,0.18)' }}>
                🔵 Partielle
              </button>
            </div>
          </div>
          {!form.is_closed && (
            <div className="grid grid-cols-2 gap-3">
              <div><label className={LABEL}>De</label><input type="time" value={form.start_time} onChange={e => setForm({...form, start_time: e.target.value})} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
              <div><label className={LABEL}>A</label><input type="time" value={form.end_time} onChange={e => setForm({...form, end_time: e.target.value})} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
            </div>
          )}
          <div>
            <label className={LABEL}>Raison</label>
            <input type="text"
              placeholder={type === 'staff' ? 'Ex: Conge, Maladie, Formation...' : 'Ex: Panne, Entretien, Nettoyage...'}
              value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })}
              className="w-full border rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/35 outline-none" style={ICON_STYLE} />
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all"
            style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
            Annuler
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 disabled:opacity-40 text-white rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-all"
            style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
            {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check size={15} /> Enregistrer</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Onglet Congés Staff ──────────────────────────────────────────────────────
function StaffExceptionsTab() {
  const [staff,      setStaff]      = useState([])
  const [exceptions, setExceptions] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showModal,  setShowModal]  = useState(false)
  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [sRes, eRes] = await Promise.all([
        axios.get(`${API}/staff`, { headers }),
        axios.get(`${API}/availability-exceptions`, { headers }),
      ])
      setStaff(sRes.data || [])
      setExceptions((eRes.data || []).filter(e => e.staff_id))
    } catch { toast.error('Erreur') }
    finally { setLoading(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer et debloquer les creneaux ?')) return
    try {
      await axios.delete(`${API}/availability-exceptions/${id}`, { headers })
      toast.success('Supprimee — creneaux debloques')
      fetchAll()
    } catch { toast.error('Erreur') }
  }

  const grouped = staff
    .map(s => ({ ...s, exceptions: exceptions.filter(e => e.staff_id === s.staff_id).sort((a,b) => new Date(a.date)-new Date(b.date)) }))
    .filter(s => s.exceptions.length > 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.55)' }}>Absences et conges — creneaux bloques automatiquement</p>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all">
          <Plus size={15} /> Nouveau conge
        </button>
      </div>
      {loading ? (
        <div className="space-y-3">{[1,2].map(i => <div key={i} className="rounded-2xl animate-pulse h-20" style={{ background: 'rgba(255,255,255,0.08)' }} />)}</div>
      ) : grouped.length === 0 ? (
        <div className="text-center py-14 rounded-2xl" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
          <User className="w-10 h-10 mx-auto mb-3" style={{ color: 'rgba(255,255,255,0.20)' }} />
          <p className="font-medium text-white mb-1">Aucun conge enregistre</p>
          <p className="text-sm mb-4" style={{ color: 'rgba(255,255,255,0.45)' }}>Signalez une absence pour bloquer les creneaux</p>
          <button onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all">
            <Plus size={15} /> Ajouter
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(s => (
            <div key={s.staff_id} className="rounded-2xl overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
              <div className="flex items-center gap-3 px-5 py-3"
                style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.04)' }}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-blue-300 shrink-0"
                  style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>
                  {s.name?.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-white text-sm">{s.name}</p>
                  {s.role && <p className="text-xs" style={{ color: 'rgba(255,255,255,0.50)' }}>{s.role}</p>}
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(59,130,246,0.20)', color: '#93c5fd', border: '1px solid rgba(59,130,246,0.30)' }}>
                  {s.exceptions.length} absence(s)
                </span>
              </div>
              {s.exceptions.map((ex, i) => (
                <div key={ex.exception_id} style={{ borderTop: i > 0 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                  <ExceptionRow ex={ex} onDelete={handleDelete} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {showModal && (
        <ExceptionModal type="staff" items={staff}
          onClose={() => setShowModal(false)}
          onSave={() => { setShowModal(false); fetchAll() }} />
      )}
    </div>
  )
}

// ─── Onglet Pannes Ressources ─────────────────────────────────────────────────
function ResourceExceptionsTab() {
  const [resources,  setResources]  = useState([])
  const [exceptions, setExceptions] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showModal,  setShowModal]  = useState(false)
  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [rRes, eRes] = await Promise.all([
        axios.get(`${API}/resources`, { headers }),
        axios.get(`${API}/availability-exceptions`, { headers }),
      ])
      setResources(rRes.data || [])
      setExceptions((eRes.data || []).filter(e => e.resource_id))
    } catch { toast.error('Erreur') }
    finally { setLoading(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer et debloquer les creneaux ?')) return
    try {
      await axios.delete(`${API}/availability-exceptions/${id}`, { headers })
      toast.success('Supprimee — creneaux debloques')
      fetchAll()
    } catch { toast.error('Erreur') }
  }

  const grouped = resources
    .map(r => ({ ...r, exceptions: exceptions.filter(e => e.resource_id === r.resource_id).sort((a,b) => new Date(a.date)-new Date(b.date)) }))
    .filter(r => r.exceptions.length > 0)

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.55)' }}>Pannes et indisponibilites — creneaux bloques automatiquement</p>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all"
          style={{ background: 'linear-gradient(135deg,#8b5cf6,#7c3aed)' }}>
          <Plus size={15} /> Nouvelle panne
        </button>
      </div>
      {loading ? (
        <div className="space-y-3">{[1,2].map(i => <div key={i} className="rounded-2xl animate-pulse h-20" style={{ background: 'rgba(255,255,255,0.08)' }} />)}</div>
      ) : grouped.length === 0 ? (
        <div className="text-center py-14 rounded-2xl" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
          <Package className="w-10 h-10 mx-auto mb-3" style={{ color: 'rgba(255,255,255,0.20)' }} />
          <p className="font-medium text-white mb-1">Aucune panne enregistree</p>
          <p className="text-sm mb-4" style={{ color: 'rgba(255,255,255,0.45)' }}>Signalez une indisponibilite pour bloquer les creneaux</p>
          <button onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={{ background: 'linear-gradient(135deg,#8b5cf6,#7c3aed)' }}>
            <Plus size={15} /> Ajouter
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(r => (
            <div key={r.resource_id} className="rounded-2xl overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
              <div className="flex items-center gap-3 px-5 py-3"
                style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.04)' }}>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'rgba(139,92,246,0.22)', border: '1px solid rgba(139,92,246,0.35)' }}>
                  <Package className="w-4 h-4" style={{ color: '#c4b5fd' }} />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-white text-sm">{r.name}</p>
                  {r.type && <p className="text-xs capitalize" style={{ color: 'rgba(255,255,255,0.50)' }}>{r.type}</p>}
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(139,92,246,0.20)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.30)' }}>
                  {r.exceptions.length} panne(s)
                </span>
              </div>
              {r.exceptions.map((ex, i) => (
                <div key={ex.exception_id} style={{ borderTop: i > 0 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                  <ExceptionRow ex={ex} onDelete={handleDelete} />
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {showModal && (
        <ExceptionModal type="resource" items={resources}
          onClose={() => setShowModal(false)}
          onSave={() => { setShowModal(false); fetchAll() }} />
      )}
    </div>
  )
}

// ─── Page principale avec 2 onglets ──────────────────────────────────────────
export default function AvailabilityPage() {
  const [activeTab, setActiveTab] = useState('closures')

  const TABS = [
    { key: 'closures',    label: '🔴 Fermetures salon' },
    { key: 'staff_ex',   label: '👤 Congés staff' },
    { key: 'resource_ex', label: '🔧 Pannes ressources' },
  ]

  return (
    <ProviderLayout>
      <div className="max-w-4xl mx-auto">

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Disponibilités</h1>
          <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.55)' }}>
            Gérez les fermetures et exceptions — les créneaux sont bloqués automatiquement
          </p>
        </div>

        {/* Onglets */}
        <div className="flex gap-2 p-1 rounded-2xl mb-6"
          style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }}>
          {TABS.map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all text-left"
              style={activeTab === tab.key
                ? { background: 'rgba(59,130,246,0.25)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.40)' }
                : { color: 'rgba(255,255,255,0.55)' }}>
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'closures'    && <ClosuresTab />}
        {activeTab === 'staff_ex'   && <StaffExceptionsTab />}
        {activeTab === 'resource_ex' && <ResourceExceptionsTab />}
      </div>
    </ProviderLayout>
  )
}