import { useState, useEffect } from 'react'
import CustomerLayout from '../../components/layout/CustomerLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Search, MapPin, Star, X, Heart, Clock, SlidersHorizontal, Scissors, Car, UtensilsCrossed, Dumbbell, Sparkles, Activity, Navigation, Loader, DollarSign } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'

const API = 'http://localhost:5000/api'

const TYPE_MAP = {
  hair_salon:     { label: 'Coiffure',   Icon: Scissors,        accent: '#818cf8', grad: 'linear-gradient(135deg,#6366f1,#4f46e5)' },
  driving_school: { label: 'Auto-École', Icon: Car,             accent: '#38bdf8', grad: 'linear-gradient(135deg,#0ea5e9,#0284c7)' },
  restaurant:     { label: 'Restaurant', Icon: UtensilsCrossed, accent: '#fb923c', grad: 'linear-gradient(135deg,#f97316,#ea580c)' },
  sport:          { label: 'Sport',      Icon: Activity,        accent: '#34d399', grad: 'linear-gradient(135deg,#10b981,#059669)' },
  gym:            { label: 'Gym',        Icon: Dumbbell,        accent: '#a78bfa', grad: 'linear-gradient(135deg,#8b5cf6,#7c3aed)' },
  beauty:         { label: 'Beauté',     Icon: Sparkles,        accent: '#f472b6', grad: 'linear-gradient(135deg,#ec4899,#db2777)' },
}
const getType = (type) => TYPE_MAP[type] || { label: type?.replace(/_/g,' ') || 'Autre', Icon: Star, accent: '#94a3b8', grad: 'linear-gradient(135deg,#475569,#334155)' }

const fmtNextSlot = (dt) => {
  if (!dt) return null
  const d = new Date(dt), now = new Date(), diff = Math.floor((d - now) / 86400000)
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  if (diff === 0) return "Aujourd'hui " + time
  if (diff === 1) return 'Demain ' + time
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + time
}

