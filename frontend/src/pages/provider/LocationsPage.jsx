import { useState, useEffect } from 'react'
import ProviderLayout from '../../components/layout/ProviderLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { MapPin, Plus, Pencil, Trash2, X, Check, Phone, Globe, Navigation } from 'lucide-react'

const API = 'http://localhost:5000/api'

const EMPTY = { name: '', address: '', city: '', phone: '', timezone: 'Africa/Tunis', latitude: '', longitude: '' }

function Modal({ title, form, setForm, onSave, onClose, saving }) {
  const [locating, setLocating] = useState(false)

  const detectGPS = () => {
    if (!navigator.geolocation) return toast.error('Géolocalisation non supportée')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm(f => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }))
        setLocating(false)
        toast.success('Position détectée ✓')
      },
      () => { setLocating(false); toast.error('Impossible de détecter la position') }
    )
  }

  const field = (label, key, placeholder, type = 'text') => (
    <div>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'rgba(255,255,255,0.65)' }}>{label}</label>
      <input type={type} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
        placeholder={placeholder}
        className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none placeholder-white/30 transition-all"
        style={{ background: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.15)' }}
        onFocus={e => e.target.style.borderColor = 'rgba(59,130,246,0.60)'}
        onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.15)'} />
    </div>
  )

  return (
    <div className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto"
        style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.18)' }}>

        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-bold text-white">{title}</h2>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.55)' }}
            onMouseEnter={e => e.currentTarget.style.color='white'}
            onMouseLeave={e => e.currentTarget.style.color='rgba(255,255,255,0.55)'}>
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          {field('Nom du site *', 'name', 'Ex: Agence Tunis Centre')}
          {field('Adresse', 'address', 'Ex: Avenue Habib Bourguiba')}

          <div className="grid grid-cols-2 gap-3">
            {field('Ville', 'city', 'Ex: Tunis')}
            {field('Téléphone', 'phone', 'Ex: 71 234 567')}
          </div>

          {/* Section GPS */}
          <div className="rounded-xl p-4" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.22)' }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-blue-400" />
                <p className="text-xs font-semibold text-blue-300">Coordonnées GPS</p>
              </div>
              <button onClick={detectGPS} disabled={locating}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
                style={{ background: 'rgba(59,130,246,0.25)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.35)' }}>
                <Navigation size={11} className={locating ? 'animate-spin' : ''} />
                {locating ? 'Détection...' : 'Ma position'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs mb-1" style={{ color: 'rgba(255,255,255,0.55)' }}>Latitude</label>
                <input type="number" step="0.000001" value={form.latitude}
                  onChange={e => setForm(f => ({ ...f, latitude: e.target.value }))}
                  placeholder="Ex: 36.819121"
                  className="w-full border rounded-xl px-3 py-2 text-sm text-white outline-none placeholder-white/25"
                  style={{ background: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.15)' }} />
              </div>
              <div>
                <label className="block text-xs mb-1" style={{ color: 'rgba(255,255,255,0.55)' }}>Longitude</label>
                <input type="number" step="0.000001" value={form.longitude}
                  onChange={e => setForm(f => ({ ...f, longitude: e.target.value }))}
                  placeholder="Ex: 10.165865"
                  className="w-full border rounded-xl px-3 py-2 text-sm text-white outline-none placeholder-white/25"
                  style={{ background: 'rgba(255,255,255,0.07)', borderColor: 'rgba(255,255,255,0.15)' }} />
              </div>
            </div>
            {form.latitude && form.longitude && (
              <p className="text-xs mt-2" style={{ color: '#34d399' }}>
                ✓ Coordonnées renseignées — site visible dans la recherche géolocalisée
              </p>
            )}
            {(!form.latitude || !form.longitude) && (
              <p className="text-xs mt-2" style={{ color: 'rgba(255,255,255,0.40)' }}>
                Sans coordonnées, le site n'apparaîtra pas dans la recherche par proximité
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-3 mt-5">
          <button onClick={onClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all"
            style={{ border: '1px solid rgba(255,255,255,0.18)', color: 'rgba(255,255,255,0.75)' }}
            onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.07)'}
            onMouseLeave={e => e.currentTarget.style.background='transparent'}>
            Annuler
          </button>
          <button onClick={onSave} disabled={saving || !form.name.trim()}
            className="flex-1 rounded-xl py-2.5 text-sm font-bold text-white disabled:opacity-40 flex items-center justify-center gap-2 transition-all"
            style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
            {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <><Check size={15} /> Enregistrer</>}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function LocationsPage() {
  const [locations, setLocations] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [modal,     setModal]     = useState(null) // null | 'add' | 'edit'
  const [form,      setForm]      = useState(EMPTY)
  const [editId,    setEditId]    = useState(null)
  const [saving,    setSaving]    = useState(false)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchLocations() }, [])

  const fetchLocations = async () => {
    try {
      const res = await axios.get(`${API}/locations`, { headers })
      setLocations(res.data || [])
    } catch { toast.error('Erreur chargement') }
    finally  { setLoading(false) }
  }

  const openAdd = () => {
    setForm(EMPTY)
    setEditId(null)
    setModal('add')
  }

  const openEdit = (loc) => {
    setForm({
      name:      loc.name      || '',
      address:   loc.address   || '',
      city:      loc.city      || '',
      phone:     loc.phone     || '',
      timezone:  loc.timezone  || 'Africa/Tunis',
      latitude:  loc.latitude  != null ? String(loc.latitude)  : '',
      longitude: loc.longitude != null ? String(loc.longitude) : '',
    })
    setEditId(loc.location_id)
    setModal('edit')
  }

  const handleSave = async () => {
    if (!form.name.trim()) return toast.error('Le nom est obligatoire')
    setSaving(true)
    try {
      const payload = {
        name:      form.name.trim(),
        address:   form.address.trim()   || null,
        city:      form.city.trim()      || null,
        phone:     form.phone.trim()     || null,
        timezone:  form.timezone,
        latitude:  form.latitude  ? parseFloat(form.latitude)  : null,
        longitude: form.longitude ? parseFloat(form.longitude) : null,
      }

      if (modal === 'add') {
        await axios.post(`${API}/locations`, payload, { headers })
        toast.success('Site créé ✓')
      } else {
        await axios.put(`${API}/locations/${editId}`, payload, { headers })
        toast.success('Site modifié ✓')
      }
      setModal(null)
      fetchLocations()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Désactiver ce site ?')) return
    try {
      await axios.delete(`${API}/locations/${id}`, { headers })
      toast.success('Site désactivé')
      fetchLocations()
    } catch { toast.error('Erreur') }
  }

  return (
    <ProviderLayout>
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-7">
          <div>
            <h1 className="text-2xl font-bold text-white">Sites &amp; Localisations</h1>
            <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.50)' }}>
              Gérez vos sites physiques et leurs coordonnées GPS
            </p>
          </div>
          <button onClick={openAdd}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:scale-105"
            style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)', boxShadow: '0 4px 15px rgba(59,130,246,0.35)' }}>
            <Plus size={16} /> Nouveau site
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="space-y-3">
            {[1,2,3].map(i => <div key={i} className="rounded-2xl h-28 animate-pulse" style={{ background: 'rgba(255,255,255,0.07)' }} />)}
          </div>
        )}

        {/* Vide */}
        {!loading && locations.length === 0 && (
          <div className="text-center py-16 rounded-2xl"
            style={{ background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(255,255,255,0.15)' }}>
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{ background: 'rgba(59,130,246,0.15)' }}>
              <MapPin className="w-7 h-7 text-blue-400" />
            </div>
            <p className="font-bold text-white mb-1">Aucun site configuré</p>
            <p className="text-sm mb-5" style={{ color: 'rgba(255,255,255,0.45)' }}>Ajoutez votre premier site pour commencer à recevoir des réservations</p>
            <button onClick={openAdd}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white"
              style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
              <Plus size={15} /> Ajouter un site
            </button>
          </div>
        )}

        {/* Liste */}
        {!loading && locations.length > 0 && (
          <div className="space-y-3">
            {locations.map(loc => {
              const hasGPS = loc.latitude != null && loc.longitude != null
              return (
                <div key={loc.location_id}
                  className="rounded-2xl p-5 transition-all"
                  style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }}
                  onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.10)'}
                  onMouseLeave={e => e.currentTarget.style.background='rgba(255,255,255,0.07)'}>

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      {/* Icône */}
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: hasGPS ? 'rgba(52,211,153,0.18)' : 'rgba(59,130,246,0.18)' }}>
                        <MapPin size={18} className={hasGPS ? 'text-emerald-400' : 'text-blue-400'} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white">{loc.name}</p>

                        <div className="flex flex-wrap gap-3 mt-1.5">
                          {loc.address && (
                            <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.55)' }}>
                              <MapPin size={10} /> {loc.address}
                            </span>
                          )}
                          {loc.city && (
                            <span className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.70)' }}>
                              📍 {loc.city}
                            </span>
                          )}
                          {loc.phone && (
                            <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.55)' }}>
                              <Phone size={10} /> {loc.phone}
                            </span>
                          )}
                          {loc.timezone && (
                            <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.45)' }}>
                              <Globe size={10} /> {loc.timezone}
                            </span>
                          )}
                        </div>

                        {/* Badge GPS */}
                        <div className="mt-2">
                          {hasGPS ? (
                            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium"
                              style={{ background: 'rgba(52,211,153,0.15)', color: '#34d399', border: '1px solid rgba(52,211,153,0.28)' }}>
                              <Navigation size={10} />
                              GPS : {parseFloat(loc.latitude).toFixed(4)}, {parseFloat(loc.longitude).toFixed(4)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium"
                              style={{ background: 'rgba(245,158,11,0.12)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.25)' }}>
                              ⚠ Pas de coordonnées GPS — non visible en recherche géolocalisée
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => openEdit(loc)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center transition-all"
                        style={{ color: 'rgba(255,255,255,0.55)', background: 'rgba(255,255,255,0.07)' }}
                        onMouseEnter={e => { e.currentTarget.style.background='rgba(59,130,246,0.20)'; e.currentTarget.style.color='#60a5fa' }}
                        onMouseLeave={e => { e.currentTarget.style.background='rgba(255,255,255,0.07)'; e.currentTarget.style.color='rgba(255,255,255,0.55)' }}>
                        <Pencil size={13} />
                      </button>
                      <button onClick={() => handleDelete(loc.location_id)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center transition-all"
                        style={{ color: 'rgba(239,68,68,0.55)', background: 'rgba(255,255,255,0.07)' }}
                        onMouseEnter={e => { e.currentTarget.style.background='rgba(239,68,68,0.15)'; e.currentTarget.style.color='#f87171' }}
                        onMouseLeave={e => { e.currentTarget.style.background='rgba(255,255,255,0.07)'; e.currentTarget.style.color='rgba(239,68,68,0.55)' }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {modal && (
        <Modal
          title={modal === 'add' ? 'Nouveau site' : 'Modifier le site'}
          form={form}
          setForm={setForm}
          onSave={handleSave}
          onClose={() => setModal(null)}
          saving={saving}
        />
      )}
    </ProviderLayout>
  )
}