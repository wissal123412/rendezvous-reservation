import { useState, useEffect } from 'react'
import CustomerLayout from '../../components/layout/CustomerLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { useParams, useNavigate } from 'react-router-dom'
import {
  MapPin, Phone, Clock, ChevronLeft, Star, Check, Calendar,
  Heart, User, Tag, MessageSquare, Package,
  Scissors, Car, UtensilsCrossed, Dumbbell, Sparkles, Activity
} from 'lucide-react'

const API = 'http://localhost:5000/api'

const TYPE_MAP = {
  hair_salon:     { label: 'Coiffure',   Icon: Scissors,        accent: '#818cf8', grad: 'linear-gradient(135deg,#6366f1,#4f46e5)' },
  driving_school: { label: 'Auto-Ecole', Icon: Car,             accent: '#38bdf8', grad: 'linear-gradient(135deg,#0ea5e9,#0284c7)' },
  restaurant:     { label: 'Restaurant', Icon: UtensilsCrossed, accent: '#fb923c', grad: 'linear-gradient(135deg,#f97316,#ea580c)' },
  sport:          { label: 'Sport',      Icon: Activity,        accent: '#34d399', grad: 'linear-gradient(135deg,#10b981,#059669)' },
  gym:            { label: 'Gym',        Icon: Dumbbell,        accent: '#a78bfa', grad: 'linear-gradient(135deg,#8b5cf6,#7c3aed)' },
  beauty:         { label: 'Beaute',     Icon: Sparkles,        accent: '#f472b6', grad: 'linear-gradient(135deg,#ec4899,#db2777)' },
}
const getType = (type) => TYPE_MAP[type] || { label: type, Icon: Star, accent: '#94a3b8', grad: 'linear-gradient(135deg,#475569,#334155)' }