function ProviderCard({ provider, isFavorite, onToggleFavorite, onClick }) {
  const t = getType(provider.type)
  const IconComp = t.Icon
  const nextSlot = fmtNextSlot(provider.next_slot)
  const rating = parseFloat(provider.avg_global)
  const minPrice = parseFloat(provider.min_service_price)
  return (
    <div className="rounded-2xl overflow-hidden cursor-pointer transition-all"
      style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
      onMouseEnter={e => { e.currentTarget.style.background='rgba(255,255,255,0.10)'; e.currentTarget.style.borderColor=t.accent+'40'; e.currentTarget.style.transform='translateY(-1px)' }}
      onMouseLeave={e => { e.currentTarget.style.background='rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor='rgba(255,255,255,0.10)'; e.currentTarget.style.transform='translateY(0)' }}
      onClick={onClick}>
      <div className="h-1" style={{ background: t.grad }} />
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: t.grad }}>
            <IconComp className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-white truncate">{provider.name}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: t.accent+'18', color: t.accent, border: '1px solid '+t.accent+'28' }}>{t.label}</span>
                  {rating > 0 && (
                    <div className="flex items-center gap-0.5">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span className="text-xs font-bold text-amber-400">{rating.toFixed(1)}</span>
                      <span className="text-xs" style={{ color: 'rgba(255,255,255,0.30)' }}>({provider.total_ratings})</span>
                    </div>
                  )}
                  {minPrice > 0 && (
                    <span className="flex items-center gap-0.5 text-xs font-bold" style={{ color: '#34d399' }}>
                      à partir de {minPrice.toFixed(0)} DT
                    </span>
                  )}
                </div>
              </div>
              <button onClick={e => { e.stopPropagation(); onToggleFavorite(provider.provider_id) }}
                className="p-1.5 rounded-xl transition-all shrink-0"
                style={{ background: isFavorite ? 'rgba(239,68,68,0.18)' : 'rgba(255,255,255,0.07)', border: '1px solid '+(isFavorite ? 'rgba(239,68,68,0.30)' : 'rgba(255,255,255,0.12)') }}>
                <Heart className={'w-3.5 h-3.5 '+(isFavorite ? 'fill-red-400 text-red-400' : 'text-white/35')} />
              </button>
            </div>
            <div className="flex items-center gap-3 mt-2 flex-wrap">
              {provider.cities && <span className="flex items-center gap-1 text-xs" style={{ color: 'rgba(255,255,255,0.45)' }}><MapPin className="w-3 h-3" /> {provider.cities}</span>}
              {provider.distance_km != null && (
                <span className="flex items-center gap-1 text-xs font-semibold" style={{ color: '#34d399' }}>
                  📍 {parseFloat(provider.distance_km) < 1
                    ? `${Math.round(parseFloat(provider.distance_km) * 1000)} m`
                    : `${parseFloat(provider.distance_km).toFixed(1)} km`}
                </span>
              )}
              {nextSlot
                ? <span className="flex items-center gap-1 text-xs font-medium" style={{ color: '#60a5fa' }}><Clock className="w-3 h-3" /> {nextSlot}</span>
                : <span className="text-xs" style={{ color: 'rgba(255,255,255,0.22)' }}>Aucun créneau</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function SearchPage() {
  const [results,       setResults]       = useState([])
  const [providerTypes, setProviderTypes] = useState([])
  const [cities,        setCities]        = useState([])
  const [favorites,     setFavorites]     = useState([])
  const [loading,       setLoading]       = useState(false)
  const [searched,      setSearched]      = useState(false)
  const [showFilters,   setShowFilters]   = useState(false)
  const [query,         setQuery]         = useState('')
  const [selectedType,  setSelectedType]  = useState('')
  const [selectedCity,  setSelectedCity]  = useState('')
  const [sort,          setSort]          = useState('rating')
  const [focused,       setFocused]       = useState(false)
  const [gpsLoading,    setGpsLoading]    = useState(false)
  const [gpsUsed,       setGpsUsed]       = useState(false)
  // ── NOUVEAUX FILTRES ──
  const [minPrice,       setMinPrice]       = useState('')
  const [maxPrice,       setMaxPrice]       = useState('')
  const [minRating,      setMinRating]      = useState(0)
  const [availableToday, setAvailableToday] = useState(false)

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = localStorage.getItem('token')
  const headers = { Authorization: 'Bearer '+token }

  useEffect(() => { fetchInit() }, [])

  const handleGPS = () => {
    if (!navigator.geolocation) return toast.error('Geolocalisation non supportee')
    setGpsLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude: lat, longitude: lng } = position.coords
        try {
          setLoading(true); setSearched(true)
          const params = new URLSearchParams()
          params.append('lat', lat)
          params.append('lng', lng)
          params.append('radius', 10000)
          params.append('sort', 'distance')
          if (selectedType) params.append('type', selectedType)
          // Inclure les autres filtres
          if (minPrice)       params.append('min_price', minPrice)
          if (maxPrice)       params.append('max_price', maxPrice)
          if (minRating > 0)  params.append('min_rating', minRating)
          if (availableToday) params.append('available_today', 'true')
          const res = await axios.get(API+'/customer/providers?'+params, { headers })
          setResults(res.data || [])
          setGpsUsed(true)
          if ((res.data || []).length === 0)
            toast('Aucun prestataire dans un rayon de 10 km', { icon: '📍' })
          else
            toast.success(`${res.data.length} prestataire(s) pres de vous`)
        } catch { toast.error('Erreur de recherche') }
        finally { setLoading(false); setGpsLoading(false) }
      },
      (error) => {
        setGpsLoading(false)
        if (error.code === 1) toast.error('Autorisation refusee — activez la geolocalisation')
        else toast.error('Impossible de recuperer votre position')
      },
      { timeout: 10000, enableHighAccuracy: true }
    )
  }

  const fetchInit = async () => {
    const typeFromUrl = searchParams.get('type') || ''
    setSelectedType(typeFromUrl)
    await Promise.all([
      axios.get(API+'/customer/provider-types', { headers }).then(r => setProviderTypes(r.data||[])).catch(()=>{}),
      axios.get(API+'/customer/cities',         { headers }).then(r => setCities(r.data||[])).catch(()=>{}),
      axios.get(API+'/customer/favorites',      { headers }).then(r => setFavorites((r.data||[]).map(f=>f.provider_id))).catch(()=>{}),
    ])
    doSearch(typeFromUrl, '', '', 'rating')
  }

  const doSearch = async (type=selectedType, q=query, city=selectedCity, s=sort) => {
    try {
      setLoading(true); setSearched(true); setGpsUsed(false)
      const params = new URLSearchParams()
      if (type)           params.append('type', type)
      if (q)              params.append('q', q)
      if (city)           params.append('city', city)
      if (s)              params.append('sort', s)
      // ── NOUVEAUX PARAMETRES ──
      if (minPrice)       params.append('min_price', minPrice)
      if (maxPrice)       params.append('max_price', maxPrice)
      if (minRating > 0)  params.append('min_rating', minRating)
      if (availableToday) params.append('available_today', 'true')
      const res = await axios.get(API+'/customer/providers?'+params, { headers })
      setResults(res.data || [])
    } catch { toast.error('Erreur de recherche') } finally { setLoading(false) }
  }

  const handleToggleFavorite = async (providerId) => {
    const isFav = favorites.includes(providerId)
    try {
      if (isFav) { await axios.delete(API+'/customer/favorites/'+providerId, { headers }); setFavorites(p=>p.filter(id=>id!==providerId)); toast.success('Retiré des favoris') }
      else        { await axios.post(API+'/customer/favorites/'+providerId, {}, { headers }); setFavorites(p=>[...p,providerId]); toast.success('Ajouté aux favoris') }
    } catch { toast.error('Erreur') }
  }

  const clearAllFilters = () => {
    setQuery(''); setSelectedType(''); setSelectedCity(''); setSort('rating')
    setMinPrice(''); setMaxPrice(''); setMinRating(0); setAvailableToday(false)
    doSearch('','','','rating')
  }

  const hasActiveFilters = query || selectedType || selectedCity || sort !== 'rating' || minPrice || maxPrice || minRating > 0 || availableToday

  return (
    <CustomerLayout>
      <div className="max-w-2xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-white">Rechercher</h1>
          <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.45)' }}>Trouvez le prestataire qu'il vous faut</p>
        </div>

        {/* Bouton GPS */}
        <button onClick={handleGPS} disabled={gpsLoading}
          className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl text-sm font-semibold transition-all"
          style={{
            background: gpsUsed ? 'rgba(52,211,153,0.15)' : 'rgba(59,130,246,0.12)',
            border: '1px solid ' + (gpsUsed ? 'rgba(52,211,153,0.40)' : 'rgba(59,130,246,0.35)'),
            color: gpsUsed ? '#34d399' : '#60a5fa',
            opacity: gpsLoading ? 0.7 : 1
          }}>
          {gpsLoading
            ? <><Loader className="w-4 h-4 animate-spin" /> Localisation en cours...</>
            : gpsUsed
            ? <><Navigation className="w-4 h-4 fill-current" /> Prestataires proches — cliquer pour actualiser</>
            : <><Navigation className="w-4 h-4" /> Utiliser ma position GPS</>
          }
        </button>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
          <span className="text-xs" style={{ color: 'rgba(255,255,255,0.25)' }}>ou rechercher manuellement</span>
          <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
        </div>

        {/* Barre de recherche */}
        <div className="flex gap-2">
          <div className="flex-1 flex items-center gap-3 rounded-2xl px-4 py-3 transition-all"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid '+(focused ? 'rgba(59,130,246,0.50)' : 'rgba(255,255,255,0.12)') }}>
            <Search className="w-4 h-4 shrink-0" style={{ color: focused ? '#60a5fa' : 'rgba(255,255,255,0.35)' }} />
            <input type="text" placeholder="Nom, service, ville..." value={query}
              onChange={e => setQuery(e.target.value)}
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              onKeyDown={e => e.key === 'Enter' && doSearch()}
              className="flex-1 outline-none text-sm text-white bg-transparent placeholder-white/30" />
            {query && <button onClick={() => { setQuery(''); doSearch(selectedType,'',selectedCity,sort) }}><X className="w-3.5 h-3.5" style={{ color: 'rgba(255,255,255,0.35)' }} /></button>}
          </div>
          <button onClick={() => doSearch()} className="bg-blue-500 hover:bg-blue-400 text-white px-5 rounded-2xl font-semibold text-sm transition-all">Chercher</button>
          <button onClick={() => setShowFilters(!showFilters)} className="p-3 rounded-2xl transition-all"
            style={{ background: showFilters?'rgba(59,130,246,0.20)':'rgba(255,255,255,0.07)', border:'1px solid '+(showFilters?'rgba(59,130,246,0.40)':'rgba(255,255,255,0.12)'), color: showFilters?'#60a5fa':'rgba(255,255,255,0.50)' }}>
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* Filtres avancés */}
        {showFilters && (
          <div className="rounded-2xl p-4 space-y-5" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)' }}>
            
            {/* Ville */}
            {cities.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.35)' }}>Ville</p>
                <div className="flex gap-2 flex-wrap">
                  {cities.map(city => (
                    <button key={city} onClick={() => { const nc=selectedCity===city?'':city; setSelectedCity(nc); doSearch(selectedType,query,nc,sort) }}
                      className="px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                      style={selectedCity===city ? {background:'#3b82f6',color:'white'} : {background:'rgba(255,255,255,0.07)',color:'rgba(255,255,255,0.60)',border:'1px solid rgba(255,255,255,0.12)'}}>
                      {city}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ── NOUVEAU : Fourchette de prix ── */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.35)' }}>
                <DollarSign className="w-3 h-3 inline mr-1" />Fourchette de prix (DT)
              </p>
              <div className="flex gap-2 items-center">
                <input type="number" min="0" placeholder="Min" value={minPrice}
                  onChange={e => setMinPrice(e.target.value)}
                  className="flex-1 rounded-xl px-3 py-2 text-sm text-white outline-none"
                  style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }} />
                <span style={{ color: 'rgba(255,255,255,0.35)' }}>—</span>
                <input type="number" min="0" placeholder="Max" value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)}
                  className="flex-1 rounded-xl px-3 py-2 text-sm text-white outline-none"
                  style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button onClick={() => doSearch()}
                  className="px-3 py-2 rounded-xl text-xs font-semibold"
                  style={{ background: 'rgba(59,130,246,0.20)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.40)' }}>
                  OK
                </button>
              </div>
            </div>

            {/* ── NOUVEAU : Note minimale ── */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.35)' }}>Note minimale</p>
              <div className="flex gap-2">
                {[0,1,2,3,4,5].map(n => (
                  <button key={n} onClick={() => { setMinRating(n); doSearch() }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                    style={minRating===n
                      ? {background:'#f59e0b',color:'white'}
                      : {background:'rgba(255,255,255,0.07)',color:'rgba(255,255,255,0.60)',border:'1px solid rgba(255,255,255,0.12)'}}>
                    {n === 0 ? 'Toutes' : <>{n}+ <Star className="w-3 h-3 fill-current" /></>}
                  </button>
                ))}
              </div>
            </div>

            {/* ── NOUVEAU : Disponibilité ── */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.35)' }}>Disponibilité</p>
              <button onClick={() => { setAvailableToday(!availableToday); setTimeout(() => doSearch(), 0) }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                style={availableToday
                  ? {background:'#10b981',color:'white'}
                  : {background:'rgba(255,255,255,0.07)',color:'rgba(255,255,255,0.60)',border:'1px solid rgba(255,255,255,0.12)'}}>
                <Clock className="w-3 h-3" /> Disponible aujourd'hui
              </button>
            </div>

            {/* Tri */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: 'rgba(255,255,255,0.35)' }}>Trier par</p>
              <div className="flex gap-2 flex-wrap">
                {[
                  {key:'rating',     label:'⭐ Mieux notés'},
                  {key:'popular',    label:'🔥 Populaires'},
                  {key:'name',       label:'🔤 Nom'},
                  {key:'price_asc',  label:'💰 Moins chers'},
                  {key:'price_desc', label:'💎 Plus chers'},
                ].map(s => (
                  <button key={s.key} onClick={() => { setSort(s.key); doSearch(selectedType,query,selectedCity,s.key) }}
                    className="px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                    style={sort===s.key ? {background:'#3b82f6',color:'white'} : {background:'rgba(255,255,255,0.07)',color:'rgba(255,255,255,0.60)',border:'1px solid rgba(255,255,255,0.12)'}}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {hasActiveFilters && (
              <button onClick={clearAllFilters}
                className="text-xs" style={{ color: 'rgba(239,68,68,0.70)' }}>
                ✕ Effacer tous les filtres
              </button>
            )}
          </div>
        )}

        {/* Filtres par type */}
        <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
          <button onClick={() => { setSelectedType(''); doSearch('',query,selectedCity,sort) }}
            className="px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all shrink-0"
            style={selectedType==='' ? {background:'white',color:'#1e2d4a'} : {background:'rgba(255,255,255,0.07)',color:'rgba(255,255,255,0.60)',border:'1px solid rgba(255,255,255,0.12)'}}>
            Tous
          </button>
          {providerTypes.map(type => {
            const t = getType(type)
            const IconComp = t.Icon
            return (
              <button key={type} onClick={() => { const nt=selectedType===type?'':type; setSelectedType(nt); doSearch(nt,query,selectedCity,sort) }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all shrink-0"
                style={selectedType===type ? {background:t.grad,color:'white'} : {background:'rgba(255,255,255,0.07)',color:'rgba(255,255,255,0.60)',border:'1px solid rgba(255,255,255,0.12)'}}>
                <IconComp className="w-3.5 h-3.5" /> {t.label}
              </button>
            )
          })}
        </div>

        {/* Résultats */}
        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i=><div key={i} className="rounded-2xl h-24 animate-pulse" style={{background:'rgba(255,255,255,0.06)'}} />)}</div>
        ) : searched && results.length===0 ? (
          <div className="text-center py-14 rounded-2xl" style={{background:'rgba(255,255,255,0.04)',border:'1px dashed rgba(255,255,255,0.12)'}}>
            <Search className="w-10 h-10 mx-auto mb-3" style={{color:'rgba(255,255,255,0.18)'}} />
            <p className="font-semibold text-white mb-1">Aucun prestataire trouvé</p>
            <p className="text-sm" style={{color:'rgba(255,255,255,0.40)'}}>
              {gpsUsed ? 'Aucun prestataire dans un rayon de 10 km autour de vous' : 'Essayez d\'autres critères'}
            </p>
          </div>
        ) : results.length > 0 ? (
          <div>
            <p className="text-xs mb-3" style={{color:'rgba(255,255,255,0.35)'}}>
              {results.length} prestataire{results.length>1?'s':''} trouvé{results.length>1?'s':''}
              {gpsUsed && <span style={{color:'#34d399'}}> · triés par distance</span>}
              {sort === 'price_asc'  && <span style={{color:'#34d399'}}> · triés du moins cher</span>}
              {sort === 'price_desc' && <span style={{color:'#fbbf24'}}> · triés du plus cher</span>}
            </p>
            <div className="space-y-2.5">
              {results.map(provider => (
                <ProviderCard key={provider.provider_id} provider={provider}
                  isFavorite={favorites.includes(provider.provider_id)}
                  onToggleFavorite={handleToggleFavorite}
                  onClick={() => navigate('/customer/providers/'+provider.provider_id)} />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </CustomerLayout>
  )
}