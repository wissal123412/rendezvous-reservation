import { useState, useEffect } from 'react'
import ProviderLayout from '../../components/layout/ProviderLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Star, Eye, EyeOff, User } from 'lucide-react'

const API = 'http://localhost:5000/api'

const DIMENSIONS = [
  { key: 'quality',         label: 'Qualité' },
  { key: 'punctuality',     label: 'Ponctualité' },
  { key: 'communication',   label: 'Communication' },
  { key: 'professionalism', label: 'Professionnalisme' },
  { key: 'value_for_money', label: 'Rapport qualité/prix' },
]

const StarDisplay = ({ score, size = 14 }) => (
  <div className="flex gap-0.5">
    {[1,2,3,4,5].map(i => (
      <Star key={i} size={size}
        className={i <= score ? 'text-amber-400 fill-amber-400' : 'text-white/10 fill-white/5'} />
    ))}
  </div>
)

export default function RatingsPage() {
  const [ratings, setRatings] = useState([])
  const [stats, setStats]     = useState(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter]   = useState('all')

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchData() }, [filter])

  const fetchData = async () => {
    try {
      setLoading(true)
      let url = `${API}/ratings`
      if (filter === 'published') url += '?published=true'
      if (filter === 'pending')   url += '?published=false'
      const [ratingsRes, statsRes] = await Promise.all([
        axios.get(url, { headers }),
        axios.get(`${API}/ratings/stats`, { headers })
      ])
      setRatings(ratingsRes.data)
      setStats(statsRes.data)
    } catch { toast.error('Erreur de chargement') }
    finally  { setLoading(false) }
  }

  const handlePublish = async (id, publish) => {
    try {
      await axios.patch(`${API}/ratings/${id}/${publish ? 'publish' : 'unpublish'}`, {}, { headers })
      toast.success(publish ? 'Avis publié ✓' : 'Avis masqué')
      fetchData()
    } catch { toast.error('Erreur') }
  }

  const formatDate = (dt) => dt
    ? new Date(dt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
    : ''

  return (
    <ProviderLayout>
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Avis clients</h1>
          <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.55)' }}>
            {ratings.length} avis au total
          </p>
        </div>

        {/* Stats réputation */}
        {stats && parseFloat(stats.avg_global) > 0 && (
          <div className="rounded-2xl p-6 mb-6"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <div className="flex items-center gap-6 flex-wrap">
              <div className="text-center shrink-0">
                <p className="text-5xl font-bold text-white mb-2">
                  {parseFloat(stats.avg_global).toFixed(1)}
                </p>
                <StarDisplay score={Math.round(stats.avg_global)} size={20} />
                <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.40)' }}>
                  {stats.total_ratings} avis
                </p>
              </div>
              <div className="w-px h-20 shrink-0" style={{ background: 'rgba(255,255,255,0.12)' }} />
              <div className="flex-1 space-y-3 min-w-[200px]">
                {DIMENSIONS.map(dim => (
                  <div key={dim.key} className="flex items-center gap-3">
                    <span className="text-sm w-36 shrink-0" style={{ color: 'rgba(255,255,255,0.50)' }}>
                      {dim.label}
                    </span>
                    <div className="flex-1 rounded-full h-1.5"
                      style={{ background: 'rgba(255,255,255,0.08)' }}>
                      <div className="bg-amber-400 h-1.5 rounded-full transition-all"
                        style={{ width: `${(parseFloat(stats[`avg_${dim.key}`] || 0) / 5) * 100}%` }} />
                    </div>
                    <span className="text-sm font-medium w-8 shrink-0"
                      style={{ color: 'rgba(255,255,255,0.55)' }}>
                      {parseFloat(stats[`avg_${dim.key}`] || 0).toFixed(1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Filtres */}
        <div className="flex gap-2 mb-6">
          {[
            { key: 'all',       label: 'Tous' },
            { key: 'published', label: 'Publiés' },
            { key: 'pending',   label: 'En attente' },
          ].map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className="px-4 py-1.5 rounded-full text-sm font-medium transition-all"
              style={filter === f.key
                ? { background: '#3b82f6', color: 'white' }
                : { background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.65)' }
              }
              onMouseEnter={e => { if (filter !== f.key) e.currentTarget.style.background = 'rgba(255,255,255,0.12)' }}
              onMouseLeave={e => { if (filter !== f.key) e.currentTarget.style.background = 'rgba(255,255,255,0.07)' }}>
              {f.label}
            </button>
          ))}
        </div>

        {/* Liste */}
        {loading ? (
          <div className="space-y-4">
            {[1,2,3].map(i => (
              <div key={i} className="rounded-2xl h-24 animate-pulse"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }} />
            ))}
          </div>
        ) : ratings.length === 0 ? (
          <div className="text-center py-16 rounded-2xl"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <Star className="w-12 h-12 mx-auto mb-4" style={{ color: 'rgba(255,255,255,0.20)' }} />
            <p className="font-medium text-white mb-1">Aucun avis reçu</p>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>
              Les avis apparaîtront après les RDV terminés
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {ratings.map(rating => (
              <div key={rating.rating_id}
                className="rounded-2xl p-5 transition-all"
                style={{
                  background: rating.is_published ? 'rgba(255,255,255,0.07)' : 'rgba(245,158,11,0.07)',
                  border: `1px solid ${rating.is_published ? 'rgba(255,255,255,0.15)' : 'rgba(245,158,11,0.25)'}`
                }}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">

                    {/* Client + Note globale */}
                    <div className="flex items-center gap-3 mb-3 flex-wrap">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-blue-300 shrink-0"
                        style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>
                        {rating.customer_name?.charAt(0).toUpperCase() || '?'}
                      </div>
                      <div>
                        <p className="font-semibold text-white">{rating.customer_name}</p>
                        {/* Service + Staff + Date */}
                        <div className="flex items-center gap-2 flex-wrap mt-0.5">
                          <span className="text-xs" style={{ color: 'rgba(255,255,255,0.50)' }}>
                            {rating.service_name}
                          </span>
                          {rating.staff_name && (
                            <>
                              <span style={{ color: 'rgba(255,255,255,0.25)' }}>·</span>
                              <span className="flex items-center gap-1 text-xs"
                                style={{ color: 'rgba(255,255,255,0.55)' }}>
                                <User className="w-3 h-3" />
                                {rating.staff_name}
                              </span>
                            </>
                          )}
                          {rating.appointment_date && (
                            <>
                              <span style={{ color: 'rgba(255,255,255,0.25)' }}>·</span>
                              <span className="text-xs" style={{ color: 'rgba(255,255,255,0.40)' }}>
                                {formatDate(rating.appointment_date)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-auto">
                        <StarDisplay score={rating.score_global} />
                        <span className="font-bold text-white">{rating.score_global}/5</span>
                      </div>
                    </div>

                    {/* Commentaire */}
                    {rating.comment && (
                      <p className="text-sm mb-3 italic px-3 py-2 rounded-xl"
                        style={{ color: 'rgba(255,255,255,0.70)', background: 'rgba(255,255,255,0.05)', borderLeft: '3px solid rgba(245,158,11,0.50)' }}>
                        "{rating.comment}"
                      </p>
                    )}

                    {/* Dimensions */}
                    <div className="flex gap-4 flex-wrap">
                      {DIMENSIONS.map(dim => rating[dim.key] > 0 && (
                        <div key={dim.key} className="flex items-center gap-1.5 text-xs"
                          style={{ color: 'rgba(255,255,255,0.40)' }}>
                          <span>{dim.label} :</span>
                          <StarDisplay score={rating[dim.key]} size={10} />
                          <span className="font-medium">{rating[dim.key]}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold"
                      style={rating.is_published
                        ? { background: 'rgba(16,185,129,0.20)', color: '#34d399', border: '1px solid rgba(16,185,129,0.35)' }
                        : { background: 'rgba(245,158,11,0.20)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.35)' }
                      }>
                      {rating.is_published ? 'Publié' : 'En attente'}
                    </span>

                    {rating.is_published ? (
                      <button onClick={() => handlePublish(rating.rating_id, false)}
                        className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg transition-all"
                        style={{ color: 'rgba(255,255,255,0.50)', border: '1px solid rgba(255,255,255,0.15)' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <EyeOff className="w-3 h-3" /> Masquer
                      </button>
                    ) : (
                      <button onClick={() => handlePublish(rating.rating_id, true)}
                        className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg transition-all"
                        style={{ color: '#60a5fa', border: '1px solid rgba(59,130,246,0.35)' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.15)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        <Eye className="w-3 h-3" /> Publier
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ProviderLayout>
  )
}