const fmtTime = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const fmtDate = (dt) => new Date(dt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const fmtNextSlot = (dt) => {
  if (!dt) return null
  const d = new Date(dt), now = new Date(), diff = Math.floor((d - now) / 86400000)
  const time = fmtTime(dt)
  if (diff === 0) return `Aujourd'hui ${time}`
  if (diff === 1) return `Demain ${time}`
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ` ${time}`
}

const DIMS = [
  { key: 'avg_quality',         label: 'Qualite' },
  { key: 'avg_punctuality',     label: 'Ponctualite' },
  { key: 'avg_communication',   label: 'Communication' },
  { key: 'avg_professionalism', label: 'Professionnalisme' },
  { key: 'avg_value_for_money', label: 'Rapport qualite/prix' },
]

function Stars({ value, size = 14 }) {
  return (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map(i => (
        <Star key={i} size={size}
          className={i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-white/20 fill-white/5'} />
      ))}
    </div>
  )
}

const RESOURCE_ICONS = {
  vehicle:   '🚗',
  
  room:      '🚪',
  table:     '🪑',
  equipment: '🔧',
  other:     '📦',
}
const getResourceIcon = (type) => RESOURCE_ICONS[type] || '📦'

// Types où le client voit et choisit les resources
const RESOURCE_VISIBLE_TYPES = ['driving_school', 'restaurant']

// Types sans staff (client choisit resource directement)
const NO_STAFF_TYPES = ['restaurant']

export default function ProviderDetailPage() {
  const { providerId } = useParams()
  const navigate       = useNavigate()

  const [provider,       setProvider]       = useState(null)
  const [locations,      setLocations]      = useState([])
  const [services,       setServices]       = useState([])
  const [staff,          setStaff]          = useState([])
  const [allResources,   setAllResources]   = useState([]) // toutes les resources du provider
  const [ratings,        setRatings]        = useState([])
  const [loading,        setLoading]        = useState(true)
  const [isFav,          setIsFav]          = useState(false)
  const [activeTab,      setActiveTab]      = useState('booking')

  const [step,             setStep]             = useState(1)
  const [selectedLocation, setSelectedLocation] = useState(null)
  const [selectedService,  setSelectedService]  = useState(null)
  const [selectedStaff,    setSelectedStaff]    = useState(null)
  const [selectedResource, setSelectedResource] = useState(null)
  const [selectedDate,     setSelectedDate]     = useState('')
  const [slots,            setSlots]            = useState([])
  const [resourceSlots,    setResourceSlots]    = useState([])
  const [selectedSlot,     setSelectedSlot]     = useState(null)
  const [booking,          setBooking]          = useState(false)
  const [loadingSlots,     setLoadingSlots]     = useState(false)

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchProvider(); checkFav() }, [])

  const fetchProvider = async () => {
    try {
      const res = await axios.get(`${API}/customer/providers/${providerId}`, { headers })
      setProvider(res.data.provider)
      setLocations(res.data.locations   || [])
      setServices(res.data.services     || [])
      setStaff(res.data.staff           || [])
      setAllResources(res.data.resources || []) // ← backend doit retourner les resources
      setRatings(res.data.ratings       || [])
      if (res.data.locations?.length === 1) {
        setSelectedLocation(res.data.locations[0])
        setStep(2)
      }
    } catch { toast.error('Erreur de chargement') }
    finally  { setLoading(false) }
  }

  const checkFav = async () => {
    try {
      const res = await axios.get(`${API}/customer/favorites`, { headers })
      setIsFav((res.data || []).some(f => f.provider_id === providerId))
    } catch {}
  }

  const toggleFav = async () => {
    try {
      if (isFav) {
        await axios.delete(`${API}/customer/favorites/${providerId}`, { headers })
        setIsFav(false); toast.success('Retire des favoris')
      } else {
        await axios.post(`${API}/customer/favorites/${providerId}`, {}, { headers })
        setIsFav(true); toast.success('Ajoute aux favoris')
      }
    } catch { toast.error('Erreur') }
  }

  const fetchStaffSlots = async (date, staffId) => {
    setLoadingSlots(true)
    try {
      let url = `${API}/customer/providers/${providerId}/slots?date=${date}`
      if (staffId) url += `&staff_id=${staffId}`
      const res = await axios.get(url, { headers })
      setSlots(res.data || [])
    } catch { setSlots([]) }
    finally { setLoadingSlots(false) }
  }

  const fetchResourceSlots = async (date, resourceId) => {
    setLoadingSlots(true)
    try {
      const url = `${API}/customer/providers/${providerId}/slots?date=${date}&resource_id=${resourceId}`
      const res = await axios.get(url, { headers })
      setResourceSlots(res.data || [])
    } catch { setResourceSlots([]) }
    finally { setLoadingSlots(false) }
  }

  // Intersection staff + resource OU juste resource (restaurant)
  const getDisplaySlots = () => {
    const isNoStaff = NO_STAFF_TYPES.includes(provider?.type)
    if (isNoStaff) {
      // Restaurant → créneaux de la resource directement
      return resourceSlots
    }
    if (!selectedResource) return slots
    // Auto-école → intersection staff + resource
    return slots.filter(s =>
      resourceSlots.some(rs => fmtTime(rs.start_time) === fmtTime(s.start_time))
    )
  }

  const handleLocationSelect = (loc) => {
    setSelectedLocation(loc)
    setSelectedService(null)
    setSelectedStaff(null)
    setSelectedResource(null)
    setSelectedDate('')
    setSlots([])
    setResourceSlots([])
    setSelectedSlot(null)
    setStep(2)
  }

  const handleStaffSelect = (s) => {
    setSelectedStaff(s)
    setSelectedResource(null)
    setSelectedSlot(null)
    setSlots([])
    setResourceSlots([])
    setSelectedDate('')
  }

  const handleResourceSelect = (r) => {
    setSelectedResource(r)
    setSelectedSlot(null)
    setSelectedDate('')
    setSlots([])
    setResourceSlots([])
  }

  const handleDateChange = async (date) => {
    setSelectedDate(date)
    setSelectedSlot(null)
    const isNoStaff = NO_STAFF_TYPES.includes(provider?.type)
    if (isNoStaff) {
      // Restaurant → charger uniquement les créneaux de la resource
      if (selectedResource) await fetchResourceSlots(date, selectedResource.resource_id)
    } else {
      // Auto-école / gym / coiffure → charger créneaux staff
      await fetchStaffSlots(date, selectedStaff?.staff_id)
      // + créneaux resource si choisie
      if (selectedResource) await fetchResourceSlots(date, selectedResource.resource_id)
    }
  }

  const handleBook = async () => {
    if (!selectedService || !selectedSlot) return toast.error('Choisissez un service et un creneau')
    try {
      setBooking(true)
      await axios.post(`${API}/customer/book`, {
        provider_id: providerId,
        service_id:  selectedService.service_id,
        slot_id:     selectedSlot.slot_id,
        start_time:  selectedSlot.start_time,
        end_time:    selectedSlot.end_time,
        staff_id:    selectedStaff?.staff_id       || null,
        location_id: selectedLocation?.location_id || null,
        resource_id: selectedResource?.resource_id || null,
      }, { headers })
      toast.success('RDV reserve')
      navigate('/customer/appointments')
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
    finally { setBooking(false) }
  }

  const isNoStaffType    = provider ? NO_STAFF_TYPES.includes(provider.type)      : false
  const isResourceVisible = provider ? RESOURCE_VISIBLE_TYPES.includes(provider.type) : false

  const siteStaff = selectedLocation
    ? staff.filter(s => s.location_id === selectedLocation.location_id)
    : []

  // Resources du site sélectionné (pour restaurant)
  const siteResources = selectedLocation
    ? allResources.filter(r => r.location_id === selectedLocation.location_id && r.status === 'active')
    : []

  // Resources visibles pour le client après choix du staff (auto-école)
  const staffHasResources = isResourceVisible && !isNoStaffType && (selectedStaff?.resources?.length > 0)

  // Quand afficher la date ?
  const showDate = isNoStaffType
    ? !!selectedResource                                           // Restaurant → resource obligatoire d'abord
    : (selectedStaff || siteStaff.length === 0)                   // Autres → staff choisi
      && (!staffHasResources || selectedResource)                  // + resource si nécessaire

  const displaySlots = getDisplaySlots()
  const t = provider ? getType(provider.type) : null

  if (loading) return (
    <CustomerLayout>
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    </CustomerLayout>
  )

  return (
    <CustomerLayout>
      <div className="max-w-2xl mx-auto pb-10">

        {/* Retour */}
        <button onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 mb-4 text-sm font-medium transition-all"
          style={{ color: 'rgba(255,255,255,0.55)' }}
          onMouseEnter={e => e.currentTarget.style.color = 'white'}
          onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.55)'}>
          <ChevronLeft size={17} /> Retour
        </button>

        {/* Hero */}
        {provider && t && (
          <div className="rounded-3xl overflow-hidden mb-5"
            style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}>
            <div className="h-24 relative" style={{ background: t.grad }}>
              <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 80% 50%, white 0%, transparent 60%)' }} />
              <button onClick={toggleFav}
                className="absolute top-3 right-3 w-9 h-9 rounded-xl flex items-center justify-center transition-all"
                style={{ background: isFav ? 'rgba(239,68,68,0.90)' : 'rgba(255,255,255,0.25)', border: '1px solid rgba(255,255,255,0.35)' }}>
                <Heart size={16} className={isFav ? 'fill-white text-white' : 'text-white'} />
              </button>
            </div>
            <div className="px-5 pb-5 -mt-8 relative">
              {(() => { const IconComp = t.Icon; return (
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3 shadow-xl"
                  style={{ background: t.grad, border: '3px solid rgba(255,255,255,0.20)' }}>
                  <IconComp className="w-8 h-8 text-white" />
                </div>
              )})()}
              <h1 className="text-xl font-black text-white">{provider.name}</h1>
              <p className="text-sm mt-0.5" style={{ color: 'rgba(255,255,255,0.60)' }}>{t.label}</p>
              {parseFloat(provider.avg_global) > 0 && (
                <div className="flex items-center gap-2 mt-1.5">
                  <Stars value={parseFloat(provider.avg_global)} />
                  <span className="text-amber-400 text-sm font-bold">{parseFloat(provider.avg_global).toFixed(1)}</span>
                  <span className="text-xs" style={{ color: 'rgba(255,255,255,0.40)' }}>({provider.total_ratings} avis)</span>
                </div>
              )}
              {(provider.address || provider.phone) && (
                <div className="flex flex-wrap gap-3 mt-3">
                  {provider.address && <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.55)' }}><MapPin size={11} /> {provider.address}</span>}
                  {provider.phone   && <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.55)' }}><Phone size={11} /> {provider.phone}</span>}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-2xl mb-5"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
          {[
            { key: 'booking',   label: 'Reserver' },
            { key: 'portfolio', label: 'Portfolio' },
            { key: 'avis',      label: `Avis (${ratings.length})` },
          ].map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={activeTab === tab.key
                ? { background: 'rgba(59,130,246,0.25)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.40)' }
                : { color: 'rgba(255,255,255,0.55)' }}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* ══════════ TAB RESERVER ══════════ */}
        {activeTab === 'booking' && (
          <div className="space-y-4">

            {/* Étape 1 — Site */}
            {step === 1 && (
              <div className="space-y-3">
                <h2 className="font-bold text-white">Choisissez un site</h2>
                {locations.map(loc => (
                  <div key={loc.location_id} onClick={() => handleLocationSelect(loc)}
                    className="rounded-2xl p-4 cursor-pointer transition-all"
                    style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}
                    onMouseEnter={e => { e.currentTarget.style.background='rgba(255,255,255,0.13)'; e.currentTarget.style.borderColor='rgba(59,130,246,0.40)' }}
                    onMouseLeave={e => { e.currentTarget.style.background='rgba(255,255,255,0.09)'; e.currentTarget.style.borderColor='rgba(255,255,255,0.18)' }}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-white">{loc.name}</p>
                        {loc.city && <p className="flex items-center gap-1 text-sm mt-1" style={{ color: 'rgba(255,255,255,0.60)' }}><MapPin size={12} /> {loc.city}{loc.address && ` - ${loc.address}`}</p>}
                        {loc.phone && <p className="flex items-center gap-1 text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.45)' }}><Phone size={11} /> {loc.phone}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        {loc.next_slot
                          ? <p className="text-xs font-medium" style={{ color: '#34d399' }}><Clock size={10} className="inline mr-1" />{fmtNextSlot(loc.next_slot)}</p>
                          : <p className="text-xs" style={{ color: 'rgba(255,255,255,0.30)' }}>Aucun creneau</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Étape 2 — Service */}
            {step === 2 && (
              <div className="space-y-3">
                {locations.length > 1 && (
                  <button onClick={() => setStep(1)} className="text-sm text-blue-400 hover:text-blue-300">← Changer de site</button>
                )}
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl"
                  style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.25)' }}>
                  <MapPin size={14} className="text-blue-400 shrink-0" />
                  <div>
                    <p className="font-semibold text-blue-300 text-sm">{selectedLocation?.name}</p>
                    {selectedLocation?.city && <p className="text-xs" style={{ color: 'rgba(147,197,253,0.70)' }}>{selectedLocation.city}</p>}
                  </div>
                </div>
                <h2 className="font-bold text-white">Choisissez un espace</h2>
                {services.map(service => (
                  <div key={service.service_id}
                    onClick={() => { setSelectedService(service); setStep(3) }}
                    className="rounded-2xl p-4 cursor-pointer transition-all"
                    style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}
                    onMouseEnter={e => { e.currentTarget.style.background='rgba(255,255,255,0.13)'; e.currentTarget.style.borderColor='rgba(59,130,246,0.40)' }}
                    onMouseLeave={e => { e.currentTarget.style.background='rgba(255,255,255,0.09)'; e.currentTarget.style.borderColor='rgba(255,255,255,0.18)' }}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-white">{service.name}</p>
                        <div className="flex items-center gap-3 text-sm mt-1" style={{ color: 'rgba(255,255,255,0.60)' }}>
                          <span className="flex items-center gap-1"><Clock size={12} /> {service.duration} min</span>
                          {service.price_type === 'consumption' ? (
                            <span className="font-semibold" style={{ color: '#fb923c' }}>💵 Paiement sur place</span>
                          ) : (
                            <span className="font-bold text-blue-400">{service.price} DT</span>
                          )}
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center"
                        style={{ background: 'rgba(59,130,246,0.18)', border: '1px solid rgba(59,130,246,0.30)' }}>
                        <ChevronLeft size={16} className="rotate-180 text-blue-400" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Étape 3 — Staff + Resource + Date + Créneaux */}
            {step === 3 && (
              <div className="space-y-4">
                <button onClick={() => setStep(2)} className="text-sm text-blue-400 hover:text-blue-300">← Changer d'espace</button>

                {/* Recap service */}
                <div className="rounded-xl px-4 py-3 text-sm"
                  style={{ background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.25)' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-blue-300">{selectedService?.name}</span>
                    <span style={{ color: 'rgba(147,197,253,0.70)' }}>
                      {selectedService?.duration} min —{' '}
                      {selectedService?.price_type === 'consumption' ? '💵 Paiement sur place' : `${selectedService?.price} DT`}
                    </span>
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'rgba(147,197,253,0.60)' }}>📍 {selectedLocation?.name}</p>
                </div>

                {/* ── CAS RESTAURANT : pas de staff → choisir table directement ── */}
                {isNoStaffType && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Package size={16} style={{ color: '#fb923c' }} />
                      <h2 className="font-bold text-white">Choisissez une table ou un espace</h2>
                    </div>
                    {siteResources.length === 0 ? (
                      <div className="text-center py-6 rounded-2xl"
                        style={{ background: 'rgba(255,255,255,0.06)', border: '1px dashed rgba(255,255,255,0.18)' }}>
                        <p className="text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>Aucun espace disponible sur ce site</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        {siteResources.map(r => {
                          const isSelected = selectedResource?.resource_id === r.resource_id
                          return (
                            <div key={r.resource_id} onClick={() => handleResourceSelect(r)}
                              className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all"
                              style={isSelected
                                ? { background: 'rgba(251,146,60,0.20)', border: '1px solid rgba(251,146,60,0.50)' }
                                : { background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}
                              onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background='rgba(251,146,60,0.10)' }}
                              onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background='rgba(255,255,255,0.09)' }}>
                              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                                style={{ background: 'rgba(251,146,60,0.20)', border: '1px solid rgba(251,146,60,0.35)' }}>
                                {getResourceIcon(r.type)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-white text-sm truncate">{r.name}</p>
                                {r.capacity && (
                                  <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.50)' }}>
                                    {r.capacity} personne(s)
                                  </p>
                                )}
                              </div>
                              {isSelected && <Check size={16} className="shrink-0" style={{ color: '#fb923c' }} />}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ── CAS NORMAL (auto-école, gym...) : choisir staff ── */}
                {!isNoStaffType && siteStaff.length > 0 && (
                  <div>
                    <h2 className="font-bold text-white mb-3">Choisissez un employe</h2>
                    <div className="grid grid-cols-2 gap-3">
                      {siteStaff.map(s => {
                        const isSelected = selectedStaff?.staff_id === s.staff_id
                        const resources  = s.resources || []
                        return (
                          <div key={s.staff_id} onClick={() => handleStaffSelect(s)}
                            className="flex flex-col gap-2 p-3 rounded-xl cursor-pointer transition-all"
                            style={isSelected
                              ? { background: 'rgba(59,130,246,0.18)', border: '1px solid rgba(59,130,246,0.45)' }
                              : { background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}
                            onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background='rgba(255,255,255,0.13)' }}
                            onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background='rgba(255,255,255,0.09)' }}>
                            <div className="flex items-center gap-2">
                              <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-blue-300 shrink-0"
                                style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>
                                {s.name?.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-white text-sm truncate">{s.name}</p>
                                {s.role && <p className="text-xs truncate" style={{ color: 'rgba(255,255,255,0.50)' }}>{s.role}</p>}
                              </div>
                            </div>
                            {isResourceVisible && resources.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                                {resources.map(r => (
                                  <span key={r.resource_id}
                                    className="text-xs px-1.5 py-0.5 rounded-full flex items-center gap-1"
                                    style={{ background: 'rgba(139,92,246,0.20)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.30)' }}>
                                    {getResourceIcon(r.type)} {r.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* ── Choix resource après staff (auto-école) ── */}
                {!isNoStaffType && selectedStaff && staffHasResources && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Package size={16} style={{ color: '#a78bfa' }} />
                      <h2 className="font-bold text-white">Choisissez une ressource</h2>
                    </div>
                    <div className="rounded-xl p-3 mb-3 text-xs"
                      style={{ background: 'rgba(139,92,246,0.10)', border: '1px solid rgba(139,92,246,0.22)', color: 'rgba(196,181,253,0.80)' }}>
                      Les creneaux seront ceux ou <strong>{selectedStaff.name}</strong> ET la ressource sont libres en meme temps.
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {selectedStaff.resources.map(r => {
                        const isSelected = selectedResource?.resource_id === r.resource_id
                        return (
                          <div key={r.resource_id} onClick={() => handleResourceSelect(r)}
                            className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all"
                            style={isSelected
                              ? { background: 'rgba(139,92,246,0.22)', border: '1px solid rgba(139,92,246,0.50)' }
                              : { background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}
                            onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background='rgba(139,92,246,0.12)' }}
                            onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background='rgba(255,255,255,0.09)' }}>
                            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                              style={{ background: 'rgba(139,92,246,0.22)', border: '1px solid rgba(139,92,246,0.35)' }}>
                              {getResourceIcon(r.type)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-white text-sm truncate">{r.name}</p>
                              {r.type && <p className="text-xs truncate capitalize" style={{ color: 'rgba(255,255,255,0.50)' }}>{r.type}</p>}
                            </div>
                            {isSelected && <Check size={16} className="shrink-0 text-violet-400 ml-auto" />}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* ── Date ── */}
                {showDate && (
                  <div>
                    <h2 className="font-bold text-white mb-3">Choisissez une date</h2>
                    <input type="date" value={selectedDate}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={e => {
                        const chosen = new Date(e.target.value)
                        const today  = new Date(); today.setHours(0,0,0,0)
                        if (chosen < today) { toast.error('Date passee impossible'); return }
                        handleDateChange(e.target.value)
                      }}
                      className="w-full border rounded-2xl px-4 py-3.5 text-sm text-white outline-none"
                      style={{ background: 'rgba(255,255,255,0.09)', borderColor: 'rgba(255,255,255,0.18)' }} />
                  </div>
                )}

                {/* ── Créneaux ── */}
                {selectedDate && showDate && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="font-bold text-white">
                        Creneaux disponibles
                        {selectedStaff && <span className="font-normal ml-2 text-sm text-blue-400">— {selectedStaff.name}</span>}
                        {selectedResource && <span className="font-normal ml-1 text-sm" style={{ color: isNoStaffType ? '#fb923c' : '#c4b5fd' }}>· {selectedResource.name}</span>}
                      </h2>
                      <span className="text-xs px-2 py-1 rounded-full"
                        style={{ background: 'rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.60)' }}>
                        {displaySlots.length} dispo
                      </span>
                    </div>

                    {loadingSlots ? (
                      <div className="grid grid-cols-4 gap-2">
                        {[1,2,3,4,5,6,7,8].map(i => (
                          <div key={i} className="h-10 rounded-xl animate-pulse" style={{ background: 'rgba(255,255,255,0.08)' }} />
                        ))}
                      </div>
                    ) : displaySlots.length === 0 ? (
                      <div className="text-center py-8 rounded-2xl"
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
                        <Calendar size={28} className="mx-auto mb-2" style={{ color: 'rgba(255,255,255,0.25)' }} />
                        <p className="text-sm mb-1" style={{ color: 'rgba(255,255,255,0.50)' }}>
                          Aucun creneau disponible ce jour
                        </p>
                        <p className="text-xs" style={{ color: 'rgba(255,255,255,0.35)' }}>Essayez une autre date</p>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-4 gap-2 mb-4">
                          {displaySlots.map(slot => (
                            <button key={slot.slot_id} onClick={() => setSelectedSlot(slot)}
                              className="py-2.5 rounded-xl text-sm font-medium border transition-all"
                              style={selectedSlot?.slot_id === slot.slot_id
                                ? { background: '#3b82f6', color: 'white', borderColor: '#3b82f6' }
                                : { background: 'rgba(255,255,255,0.09)', color: 'rgba(255,255,255,0.75)', borderColor: 'rgba(255,255,255,0.18)' }}>
                              {fmtTime(slot.start_time)}
                            </button>
                          ))}
                        </div>
                        {selectedSlot && (
                          <button onClick={() => setStep(4)}
                            className="w-full bg-blue-500 hover:bg-blue-400 text-white py-3.5 rounded-2xl font-semibold text-sm transition-all">
                            Continuer →
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Étape 4 — Confirmation */}
            {step === 4 && (
              <div className="space-y-4">
                <button onClick={() => setStep(3)} className="text-sm text-blue-400 hover:text-blue-300">← Changer de creneau</button>
                <h2 className="font-bold text-white">Confirmez votre reservation</h2>
                <div className="rounded-2xl p-5 space-y-3"
                  style={{ background: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.18)' }}>
                  {[
                    { label: 'Etablissement', value: provider?.name },
                    { label: 'Site',          value: `${selectedLocation?.name}${selectedLocation?.city ? ` - ${selectedLocation.city}` : ''}` },
                    { label: 'Service',        value: selectedService?.name },
                    selectedStaff    ? { label: 'Employe',   value: selectedStaff.name } : null,
                    selectedResource ? { label: 'Resource', value: `${getResourceIcon(selectedResource.type)} ${selectedResource.name}${selectedResource.capacity ? ` (${selectedResource.capacity} pers.)` : ''}` } : null,
                    { label: 'Date',  value: new Date(selectedDate).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) },
                    { label: 'Heure', value: `${fmtTime(selectedSlot?.start_time)} → ${fmtTime(selectedSlot?.end_time)}` },
                    { label: 'Duree', value: `${selectedService?.duration} min` },
                  ].filter(Boolean).map(({ label, value }) => (
                    <div key={label} className="flex justify-between text-sm">
                      <span style={{ color: 'rgba(255,255,255,0.55)' }}>{label}</span>
                      <span className="font-medium text-white">{value}</span>
                    </div>
                  ))}
                  <div className="flex justify-between items-center pt-3"
                    style={{ borderTop: '1px solid rgba(255,255,255,0.15)' }}>
                    <span className="font-bold text-white">Total a payer</span>
                    {selectedService?.price_type === 'consumption' ? (
                      <span className="font-bold text-lg" style={{ color: '#fb923c' }}>
                        💵 Paiement sur place
                      </span>
                    ) : (
                      <span className="font-bold text-blue-400 text-lg">{selectedService?.price} DT</span>
                    )}
                  </div>
                </div>
                <div className="rounded-xl px-4 py-3 text-xs"
                  style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)', color: '#fbbf24' }}>
                  💵 {selectedService?.price_type === 'consumption'
                    ? 'Le montant sera regle directement au prestataire lors du rendez-vous.'
                    : 'Le paiement se fait sur place lors de votre rendez-vous.'}
                </div>
                <button onClick={handleBook} disabled={booking}
                  className="w-full bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white py-4 rounded-2xl font-bold text-base transition-all">
                  {booking
                    ? <span className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Reservation...
                      </span>
                    : 'Confirmer la reservation'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ══════════ TAB PORTFOLIO ══════════ */}
        {activeTab === 'portfolio' && (
          <div className="space-y-5">
            {locations.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><MapPin size={15} className="text-blue-400" /> Nos sites</h2>
                <div className="space-y-3">
                  {locations.map(loc => (
                    <div key={loc.location_id} className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
                      <p className="font-semibold text-white">{loc.name}</p>
                      {loc.city  && <p className="text-xs mt-1 flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.60)' }}><MapPin size={11} /> {loc.city}{loc.address && ` - ${loc.address}`}</p>}
                      {loc.phone && <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.50)' }}><Phone size={11} /> {loc.phone}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {services.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><Tag size={15} className="text-emerald-400" /> Espaces & Tarifs</h2>
                <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(255,255,255,0.15)' }}>
                  {services.map((s, i) => (
                    <div key={s.service_id} className="flex items-center justify-between px-4 py-3.5"
                      style={{ borderTop: i > 0 ? '1px solid rgba(255,255,255,0.08)' : 'none', background: i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.04)' }}>
                      <div>
                        <p className="text-sm font-semibold text-white">{s.name}</p>
                        <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: 'rgba(255,255,255,0.50)' }}><Clock size={10} /> {s.duration} min</p>
                      </div>
                      <span className="text-base font-black" style={{ color: s.price > 0 ? '#60a5fa' : '#34d399' }}>
                        {s.price > 0 ? `${s.price} DT` : 'Gratuit'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {allResources.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><Package size={15} className="text-orange-400" /> Nos espaces disponibles</h2>
                <div className="grid grid-cols-2 gap-3">
                  {allResources.filter(r => r.status === 'active').map(r => (
                    <div key={r.resource_id} className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
                      <div className="text-2xl mb-2">{getResourceIcon(r.type)}</div>
                      <p className="font-semibold text-white text-sm">{r.name}</p>
                      {r.capacity && <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.50)' }}>{r.capacity} personne(s)</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {provider && parseFloat(provider.avg_global) > 0 && (
              <div>
                <h2 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><Star size={15} className="text-amber-400" /> Qualite globale</h2>
                <div className="rounded-2xl p-4 space-y-3" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
                  {DIMS.map(dim => {
                    const val = parseFloat(provider[dim.key]) || 0
                    return val > 0 ? (
                      <div key={dim.key} className="flex items-center gap-3">
                        <span className="text-xs w-36 shrink-0" style={{ color: 'rgba(255,255,255,0.65)' }}>{dim.label}</span>
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.10)' }}>
                          <div className="h-full rounded-full" style={{ width: `${(val/5)*100}%`, background: 'linear-gradient(90deg,#f97316,#ef4444)' }} />
                        </div>
                        <span className="text-xs font-bold text-amber-400 shrink-0 w-8 text-right">{val.toFixed(1)}</span>
                      </div>
                    ) : null
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════ TAB AVIS ══════════ */}
        {activeTab === 'avis' && (
          <div className="space-y-4">
            {ratings.length === 0 ? (
              <div className="text-center py-12 rounded-2xl" style={{ background: 'rgba(255,255,255,0.06)', border: '1px dashed rgba(255,255,255,0.18)' }}>
                <MessageSquare size={36} className="mx-auto mb-3" style={{ color: 'rgba(255,255,255,0.20)' }} />
                <p className="font-semibold text-white text-sm mb-1">Aucun avis pour l'instant</p>
              </div>
            ) : (
              <>
                {provider && parseFloat(provider.avg_global) > 0 && (
                  <div className="rounded-2xl p-4 flex items-center gap-5" style={{ background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.25)' }}>
                    <div className="text-center shrink-0">
                      <p className="text-4xl font-black text-amber-400">{parseFloat(provider.avg_global).toFixed(1)}</p>
                      <Stars value={parseFloat(provider.avg_global)} size={16} />
                      <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.50)' }}>{provider.total_ratings} avis</p>
                    </div>
                    <div className="flex-1 space-y-1.5">
                      {[5,4,3,2,1].map(n => {
                        const count = ratings.filter(r => Math.round(r.score_global) === n).length
                        const pct   = ratings.length > 0 ? (count / ratings.length) * 100 : 0
                        return (
                          <div key={n} className="flex items-center gap-2">
                            <span className="text-xs text-amber-400 shrink-0 w-3">{n}</span>
                            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.10)' }}>
                              <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs shrink-0 w-4" style={{ color: 'rgba(255,255,255,0.40)' }}>{count}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                {ratings.map(r => (
                  <div key={r.rating_id} className="rounded-2xl p-4" style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-blue-300" style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>
                          {r.customer_name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">{r.customer_name}</p>
                          {r.staff_name && <p className="text-xs" style={{ color: 'rgba(255,255,255,0.45)' }}>avec {r.staff_name}</p>}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <Stars value={r.score_global} size={13} />
                        <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.35)' }}>{fmtDate(r.submitted_at)}</p>
                      </div>
                    </div>
                    {r.comment && <p className="text-sm leading-relaxed" style={{ color: 'rgba(255,255,255,0.75)' }}>"{r.comment}"</p>}
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </CustomerLayout>
  )
}