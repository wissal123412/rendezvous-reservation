import { useState, useEffect } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Plus, Pencil, Trash2, Clock, Tag, X, Check } from 'lucide-react'
import ProviderLayout from '../../components/layout/ProviderLayout'

const LABEL        = "block text-sm font-semibold text-white/85 mb-1.5"
const ICON_INPUT   = "flex items-center gap-2 border rounded-xl px-3 py-2.5 transition-all"
const ICON_STYLE   = { background: 'rgba(255,255,255,0.10)', borderColor: 'rgba(255,255,255,0.20)' }
const SELECT_STYLE = { background: '#1e2d4a', borderColor: 'rgba(255,255,255,0.20)', color: 'white' }

function ServiceModal({ service, onClose, onSave }) {
  const [form, setForm] = useState({
    name:       service?.name       || '',
    duration:   service?.duration   || '',
    price:      service?.price_type === 'consumption' ? '' : (service?.price || ''),
    price_type: service?.price_type || 'fixed',
    status:     service?.status     || 'active'
  })
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim())                    return toast.error('Nom obligatoire')
    if (!form.duration || form.duration <= 0) return toast.error('Duree invalide')
    if (form.price_type === 'fixed' && (form.price === '' || form.price < 0))
      return toast.error('Prix invalide')

    const payload = {
      name:       form.name,
      duration:   form.duration,
      price:      form.price_type === 'consumption' ? 0 : form.price,
      price_type: form.price_type,
      status:     form.status
    }

    setLoading(true)
    try {
      const config = { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      if (service) {
        await axios.put(`http://localhost:5000/api/services/${service.service_id}`, payload, config)
        toast.success('Service modifie')
      } else {
        await axios.post('http://localhost:5000/api/services', payload, config)
        toast.success('Service cree')
      }
      onSave()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally       { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl"
        style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">
            {service ? 'Modifier le service' : 'Nouveau service'}
          </h2>
          <button onClick={onClose} style={{ color: 'rgba(255,255,255,0.60)' }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">

          {/* Nom */}
          <div>
            <label className={LABEL}>Nom du service *</label>
            <div className={ICON_INPUT} style={ICON_STYLE}>
              <Tag className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.55)' }} />
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Nom du service"
                className="bg-transparent outline-none text-sm text-white placeholder-white/40 w-full" />
            </div>
          </div>

          {/* Durée */}
          <div>
            <label className={LABEL}>Duree (min) *</label>
            <div className={ICON_INPUT} style={ICON_STYLE}>
              <Clock className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.55)' }} />
              <input type="number" min="1" value={form.duration}
                onChange={e => setForm({ ...form, duration: e.target.value })}
                placeholder="90"
                className="bg-transparent outline-none text-sm text-white placeholder-white/40 w-full" />
            </div>
          </div>

          {/* Tarification */}
          <div>
            <label className={LABEL}>Tarification *</label>
            <div className="rounded-xl overflow-hidden mb-3" style={{ border: '1px solid rgba(255,255,255,0.15)' }}>
              {[
                {
                  value: 'fixed',
                  label: 'Prix fixe',
                  desc:  'Montant defini a la reservation',
                  icon:  '💰'
                },
                {
                  value: 'consumption',
                  label: 'Paiement sur place',
                  desc:  'Le montant est regle directement au prestataire',
                  icon:  '💵'
                },
              ].map((opt, i) => {
                const isChecked = form.price_type === opt.value
                return (
                  <div key={opt.value}
                    onClick={() => setForm({ ...form, price_type: opt.value, price: opt.value === 'consumption' ? '' : form.price })}
                    className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all"
                    style={{
                      borderTop: i > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none',
                      background: isChecked
                        ? opt.value === 'fixed' ? 'rgba(59,130,246,0.12)' : 'rgba(251,146,60,0.12)'
                        : 'transparent'
                    }}>
                    <div className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={isChecked
                        ? { background: opt.value === 'fixed' ? '#3b82f6' : '#fb923c', border: `2px solid ${opt.value === 'fixed' ? '#3b82f6' : '#fb923c'}` }
                        : { background: 'transparent', border: '2px solid rgba(255,255,255,0.30)' }}>
                      {isChecked && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                    <span className="text-lg shrink-0">{opt.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white">{opt.label}</p>
                      <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.45)' }}>{opt.desc}</p>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Champ prix — visible seulement si prix fixe */}
            {form.price_type === 'fixed' && (
              <div>
                <label className={LABEL}>Montant (DT) *</label>
                <div className={ICON_INPUT} style={ICON_STYLE}>
                  <span className="text-sm font-bold shrink-0" style={{ color: 'rgba(255,255,255,0.55)' }}>DT</span>
                  <input type="number" min="0" step="0.1" value={form.price}
                    onChange={e => setForm({ ...form, price: e.target.value })}
                    placeholder="80"
                    className="bg-transparent outline-none text-sm text-white placeholder-white/40 w-full" />
                </div>
              </div>
            )}
          </div>

          {/* Statut (modification uniquement) */}
          {service && (
            <div>
              <label className={LABEL}>Statut</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}
                className="w-full border rounded-xl px-3 py-2.5 text-sm outline-none" style={SELECT_STYLE}>
                <option value="active">Actif</option>
                <option value="inactive">Inactif</option>
              </select>
            </div>
          )}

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
              {loading
                ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <><Check className="w-4 h-4" />{service ? 'Modifier' : 'Creer'}</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ServiceCard({ service, onEdit, onDelete }) {
  const isConsumption = service.price_type === 'consumption'
  return (
    <div className="rounded-2xl p-5"
      style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <h3 className="font-semibold text-white">{service.name}</h3>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-emerald-500/25 text-emerald-300 border border-emerald-400/40">
              Actif
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5" style={{ color: 'rgba(255,255,255,0.70)' }}>
              <Clock className="w-3.5 h-3.5" />
              <span className="text-sm">{service.duration} min</span>
            </div>
            {isConsumption ? (
              <span className="text-sm font-semibold flex items-center gap-1" style={{ color: '#fb923c' }}>
                🍽️ Paiement sur place
              </span>
            ) : (
              <span className="text-sm font-bold text-blue-400">
                {parseFloat(service.price).toFixed(2)} DT
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1 ml-4">
          <button onClick={() => onEdit(service)}
            className="p-2 rounded-lg transition-all" style={{ color: 'rgba(255,255,255,0.55)' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#60a5fa'; e.currentTarget.style.background = 'rgba(59,130,246,0.15)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.55)'; e.currentTarget.style.background = 'transparent' }}>
            <Pencil className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete(service)}
            className="p-2 rounded-lg transition-all" style={{ color: 'rgba(255,255,255,0.55)' }}
            onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239,68,68,0.15)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.55)'; e.currentTarget.style.background = 'transparent' }}>
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ServicesPage() {
  const [services,  setServices]  = useState([])
  const [loading,   setLoading]   = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [selected,  setSelected]  = useState(null)

  const getAuthHeader = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
  useEffect(() => { fetchServices() }, [])

  const fetchServices = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/services', getAuthHeader())
      setServices((res.data || []).filter(s => s.status === 'active'))
    } catch { toast.error('Erreur chargement') }
    finally  { setLoading(false) }
  }

  const handleDelete = async (service) => {
    if (!confirm(`Supprimer "${service.name}" ?`)) return
    try {
      await axios.delete(`http://localhost:5000/api/services/${service.service_id}`, getAuthHeader())
      toast.success('Service supprime')
      fetchServices()
    } catch { toast.error('Erreur') }
  }

  return (
    <ProviderLayout>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Mes services</h1>
            <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.65)' }}>
              {services.length} service(s) actif(s)
            </p>
          </div>
          <button onClick={() => { setSelected(null); setShowModal(true) }}
            className="flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={{ boxShadow: '0 4px 12px rgba(59,130,246,0.30)' }}>
            <Plus className="w-4 h-4" /> Nouveau service
          </button>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1,2,3].map(i => <div key={i} className="rounded-2xl p-5 animate-pulse h-20" style={{ background: 'rgba(255,255,255,0.08)' }} />)}
          </div>
        ) : services.length === 0 ? (
          <div className="text-center py-20 rounded-2xl"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <Tag className="w-12 h-12 mx-auto mb-4" style={{ color: 'rgba(255,255,255,0.25)' }} />
            <p className="font-medium mb-2" style={{ color: 'rgba(255,255,255,0.65)' }}>Aucun service cree</p>
            <button onClick={() => { setSelected(null); setShowModal(true) }}
              className="bg-blue-500 hover:bg-blue-400 text-white px-6 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2">
              <Plus className="w-4 h-4" /> Creer un service
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {services.map(s => (
              <ServiceCard key={s.service_id} service={s}
                onEdit={(sv) => { setSelected(sv); setShowModal(true) }}
                onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <ServiceModal service={selected}
          onClose={() => { setShowModal(false); setSelected(null) }}
          onSave={() => { setShowModal(false); setSelected(null); fetchServices() }} />
      )}
    </ProviderLayout>
  )
}