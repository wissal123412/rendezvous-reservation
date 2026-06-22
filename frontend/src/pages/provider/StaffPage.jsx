import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  Plus, Pencil, Trash2, User, Phone, Mail, MapPin,
  Briefcase, X, Check, Clock, AlertTriangle, Tag, Package, ChevronDown, ChevronUp, CalendarOff
} from 'lucide-react'
import ProviderLayout from '../../components/layout/ProviderLayout'

const API        = 'http://localhost:5000/api'
const LABEL      = "block text-sm font-semibold text-white/85 mb-1.5"
const ICON_INPUT = "flex items-center gap-2 border rounded-xl px-3 py-2.5 transition-all"
const ICON_STYLE = { background: 'rgba(255,255,255,0.10)', borderColor: 'rgba(255,255,255,0.20)' }
const SEL_STYLE  = { background: '#1e2d4a', borderColor: 'rgba(255,255,255,0.20)', color: 'white' }
const DAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
const DAYS_FULL  = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

// ─── Modal Staff ──────────────────────────────────────────────────────────────
function StaffModal({ staff, locations, allServices, allResources, onClose, onSave }) {
  const [form, setForm] = useState({
    name:        staff?.name        || '',
    role:        staff?.role        || '',
    phone:       staff?.phone       || '',
    email:       staff?.email       || '',
    location_id: staff?.location_id || '',
    status:      staff?.status      || 'active'
  })
  const [selectedServices,  setSelectedServices]  = useState([])
  const [selectedResources, setSelectedResources] = useState([])
  const [loading, setLoading] = useState(false)

  const [takenResources, setTakenResources] = useState([]) // resources prises par d'autres staff

  useEffect(() => {
    if (staff) {
      const fetchData = async () => {
        try {
          const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
          const [svcRes, resRes] = await Promise.all([
            axios.get(`${API}/staff/${staff.staff_id}/services`,  { headers }),
            axios.get(`${API}/staff/${staff.staff_id}/resources`, { headers }),
          ])
          setSelectedServices( (svcRes.data  || []).map(s => s.service_id))
          setSelectedResources((resRes.data   || []).map(r => r.resource_id))
        } catch {}
      }
      fetchData()
    }
  }, [staff])

  // Charger les resources déjà prises par d'autres staff du même site
  useEffect(() => {
    if (!form.location_id) return
    const fetchTaken = async () => {
      try {
        const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
        const res = await axios.get(`${API}/staff?location_id=${form.location_id}`, { headers })
        const otherStaff = (res.data || []).filter(s => s.staff_id !== staff?.staff_id)
        const taken = []
        for (const s of otherStaff) {
          if (s.resources && Array.isArray(s.resources)) {
            s.resources.forEach(r => taken.push({ resource_id: r.resource_id, staff_name: s.name }))
          }
        }
        setTakenResources(taken)
      } catch {}
    }
    fetchTaken()
  }, [form.location_id])

  const locationResources = allResources.filter(r =>
    r.location_id === form.location_id && r.status === 'active'
  )

  const toggleService  = (id) => setSelectedServices(prev  => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  const toggleResource = (id) => setSelectedResources(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) return toast.error('Nom obligatoire')
    if (!form.location_id) return toast.error('Choisir un site')
    setLoading(true)
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      let staffId
      if (staff) {
        await axios.put(`${API}/staff/${staff.staff_id}`, form, { headers })
        staffId = staff.staff_id
        toast.success('Employe modifie')
      } else {
        const res = await axios.post(`${API}/staff`, form, { headers })
        staffId = res.data.staff?.staff_id || res.data.staff_id
        toast.success('Employe cree')
      }
      if (staffId) {
        const currentSvc = await axios.get(`${API}/staff/${staffId}/services`, { headers })
        const currentSvcIds = (currentSvc.data || []).map(s => s.service_id)
        for (const id of currentSvcIds) {
          if (!selectedServices.includes(id)) await axios.delete(`${API}/staff/${staffId}/services/${id}`, { headers })
        }
        for (const id of selectedServices) {
          if (!currentSvcIds.includes(id)) await axios.post(`${API}/staff/${staffId}/services`, { service_id: id }, { headers })
        }
        await axios.put(`${API}/staff/${staffId}/resources/sync`, { resource_ids: selectedResources }, { headers })
      }
      onSave()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="rounded-2xl p-6 w-full max-w-lg shadow-2xl overflow-y-auto max-h-[90vh]"
        style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">{staff ? "Modifier l'employe" : 'Nouvel employe'}</h2>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.60)' }}><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Nom *</label>
              <div className={ICON_INPUT} style={ICON_STYLE}>
                <User className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.55)' }} />
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="Nom complet"
                  className="bg-transparent outline-none text-sm text-white placeholder-white/40 w-full" />
              </div>
            </div>
            <div>
              <label className={LABEL}>Role</label>
              <div className={ICON_INPUT} style={ICON_STYLE}>
                <Briefcase className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.55)' }} />
                <input value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}
                  placeholder="Votre Role ici"
                  className="bg-transparent outline-none text-sm text-white placeholder-white/40 w-full" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Telephone</label>
              <div className={ICON_INPUT} style={ICON_STYLE}>
                <Phone className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.55)' }} />
                <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}
                  placeholder="+216 XX XXX XXX"
                  className="bg-transparent outline-none text-sm text-white placeholder-white/40 w-full" />
              </div>
            </div>
            <div>
              <label className={LABEL}>Email</label>
              <div className={ICON_INPUT} style={ICON_STYLE}>
                <Mail className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.55)' }} />
                <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="email@exemple.com"
                  className="bg-transparent outline-none text-sm text-white placeholder-white/40 w-full" />
              </div>
            </div>
          </div>
          <div>
            <label className={LABEL}>Site *</label>
            <select value={form.location_id}
              onChange={e => { setForm({ ...form, location_id: e.target.value }); setSelectedResources([]) }}
              className="w-full border rounded-xl px-3 py-2.5 text-sm outline-none" style={SEL_STYLE}>
              <option value="">Choisir un site...</option>
              {locations.filter(l => l.status === 'active').map(loc => (
                <option key={loc.location_id} value={loc.location_id}>
                  {loc.name}{loc.city && ` - ${loc.city}`}
                </option>
              ))}
            </select>
          </div>

          {/* Ressources */}
          {form.location_id && (
            <div>
              <label className={LABEL}>
                Ressources assignees
                {selectedResources.length > 0 && (
                  <span className="ml-2 text-xs font-normal px-2 py-0.5 rounded-full"
                    style={{ background: 'rgba(139,92,246,0.25)', color: '#c4b5fd' }}>
                    {selectedResources.length} selectionnee(s)
                  </span>
                )}
              </label>
              {locationResources.length === 0 ? (
                <div className="rounded-xl px-4 py-3 text-xs"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.45)' }}>
                  Aucune ressource pour ce site.
                </div>
              ) : (
                <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.15)' }}>
                  {locationResources.map((r, i) => {
                    const isChecked = selectedResources.includes(r.resource_id)
                    // Partage temporel autorisé — afficher qui d'autre utilise la resource (info seulement)
                    const sharedWith = takenResources.filter(t => t.resource_id === r.resource_id)
                    return (
                      <div key={r.resource_id}
                        onClick={() => toggleResource(r.resource_id)}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all"
                        style={{
                          borderTop: i > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none',
                          background: isChecked ? 'rgba(139,92,246,0.12)' : 'transparent'
                        }}>
                        <div className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                          style={isChecked
                            ? { background: '#8b5cf6', border: '2px solid #8b5cf6' }
                            : { background: 'transparent', border: '2px solid rgba(255,255,255,0.30)' }}>
                          {isChecked && <Check className="w-3 h-3 text-white" />}
                        </div>
                        <Package className="w-4 h-4 shrink-0" style={{ color: isChecked ? '#c4b5fd' : 'rgba(255,255,255,0.40)' }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white">{r.name}</p>
                          {sharedWith.length > 0
                            ? <p className="text-xs mt-0.5" style={{ color: '#f87171' }}>
                                Partagee avec {sharedWith.map(s => s.staff_name).join(', ')}
                              </p>
                            : r.type && <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.45)' }}>{r.type}</p>
                          }
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {staff && (
            <div>
              <label className={LABEL}>Statut</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}
                className="w-full border rounded-xl px-3 py-2.5 text-sm outline-none" style={SEL_STYLE}>
                <option value="active">Actif</option>
                <option value="inactive">Inactif</option>
              </select>
            </div>
          )}

          {/* Services */}
          <div>
            <label className={LABEL}>
              Services maittrises
              {selectedServices.length > 0 && (
                <span className="ml-2 text-xs font-normal px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(59,130,246,0.25)', color: '#93c5fd' }}>
                  {selectedServices.length} selectionne(s)
                </span>
              )}
            </label>
            {allServices.length === 0 ? (
              <div className="rounded-xl px-4 py-3 text-xs"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.45)' }}>
                Aucun service disponible.
              </div>
            ) : (
              <div className="rounded-xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.15)' }}>
                {allServices.map((service, i) => {
                  const isChecked = selectedServices.includes(service.service_id)
                  return (
                    <div key={service.service_id} onClick={() => toggleService(service.service_id)}
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all"
                      style={{ borderTop: i > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none', background: isChecked ? 'rgba(59,130,246,0.12)' : 'transparent' }}>
                      <div className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                        style={isChecked ? { background: '#3b82f6', border: '2px solid #3b82f6' } : { background: 'transparent', border: '2px solid rgba(255,255,255,0.30)' }}>
                        {isChecked && <Check className="w-3 h-3 text-white" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white">{service.name}</p>
                        <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.50)' }}>{service.duration} min</p>
                      </div>
                      <span className="text-sm font-bold text-blue-400 shrink-0">{service.price} DT</span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex gap-3 mt-2">
            <button type="button" onClick={onClose}
              className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all"
              style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              Annuler
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-all">
              {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check className="w-4 h-4" />{staff ? 'Modifier' : 'Creer'}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Modal Ajout Disponibilité Staff ─────────────────────────────────────────
function AvailabilityModal({ staffId, staffName, onClose, onSave }) {
  const [selectedDays, setSelectedDays] = useState([1])
  const [form, setForm] = useState({ start_time: '09:00', end_time: '18:00', valid_from: '', valid_until: '' })
  const [loading, setLoading] = useState(false)

  const toggleDay = (d) => setSelectedDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])

  const handleSubmit = async () => {
    if (!selectedDays.length) return toast.error('Choisir au moins un jour')
    setLoading(true)
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      let created = 0
      let replaced = 0
      let skipped = 0
      for (const day of selectedDays) {
        try {
          const res = await axios.post(`${API}/availability`, { ...form, staff_id: staffId, day_of_week: day }, { headers })
          if (res.data?.replaced) replaced++
          else created++
        } catch (err) {
          if (err.response?.status === 409) { skipped++ }
          else throw err
        }
      }
      const parts = []
      if (created  > 0) parts.push(`${created} creee(s)`)
      if (replaced > 0) parts.push(`${replaced} remplacee(s)`)
      if (skipped  > 0) parts.push(`${skipped} ignoree(s)`)
      toast.success(parts.join(', '))
      onSave()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl" style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">Ajouter disponibilites</h2>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.60)' }}>{staffName}</p>
          </div>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.60)' }}><X className="w-5 h-5" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className={LABEL}>Jours *</label>
            <div className="flex gap-2 mb-3 flex-wrap">
              {[{ label: 'Lun-Ven', days: [1,2,3,4,5] },{ label: 'Lun-Sam', days: [1,2,3,4,5,6] },{ label: 'Tous', days: [0,1,2,3,4,5,6] }].map(p => (
                <button key={p.label} onClick={() => setSelectedDays(p.days)}
                  className="px-3 py-1 text-xs rounded-full transition-all"
                  style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.75)' }}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {DAYS_SHORT.map((day, i) => (
                <button key={i} onClick={() => toggleDay(i)}
                  className="py-2 rounded-xl text-xs font-medium border transition-all"
                  style={selectedDays.includes(i)
                    ? { background: '#3b82f6', color: 'white', borderColor: '#3b82f6' }
                    : { background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.65)', borderColor: 'rgba(255,255,255,0.18)' }}>
                  {day}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={LABEL}>Debut</label><input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
            <div><label className={LABEL}>Fin</label><input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={LABEL}>Valide du</label><input type="date" value={form.valid_from} onChange={e => setForm({ ...form, valid_from: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
            <div><label className={LABEL}>Jusqu'au</label><input type="date" value={form.valid_until} onChange={e => setForm({ ...form, valid_until: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all" style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Annuler</button>
          <button onClick={handleSubmit} disabled={loading} className="flex-1 bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-all">
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check className="w-4 h-4" />Enregistrer</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Modal Ajout Disponibilité Resource ──────────────────────────────────────
function ResourceAvailModal({ resource, onClose, onSave }) {
  const [selectedDays, setSelectedDays] = useState([1])
  const [form, setForm] = useState({ start_time: '08:00', end_time: '18:00', valid_from: '', valid_until: '' })
  const [loading, setLoading] = useState(false)
  const toggleDay = (d) => setSelectedDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d])

  const handleSubmit = async () => {
    if (!selectedDays.length) return toast.error('Choisir au moins un jour')
    setLoading(true)
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      let created = 0
      let replaced = 0
      let skipped = 0
      for (const day of selectedDays) {
        try {
          const res = await axios.post(`${API}/availability`, {
            resource_id: resource.resource_id,
            day_of_week: day,
            start_time: form.start_time,
            end_time: form.end_time,
            valid_from: form.valid_from || null,
            valid_until: form.valid_until || null,
          }, { headers })
          if (res.data?.replaced) replaced++
          else created++
        } catch (err) {
          if (err.response?.status === 409) { skipped++ }
          else throw err
        }
      }
      const parts = []
      if (created  > 0) parts.push(`${created} cree(s)`)
      if (replaced > 0) parts.push(`${replaced} remplace(s)`)
      if (skipped  > 0) parts.push(`${skipped} ignore(s)`)
      toast.success(parts.length > 0 ? parts.join(', ') : 'Termine')
      onSave()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl" style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">Disponibilites ressource</h2>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.60)' }}>{resource.name} · {resource.type}</p>
          </div>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.60)' }}><X className="w-5 h-5" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className={LABEL}>Jours *</label>
            <div className="flex gap-2 mb-3 flex-wrap">
              {[{ label: 'Lun-Ven', days: [1,2,3,4,5] },{ label: 'Lun-Sam', days: [1,2,3,4,5,6] },{ label: 'Tous', days: [0,1,2,3,4,5,6] }].map(p => (
                <button key={p.label} onClick={() => setSelectedDays(p.days)}
                  className="px-3 py-1 text-xs rounded-full transition-all"
                  style={{ background: 'rgba(139,92,246,0.18)', border: '1px solid rgba(139,92,246,0.30)', color: '#c4b5fd' }}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {DAYS_SHORT.map((day, i) => (
                <button key={i} onClick={() => toggleDay(i)}
                  className="py-2 rounded-xl text-xs font-medium border transition-all"
                  style={selectedDays.includes(i)
                    ? { background: '#8b5cf6', color: 'white', borderColor: '#8b5cf6' }
                    : { background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.65)', borderColor: 'rgba(255,255,255,0.18)' }}>
                  {day}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={LABEL}>Debut</label><input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
            <div><label className={LABEL}>Fin</label><input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={LABEL}>Valide du</label><input type="date" value={form.valid_from} onChange={e => setForm({ ...form, valid_from: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
            <div><label className={LABEL}>Jusqu'au</label><input type="date" value={form.valid_until} onChange={e => setForm({ ...form, valid_until: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all" style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Annuler</button>
          <button onClick={handleSubmit} disabled={loading}
            className="flex-1 disabled:opacity-40 text-white rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-all"
            style={{ background: 'linear-gradient(135deg,#8b5cf6,#7c3aed)' }}>
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check className="w-4 h-4" />Enregistrer</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Modal Modifier Disponibilité ─────────────────────────────────────────────
function EditAvailabilityModal({ availability, onClose, onSave }) {
  const [form, setForm] = useState({
    start_time: availability.start_time?.slice(0,5) || '09:00',
    end_time:   availability.end_time?.slice(0,5)   || '18:00'
  })
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      await axios.put(`${API}/availability/${availability.availability_id}`, { ...availability, ...form }, { headers })
      toast.success('Horaires modifies')
      onSave()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setLoading(false) }
  }

  const dayName = DAYS_FULL[availability.day_of_week]
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <div className="rounded-2xl p-6 w-full max-w-sm shadow-2xl" style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">Modifier les horaires</h2>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.60)' }}>{dayName}</p>
          </div>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.60)' }}><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div><label className={LABEL}>Debut</label><input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
          <div><label className={LABEL}>Fin</label><input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none" style={ICON_STYLE} /></div>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all" style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>Annuler</button>
          <button onClick={handleSubmit} disabled={loading} className="flex-1 bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-all">
            {loading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check className="w-4 h-4" />Modifier</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Planning hebdo (réutilisable pour staff ET resource) ─────────────────────
function WeeklySchedule({ availabilities, onAdd, onEdit, onDelete, loading, accentColor = '#3b82f6', accentBg = 'rgba(59,130,246,0.12)', accentBorder = 'rgba(59,130,246,0.25)', textColor = '#93c5fd' }) {
  const schedule = DAYS_FULL.map((day, i) => ({
    day, dayShort: DAYS_SHORT[i], index: i,
    items: availabilities.filter(a => a.day_of_week === i)
  }))

  if (loading) return (
    <div className="grid grid-cols-7 gap-1">
      {DAYS_SHORT.map(d => <div key={d} className="rounded-xl h-16 animate-pulse" style={{ background: 'rgba(255,255,255,0.06)' }} />)}
    </div>
  )

  if (availabilities.length === 0) return (
    <div className="flex items-center gap-3 py-4 px-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(255,255,255,0.15)' }}>
      <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.35)' }} />
      <p className="text-sm" style={{ color: 'rgba(255,255,255,0.50)' }}>
        Aucune disponibilite —{' '}
        <button onClick={onAdd} className="underline" style={{ color: accentColor }}>Ajouter</button>
      </p>
    </div>
  )

  return (
    <div className="grid grid-cols-7 gap-1">
      {schedule.map(({ day, dayShort, items }) => (
        <div key={day} className="rounded-xl p-2 min-h-[70px] flex flex-col"
          style={{
            background: items.length > 0 ? accentBg : 'rgba(255,255,255,0.05)',
            border: items.length > 0 ? `1px solid ${accentBorder}` : '1px solid rgba(255,255,255,0.10)'
          }}>
          <p className="text-xs font-bold text-center mb-1"
            style={{ color: items.length > 0 ? textColor : 'rgba(255,255,255,0.35)' }}>{dayShort}</p>
          {items.length === 0
            ? <p className="text-xs text-center mt-1" style={{ color: 'rgba(255,255,255,0.25)' }}>—</p>
            : items.map(a => (
              <div key={a.availability_id} className="flex items-center justify-between gap-0.5 mt-0.5 group">
                <span className="text-xs text-white font-medium leading-tight">
                  {a.start_time?.slice(0,5)}<br/>{a.end_time?.slice(0,5)}
                </span>
                <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-all">
                  <button onClick={() => onEdit(a)} style={{ color: '#60a5fa' }}><Pencil className="w-2.5 h-2.5" /></button>
                  <button onClick={() => onDelete(a.availability_id)} style={{ color: '#f87171' }}><Trash2 className="w-2.5 h-2.5" /></button>
                </div>
              </div>
            ))
          }
        </div>
      ))}
    </div>
  )
}

// ─── Ligne Resource dans StaffRow ─────────────────────────────────────────────
function ResourceAvailSection({ resource, onRefresh }) {
  const [availabilities, setAvailabilities] = useState([])
  const [loading,        setLoading]        = useState(true)
  const [expanded,       setExpanded]       = useState(false)
  const [showModal,      setShowModal]      = useState(false)
  const [editAvail,      setEditAvail]      = useState(null)

  const fetchAvail = useCallback(async () => {
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      const res = await axios.get(`${API}/availability?resource_id=${resource.resource_id}`, { headers })
      setAvailabilities(res.data || [])
    } catch {}
    finally { setLoading(false) }
  }, [resource.resource_id])

  useEffect(() => { fetchAvail() }, [fetchAvail])

  const deleteAvail = async (id) => {
    if (!confirm('Supprimer cette disponibilite ?')) return
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      await axios.delete(`${API}/availability/${id}`, { headers })
      toast.success('Supprimee')
      fetchAvail()
    } catch { toast.error('Erreur') }
  }

  return (
    <div className="rounded-xl overflow-hidden" style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.22)' }}>
      {/* Header resource */}
      <div className="flex items-center gap-3 px-4 py-3 cursor-pointer"
        onClick={() => setExpanded(e => !e)}
        style={{ borderBottom: expanded ? '1px solid rgba(139,92,246,0.18)' : 'none' }}>
        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'rgba(139,92,246,0.25)', border: '1px solid rgba(139,92,246,0.35)' }}>
          <Package className="w-4 h-4" style={{ color: '#c4b5fd' }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white">{resource.name}</p>
          <p className="text-xs" style={{ color: 'rgba(255,255,255,0.50)' }}>
            {resource.type}
            {loading ? ' · ...' : ` · ${availabilities.length} jour(s) configure(s)`}
          </p>
        </div>
        <button onClick={e => { e.stopPropagation(); setShowModal(true) }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
          style={{ background: 'rgba(139,92,246,0.25)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.35)' }}>
          <Plus className="w-3 h-3" /> Horaires
        </button>
        {expanded ? <ChevronUp className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.40)' }} />
                  : <ChevronDown className="w-4 h-4" style={{ color: 'rgba(255,255,255,0.40)' }} />}
      </div>

      {/* Planning de la resource */}
      {expanded && (
        <div className="p-4">
          <WeeklySchedule
            availabilities={availabilities}
            loading={loading}
            onAdd={() => setShowModal(true)}
            onEdit={(a) => setEditAvail(a)}
            onDelete={deleteAvail}
            accentColor="#a78bfa"
            accentBg="rgba(139,92,246,0.15)"
            accentBorder="rgba(139,92,246,0.30)"
            textColor="#c4b5fd"
          />
        </div>
      )}

      {showModal && (
        <ResourceAvailModal resource={resource} onClose={() => setShowModal(false)}
          onSave={() => { setShowModal(false); fetchAvail(); if (onRefresh) onRefresh() }} />
      )}
      {editAvail && (
        <EditAvailabilityModal availability={editAvail} onClose={() => setEditAvail(null)}
          onSave={() => { setEditAvail(null); fetchAvail() }} />
      )}
    </div>
  )
}


// ─── Section Exceptions d'un Staff ───────────────────────────────────────────
// ─── Section Exceptions Staff — lecture seule ────────────────────────────────
function StaffExceptionSection({ staffId }) {
  const [exceptions, setExceptions] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [expanded,   setExpanded]   = useState(false)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  const fetchExceptions = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/availability-exceptions?staff_id=${staffId}`, { headers })
      setExceptions(res.data || [])
    } catch {}
    finally { setLoading(false) }
  }, [staffId])

  useEffect(() => { fetchExceptions() }, [fetchExceptions])

  const fmtDate = (dt) => new Date(dt).toLocaleDateString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  })

  if (loading || exceptions.length === 0) return null

  return (
    <div className="rounded-xl overflow-hidden"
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
            Absences planifiees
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


// ─── Ligne Staff complète ─────────────────────────────────────────────────────
function StaffRow({ member, allServices, allResources, onEdit, onDelete, onAddAvailability, refreshKey }) {
  const [availabilities, setAvailabilities] = useState([])
  const [staffServices,  setStaffServices]  = useState([])
  const [staffResources, setStaffResources] = useState([])
  const [loadingAvail,   setLoadingAvail]   = useState(true)
  const [editAvail,      setEditAvail]      = useState(null)
  const [showResAvail,   setShowResAvail]   = useState(false)

  const initials = member.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)

  const fetchData = useCallback(async () => {
    setLoadingAvail(true)
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      const [availRes, servicesRes, resourcesRes] = await Promise.all([
        axios.get(`${API}/availability?staff_id=${member.staff_id}`, { headers }),
        axios.get(`${API}/staff/${member.staff_id}/services`,        { headers }),
        axios.get(`${API}/staff/${member.staff_id}/resources`,       { headers }),
      ])
      setAvailabilities(availRes.data    || [])
      setStaffServices(servicesRes.data  || [])
      setStaffResources(resourcesRes.data || [])
    } catch {}
    finally { setLoadingAvail(false) }
  }, [member.staff_id, refreshKey])

  useEffect(() => { fetchData() }, [fetchData])

  const deleteAvailability = async (id) => {
    if (!confirm('Supprimer cette disponibilite ?')) return
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
      await axios.delete(`${API}/availability/${id}`, { headers })
      setAvailabilities(prev => prev.filter(a => a.availability_id !== id))
      toast.success('Supprimee')
    } catch { toast.error('Erreur') }
  }

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}>

      {/* ── En-tête staff ── */}
      <div className="flex items-center gap-4 p-4" style={{ borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
        <div className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold text-blue-300 shrink-0"
          style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>{initials}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-white">{member.name}</h3>
            {member.role && (
              <span className="text-xs px-2 py-0.5 rounded-full text-blue-300"
                style={{ background: 'rgba(59,130,246,0.18)', border: '1px solid rgba(59,130,246,0.30)' }}>{member.role}</span>
            )}
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${member.status === 'active' ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40' : 'bg-red-500/25 text-red-300 border border-red-400/40'}`}>
              {member.status === 'active' ? 'Actif' : 'Inactif'}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 mt-1">
            {member.location_name && (
              <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>
                <MapPin className="w-3 h-3" />{member.location_name}{member.location_city && `, ${member.location_city}`}
              </span>
            )}
            {member.phone && (
              <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>
                <Phone className="w-3 h-3" /> {member.phone}
              </span>
            )}
          </div>

          {/* Services */}
          {staffServices.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {staffServices.map(s => (
                <span key={s.service_id} className="text-xs px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(16,185,129,0.15)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.25)' }}>
                  {s.name}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => onEdit(member)} className="p-2 rounded-lg transition-all" style={{ color: 'rgba(255,255,255,0.55)' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#60a5fa'; e.currentTarget.style.background = 'rgba(59,130,246,0.15)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.55)'; e.currentTarget.style.background = 'transparent' }}>
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete(member)} className="p-2 rounded-lg transition-all" style={{ color: 'rgba(255,255,255,0.55)' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239,68,68,0.15)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.55)'; e.currentTarget.style.background = 'transparent' }}>
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── Planning staff ── */}
      <div className="p-4" style={{ borderBottom: staffResources.length > 0 ? '1px solid rgba(255,255,255,0.10)' : 'none' }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-400" />
            <span className="text-sm font-semibold text-white">Planning de {member.name.split(' ')[0]}</span>
          </div>
          <button onClick={() => onAddAvailability(member)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500 hover:bg-blue-400 text-white transition-all">
            <Plus className="w-3 h-3" /> Ajouter
          </button>
        </div>
        <WeeklySchedule
          availabilities={availabilities}
          loading={loadingAvail}
          onAdd={() => onAddAvailability(member)}
          onEdit={(a) => setEditAvail(a)}
          onDelete={deleteAvailability}
        />
      </div>

      {/* ── Conges & Exceptions ── */}
      <div className="px-4 pb-4" style={{ borderBottom: staffResources.length > 0 ? '1px solid rgba(255,255,255,0.10)' : 'none' }}>
        <StaffExceptionSection staffId={member.staff_id} />
      </div>

      {/* ── Ressources + leurs disponibilités ── */}
      {staffResources.length > 0 && (
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4" style={{ color: '#a78bfa' }} />
              <span className="text-sm font-semibold text-white">
                Ressources assignees
                <span className="ml-2 text-xs font-normal px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(139,92,246,0.20)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.30)' }}>
                  {staffResources.length}
                </span>
              </span>
            </div>
          </div>
          <div className="space-y-2">
            {staffResources.map(r => (
              <ResourceAvailSection key={r.resource_id} resource={r} onRefresh={fetchData} />
            ))}
          </div>
        </div>
      )}

      {editAvail && (
        <EditAvailabilityModal availability={editAvail}
          onClose={() => setEditAvail(null)}
          onSave={() => { setEditAvail(null); fetchData() }} />
      )}
    </div>
  )
}

// ─── Page principale ──────────────────────────────────────────────────────────
export default function StaffPage() {
  const [staffList,    setStaffList]    = useState([])
  const [locations,    setLocations]    = useState([])
  const [allServices,  setAllServices]  = useState([])
  const [allResources, setAllResources] = useState([])
  const [loading,      setLoading]      = useState(true)
  const [showModal,    setShowModal]    = useState(false)
  const [selectedStaff,setSelected]    = useState(null)
  const [showAvailModal, setShowAvailModal] = useState(false)
  const [availTarget,    setAvailTarget]    = useState(null)
  const [refreshKey,     setRefreshKey]     = useState(0)

  const getAuthHeader = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })

  useEffect(() => {
    Promise.all([fetchStaff(), fetchLocations(), fetchServices(), fetchResources()])
  }, [])

  const fetchStaff     = async () => { try { const res = await axios.get(`${API}/staff`,     getAuthHeader()); setStaffList(res.data) } catch { toast.error('Erreur chargement') } finally { setLoading(false) } }
  const fetchLocations = async () => { try { const res = await axios.get(`${API}/locations`, getAuthHeader()); setLocations(res.data)  } catch {} }
  const fetchServices  = async () => { try { const res = await axios.get(`${API}/services`,  getAuthHeader()); setAllServices(res.data  || []) } catch {} }
  const fetchResources = async () => { try { const res = await axios.get(`${API}/resources`, getAuthHeader()); setAllResources(res.data || []) } catch {} }

  const handleDelete = async (member) => {
    if (!confirm(`Desactiver "${member.name}" ?`)) return
    try { await axios.delete(`${API}/staff/${member.staff_id}`, getAuthHeader()); toast.success('Employe desactive'); fetchStaff() }
    catch { toast.error('Erreur') }
  }

  return (
    <ProviderLayout>
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Mon staff</h1>
            <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.65)' }}>
              {staffList.filter(s => s.status === 'active').length} employe(s) actif(s)
            </p>
          </div>
          <button onClick={() => { setSelected(null); setShowModal(true) }}
            className="flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={{ boxShadow: '0 4px 12px rgba(59,130,246,0.30)' }}>
            <Plus className="w-4 h-4" /> Nouvel employe
          </button>
        </div>

        {locations.length === 0 && !loading && (
          <div className="rounded-2xl p-4 mb-6 flex items-center gap-3" style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.30)' }}>
            <MapPin className="w-5 h-5 text-amber-400 shrink-0" />
            <p className="text-amber-300 text-sm">Vous devez d'abord creer un site. <a href="/provider/locations" className="font-semibold underline">Creer un site</a></p>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">{[1,2].map(i => <div key={i} className="rounded-2xl animate-pulse h-48" style={{ background: 'rgba(255,255,255,0.08)' }} />)}</div>
        ) : staffList.length === 0 ? (
          <div className="text-center py-20 rounded-2xl" style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <User className="w-12 h-12 mx-auto mb-4" style={{ color: 'rgba(255,255,255,0.25)' }} />
            <p className="font-medium mb-2" style={{ color: 'rgba(255,255,255,0.65)' }}>Aucun employe</p>
            <button onClick={() => { setSelected(null); setShowModal(true) }} className="bg-blue-500 hover:bg-blue-400 text-white px-6 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2">
              <Plus className="w-4 h-4" /> Ajouter un employe
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {locations.filter(loc => loc.status === 'active').map(loc => {
              const locStaff = staffList.filter(s => s.location_id === loc.location_id)
              return (
                <div key={loc.location_id}>
                  {/* Header localisation */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(59,130,246,0.20)', border: '1px solid rgba(59,130,246,0.35)' }}>
                      <MapPin className="w-4 h-4 text-blue-400" />
                    </div>
                    <div className="flex-1">
                      <h2 className="font-bold text-white">{loc.name}</h2>
                      {loc.city && <p className="text-xs" style={{ color: 'rgba(255,255,255,0.50)' }}>{loc.city}</p>}
                    </div>
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-medium"
                      style={{ background: 'rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.65)', border: '1px solid rgba(255,255,255,0.18)' }}>
                      {locStaff.filter(s => s.status === 'active').length} employe(s)
                    </span>
                  </div>

                  {locStaff.length === 0 ? (
                    <div className="rounded-2xl px-5 py-6 text-center"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(255,255,255,0.12)' }}>
                      <p className="text-sm" style={{ color: 'rgba(255,255,255,0.40)' }}>
                        Aucun employe sur ce site —{" "}
                        <button onClick={() => { setSelected(null); setShowModal(true) }} className="underline text-blue-400">Ajouter</button>
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {locStaff.map(member => (
                        <StaffRow key={member.staff_id} member={member}
                          allServices={allServices} allResources={allResources} refreshKey={refreshKey}
                          onEdit={(m) => { setSelected(m); setShowModal(true) }}
                          onDelete={handleDelete}
                          onAddAvailability={(m) => { setAvailTarget(m); setShowAvailModal(true) }} />
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {showModal && (
        <StaffModal staff={selectedStaff} locations={locations} allServices={allServices} allResources={allResources}
          onClose={() => { setShowModal(false); setSelected(null) }}
          onSave={() => { setShowModal(false); setSelected(null); fetchStaff(); setRefreshKey(k => k + 1) }} />
      )}
      {showAvailModal && availTarget && (
        <AvailabilityModal staffId={availTarget.staff_id} staffName={availTarget.name}
          onClose={() => { setShowAvailModal(false); setAvailTarget(null) }}
          onSave={() => { setShowAvailModal(false); setAvailTarget(null); setRefreshKey(k => k + 1) }} />
      )}
    </ProviderLayout>
  )
}