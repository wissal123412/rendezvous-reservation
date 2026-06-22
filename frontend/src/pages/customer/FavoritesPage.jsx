import { useState, useEffect } from 'react'
import CustomerLayout from '../../components/layout/CustomerLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Heart, MapPin, Star, Trash2, Scissors, Car, UtensilsCrossed, Dumbbell, Sparkles, Activity } from 'lucide-react'
import { Link } from 'react-router-dom'

const API = 'http://localhost:5000/api'

const TYPE_MAP = {
  hair_salon:     { label: 'Coiffure',   Icon: Scissors,        accent: '#818cf8', grad: 'linear-gradient(135deg,#6366f1,#4f46e5)', light: 'rgba(99,102,241,0.12)'  },
  driving_school: { label: 'Auto-École', Icon: Car,             accent: '#38bdf8', grad: 'linear-gradient(135deg,#0ea5e9,#0284c7)', light: 'rgba(14,165,233,0.12)'  },
  restaurant:     { label: 'Restaurant', Icon: UtensilsCrossed, accent: '#fb923c', grad: 'linear-gradient(135deg,#f97316,#ea580c)', light: 'rgba(249,115,22,0.12)'  },
  sport:          { label: 'Sport',      Icon: Activity,        accent: '#34d399', grad: 'linear-gradient(135deg,#10b981,#059669)', light: 'rgba(16,185,129,0.12)'  },
  gym:            { label: 'Gym',        Icon: Dumbbell,        accent: '#a78bfa', grad: 'linear-gradient(135deg,#8b5cf6,#7c3aed)', light: 'rgba(139,92,246,0.12)'  },
  beauty:         { label: 'Beauté',     Icon: Sparkles,        accent: '#f472b6', grad: 'linear-gradient(135deg,#ec4899,#db2777)', light: 'rgba(236,72,153,0.12)'  },
}
const getType = (type) => TYPE_MAP[type] || { label: type?.replace(/_/g,' ')||'Autre', Icon: Star, accent: '#94a3b8', grad: 'linear-gradient(135deg,#475569,#334155)', light: 'rgba(71,85,105,0.12)' }

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState([])
  const [loading,   setLoading]   = useState(true)
  const token   = localStorage.getItem('token')
  const headers = { Authorization: 'Bearer '+token }

  useEffect(() => {
    axios.get(API+'/customer/favorites', { headers })
      .then(r => setFavorites(r.data||[]))
      .catch(() => toast.error('Erreur chargement'))
      .finally(() => setLoading(false))
  }, [])

  const removeFavorite = async (providerId) => {
    try {
      await axios.delete(API+'/customer/favorites/'+providerId, { headers })
      setFavorites(prev => prev.filter(f => f.provider_id !== providerId))
      toast.success('Retiré des favoris')
    } catch { toast.error('Erreur') }
  }

  return (
    <CustomerLayout>
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-7">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.18)', border: '1px solid rgba(239,68,68,0.28)' }}>
            <Heart size={18} className="fill-red-400 text-red-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Mes favoris</h1>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>
              {favorites.length} prestataire{favorites.length > 1 ? 's' : ''} sauvegardé{favorites.length > 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="rounded-2xl h-36 animate-pulse" style={{ background: 'rgba(255,255,255,0.06)' }} />)}
          </div>
        ) : favorites.length === 0 ? (
          <div className="text-center py-20 rounded-2xl" style={{ background: 'rgba(255,255,255,0.05)', border: '1px dashed rgba(255,255,255,0.12)' }}>
            <Heart size={44} className="mx-auto mb-4" style={{ color: 'rgba(255,255,255,0.15)' }} />
            <p className="text-white font-semibold mb-2">Aucun favori pour l'instant</p>
            <p className="text-sm mb-6" style={{ color: 'rgba(255,255,255,0.40)' }}>Explorez les prestataires et ajoutez-les à vos favoris</p>
            <Link to="/customer/search" className="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition-all">
              Rechercher un prestataire
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {favorites.map(fav => {
              const t = getType(fav.type)
              const IconComp = t.Icon
              return (
                <div key={fav.provider_id} className="rounded-2xl overflow-hidden transition-all"
                  style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.10)' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor=t.accent+'40'; e.currentTarget.style.background='rgba(255,255,255,0.09)' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor='rgba(255,255,255,0.10)'; e.currentTarget.style.background='rgba(255,255,255,0.06)' }}>
                  <div className="h-1" style={{ background: t.grad }} />
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: t.grad }}>
                          <IconComp className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{fav.name}</p>
                          <p className="text-xs font-medium mt-0.5" style={{ color: t.accent }}>{t.label}</p>
                        </div>
                      </div>
                      <button onClick={() => removeFavorite(fav.provider_id)}
                        className="p-1.5 rounded-xl transition-all shrink-0"
                        style={{ color: 'rgba(239,68,68,0.55)' }}
                        onMouseEnter={e => { e.currentTarget.style.background='rgba(239,68,68,0.15)'; e.currentTarget.style.color='#f87171' }}
                        onMouseLeave={e => { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='rgba(239,68,68,0.55)' }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {fav.address && (
                      <p className="flex items-center gap-1 text-xs mb-2" style={{ color: 'rgba(255,255,255,0.45)' }}>
                        <MapPin size={10} /> {fav.address}
                      </p>
                    )}
                    {parseFloat(fav.avg_global) > 0 && (
                      <div className="flex items-center gap-1.5 mb-3">
                        {[1,2,3,4,5].map(i => <Star key={i} size={10} className={i<=Math.round(fav.avg_global)?'fill-amber-400 text-amber-400':'text-white/15 fill-white/5'} />)}
                        <span className="text-xs font-bold text-amber-400">{parseFloat(fav.avg_global).toFixed(1)}</span>
                        <span className="text-xs" style={{ color: 'rgba(255,255,255,0.30)' }}>({fav.total_ratings} avis)</span>
                      </div>
                    )}
                    <Link to={'/customer/providers/'+fav.provider_id}
                      className="block w-full text-center py-2 rounded-xl text-sm font-semibold transition-all text-white"
                      style={{ background: 'rgba(59,130,246,0.18)', border: '1px solid rgba(59,130,246,0.30)' }}
                      onMouseEnter={e => e.currentTarget.style.background='rgba(59,130,246,0.30)'}
                      onMouseLeave={e => e.currentTarget.style.background='rgba(59,130,246,0.18)'}>
                      Prendre rendez-vous
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </CustomerLayout>
  )
}