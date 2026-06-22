import { useState, useEffect, useCallback } from 'react'
import ProviderLayout from '../../components/layout/ProviderLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, Package, CheckCircle, XCircle, MapPin, CalendarOff, ChevronDown, ChevronUp, X, Check } from 'lucide-react'

const API = 'http://localhost:5000/api'

const RESOURCE_TYPES = [
  { value: 'vehicle',   label: `🚗 Vehicule (Auto-ecole)` },
  
  { value: 'room',      label: '🏠 Salle (Sport / Gym)' },
  { value: 'table',     label: '🍽️ Table (Restaurant)' },
  { value: 'equipment', label: '🔧 Equipement sportif' },
  { value: 'other',     label: '📦 Autre' },
]


// ─── Section Exceptions d'une Resource ───────────────────────────────────────
// ─── Section Exceptions Resource — lecture seule ─────────────────────────────
function ResourceExceptionSection({ resourceId }) {
  const [exceptions, setExceptions] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [expanded,   setExpanded]   = useState(false)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  const fetchExceptions = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/availability-exceptions?resource_id=${resourceId}`, { headers })
      setExceptions(res.data || [])
    } catch {}
    finally { setLoading(false) }
  }, [resourceId])

  useEffect(() => { fetchExceptions() }, [fetchExceptions])

  const fmtDate = (dt) => new Date(dt).toLocaleDateString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  })

  if (loading || exceptions.length === 0) return null

  return (
    <div className="rounded-xl overflow-hidden mt-2"
      style={{ background: 'rgba(59,130,246,0.07)', border: '1px solid rgba(59,130,246,0.22)' }}>
      <div className="flex items-center gap-3 px-4 py-2.5 cursor-pointer"
        onClick={() => setExpanded(e => !e)}
        style={{ borderBottom: expanded ? '1px solid rgba(59,130,246,0.18)' : 'none' }}>
        <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: 'rgba(59,130,246,0.20)', border: '1px solid rgba(59,130,246,0.35)' }}>
          <CalendarOff className="w-3 h-3 text-blue-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-white">
            Indisponibilites planifiees
            <span className="ml-2 px-1.5 py-0.5 rounded-full text-xs font-normal"
              style={{ background: 'rgba(59,130,246,0.20)', color: '#93c5fd' }}>
              {exceptions.length}
            </span>
          </p>
        </div>
        <span className="text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>
          Gerer dans Disponibilites
        </span>
        {expanded
          ? <ChevronUp className="w-3.5 h-3.5 shrink-0" style={{ color: 'rgba(255,255,255,0.40)' }} />
          : <ChevronDown className="w-3.5 h-3.5 shrink-0" style={{ color: 'rgba(255,255,255,0.40)' }} />
        }
      </div>
      {expanded && (
        <div className="p-3 space-y-2">
          {exceptions.map(ex => (
            <div key={ex.exception_id}
              className="flex items-center gap-3 px-3 py-2 rounded-xl"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-white capitalize">{fmtDate(ex.date)}</p>
                {ex.reason && <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.50)' }}>{ex.reason}</p>}
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                ex.is_closed
                  ? 'bg-red-500/20 text-red-300 border border-red-400/30'
                  : 'bg-blue-500/20 text-blue-300 border border-blue-400/30'
              }`}>
                {ex.is_closed ? '🔴 Journee' : `🔵 ${ex.start_time?.slice(0,5)}→${ex.end_time?.slice(0,5)}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


export default function ResourcesPage() {
  const [resources, setResources] = useState([])
  const [locations, setLocations] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing,   setEditing]   = useState(null)
  const [form,      setForm]      = useState({ name: '', type: '', capacity: 1, location_id: '', status: 'active' })
  const [saving,    setSaving]    = useState(false)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      const [rRes, lRes] = await Promise.all([
        axios.get(`${API}/resources`, { headers }),
        axios.get(`${API}/locations`, { headers }),
      ])
      setResources(rRes.data || [])
      setLocations(lRes.data || [])
    } catch { toast.error('Erreur de chargement') }
    finally { setLoading(false) }
  }

  const openAdd = (locationId = '') => {
    setEditing(null)
    setForm({ name: '', type: '', capacity: 1, location_id: locationId || locations[0]?.location_id || '', status: 'active' })
    setShowModal(true)
  }

  const openEdit = (r) => {
    setEditing(r)
    setForm({ name: r.name, type: r.type, capacity: r.capacity, location_id: r.location_id, status: r.status })
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.name || !form.location_id) return toast.error('Nom et localisation obligatoires')
    setSaving(true)
    try {
      if (editing) {
        await axios.put(`${API}/resources/${editing.resource_id}`, form, { headers })
        toast.success('Ressource modifiee')
      } else {
        await axios.post(`${API}/resources`, form, { headers })
        toast.success('Ressource ajoutee')
      }
      setShowModal(false)
      fetchAll()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cette ressource ?')) return
    try {
      await axios.delete(`${API}/resources/${id}`, { headers })
      toast.success('Ressource supprimee')
      fetchAll()
    } catch { toast.error('Erreur suppression') }
  }

  const toggleStatus = async (r) => {
    try {
      await axios.put(`${API}/resources/${r.resource_id}`, { ...r, status: r.status === 'active' ? 'inactive' : 'active' }, { headers })
      fetchAll()
    } catch { toast.error('Erreur') }
  }

  const getTypeLabel = (type) => RESOURCE_TYPES.find(t => t.value === type)?.label || type

  // Grouper les resources par localisation
  const grouped = locations.map(loc => ({
    location: loc,
    resources: resources.filter(r => r.location_id === loc.location_id)
  }))

  return (
    <ProviderLayout>
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Ressources</h1>
            <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.65)' }}>
              {resources.filter(r => r.status === 'active').length} ressource(s) active(s) — {locations.length} site(s)
            </p>
          </div>
          <button onClick={() => openAdd()}
            className="flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={{ boxShadow: '0 4px 12px rgba(59,130,246,0.30)' }}>
            <Plus className="w-4 h-4" /> Ajouter une ressource
          </button>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1,2].map(i => <div key={i} className="rounded-2xl animate-pulse h-40" style={{ background: 'rgba(255,255,255,0.08)' }} />)}
          </div>
        ) : (
          <div className="space-y-6">
            {grouped.map(({ location, resources: locResources }) => (
              <div key={location.location_id} className="rounded-2xl overflow-hidden"
                style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>

                {/* Header localisation */}
                <div className="flex items-center justify-between px-5 py-4"
                  style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.10)' }}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center"
                      style={{ background: 'rgba(59,130,246,0.20)', border: '1px solid rgba(59,130,246,0.35)' }}>
                      <MapPin className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                      <p className="font-bold text-white">{location.name}</p>
                      {location.city && <p className="text-xs" style={{ color: 'rgba(255,255,255,0.50)' }}>{location.city}</p>}
                    </div>
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-medium"
                      style={{ background: 'rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.65)', border: '1px solid rgba(255,255,255,0.18)' }}>
                      {locResources.length} ressource(s)
                    </span>
                  </div>
                  <button onClick={() => openAdd(location.location_id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                    style={{ background: 'rgba(59,130,246,0.20)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.35)' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.35)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(59,130,246,0.20)'}>
                    <Plus className="w-3 h-3" /> Ajouter
                  </button>
                </div>

                {/* Resources de ce site */}
                {locResources.length === 0 ? (
                  <div className="px-5 py-6 text-center">
                    <Package className="w-8 h-8 mx-auto mb-2" style={{ color: 'rgba(255,255,255,0.20)' }} />
                    <p className="text-sm" style={{ color: 'rgba(255,255,255,0.40)' }}>
                      Aucune ressource pour ce site —{' '}
                      <button onClick={() => openAdd(location.location_id)} className="underline text-blue-400">Ajouter</button>
                    </p>
                  </div>
                ) : (
                  <div>
                    {/* Entête tableau */}
                    <div className="grid grid-cols-5 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide"
                      style={{ color: 'rgba(255,255,255,0.40)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                      <span>Nom</span>
                      <span>Type</span>
                      <span>Capacite</span>
                      <span>Statut</span>
                      <span className="text-right">Actions</span>
                    </div>
                    {locResources.map((r, i) => (
                      <div key={r.resource_id}
                        style={{ borderTop: i > 0 ? '1px solid rgba(255,255,255,0.06)' : 'none' }}>
                      <div
                        className="grid grid-cols-5 px-5 py-3.5 items-center transition-all"
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>

                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                            style={{ background: 'rgba(139,92,246,0.20)', border: '1px solid rgba(139,92,246,0.30)' }}>
                            <Package className="w-3.5 h-3.5" style={{ color: '#c4b5fd' }} />
                          </div>
                          <p className="text-sm font-semibold text-white">{r.name}</p>
                        </div>

                        <p className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>
                          {getTypeLabel(r.type)}
                        </p>

                        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                          {r.capacity} place{r.capacity > 1 ? 's' : ''}
                        </p>

                        <div>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            r.status === 'active'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                              : 'bg-red-500/20 text-red-300 border border-red-400/30'
                          }`}>
                            {r.status === 'active' ? 'Active' : 'Inactive'}
                          </span>
                        </div>

                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => toggleStatus(r)} title={r.status === 'active' ? 'Desactiver' : 'Activer'}
                            className="p-1.5 rounded-lg transition-all"
                            style={{ color: r.status === 'active' ? '#34d399' : 'rgba(255,255,255,0.35)' }}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            {r.status === 'active' ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                          </button>
                          <button onClick={() => openEdit(r)}
                            className="p-1.5 rounded-lg transition-all text-blue-400"
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.15)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(r.resource_id)}
                            className="p-1.5 rounded-lg transition-all text-red-400"
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.15)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      {/* Exceptions de cette resource */}
                      <div className="px-5 pb-3">
                        <ResourceExceptionSection resourceId={r.resource_id} />
                      </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="rounded-2xl w-full max-w-md p-6"
            style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
            <h2 className="text-lg font-bold text-white mb-5">
              {editing ? 'Modifier la ressource' : 'Ajouter une ressource'}
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-white/85">Nom *</label>
                <input value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                  placeholder="Nom du Resource"
                  className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.18)' }} />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-white/85">Type</label>
                <select value={form.type} onChange={e => setForm({...form, type: e.target.value})}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  style={{ background: '#1e2d4a', borderColor: 'rgba(255,255,255,0.18)' }}>
                  <option value="">Choisir un type</option>
                  {RESOURCE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-white/85">Capacite</label>
                <input type="number" min="1" value={form.capacity}
                  onChange={e => setForm({...form, capacity: parseInt(e.target.value)})}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.18)' }} />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1.5 text-white/85">Site *</label>
                <select value={form.location_id} onChange={e => setForm({...form, location_id: e.target.value})}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  style={{ background: '#1e2d4a', borderColor: 'rgba(255,255,255,0.18)' }}>
                  <option value="">Choisir un site</option>
                  {locations.map(l => <option key={l.location_id} value={l.location_id}>{l.name}{l.city ? ` — ${l.city}` : ''}</option>)}
                </select>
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
              <button onClick={handleSave} disabled={saving}
                className="flex-1 rounded-xl py-2.5 text-sm font-bold text-white disabled:opacity-40 flex items-center justify-center gap-2"
                style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
                {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : editing ? 'Modifier' : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ProviderLayout>
  )
}