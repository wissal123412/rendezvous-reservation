import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import {
  Calendar, User, Mail, Lock, Phone,
  MapPin, Building2, ChevronDown,
  Eye, EyeOff, ArrowRight, Check
} from 'lucide-react'

const BUSINESS_TYPES = [
  { value: 'restaurant',     label: '🍽️ Restaurant' },
  { value: 'hair_salon',     label: '✂️ Coiffure' },
  { value: 'driving_school', label: '🚗 Auto-école' },
  { value: 'gym',            label: '🏋️ Salle de sport' },
  { value: 'spa',            label: '💆 Spa & Bien-être' },
  { value: 'other',          label: '🏢 Autre' },
]

// ─── Styles centralisés ─────────────────────────────────────────
const ICON_INPUT = "flex items-center gap-2 border rounded-xl px-3 py-2.5 transition-all focus-within:border-white/50 focus-within:bg-white/20"
const ICON_INPUT_STYLE = { background: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.30)' }
const LABEL = "block text-sm font-semibold text-white mb-1.5"
const INPUT_TEXT = "bg-transparent outline-none text-sm text-white placeholder-white/60 w-full"

export default function RegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [role, setRole]                       = useState('customer')
  const [showPassword, setShowPassword]       = useState(false)
  const [loading, setLoading]                 = useState(false)
  const [showTypeDropdown, setShowTypeDropdown] = useState(false)
  const [form, setForm] = useState({
    name: '', email: '', password: '',
    phone: '', type: '', address: '', city: ''
  })

  // ── Pré-remplir l'email et le rôle si on vient de la page de connexion ──
  useEffect(() => {
    if (location.state?.email) {
      setForm(prev => ({ ...prev, email: location.state.email }))
    }
    if (location.state?.role && location.state.role !== 'admin') {
      setRole(location.state.role)
    }
  }, [location.state])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.password) return toast.error('Champs obligatoires manquants')
    if (form.password.length < 8)   return toast.error('Mot de passe trop court (8 min)')
    if (role === 'provider' && !form.type) return toast.error('Choisissez un type de business')

    setLoading(true)
    try {
      const endpoint = role === 'provider'
        ? 'http://localhost:5000/api/auth/provider/register'
        : 'http://localhost:5000/api/auth/customer/register'

      const payload = role === 'provider'
        ? { name: form.name, email: form.email, password: form.password, phone: form.phone, type: form.type, address: form.address }
        : { name: form.name, email: form.email, password: form.password, phone: form.phone, address: form.address, city: form.city }

      await axios.post(endpoint, payload)

      // ✅ COHÉRENT AVEC LE DIAGRAMME UC :
      // L'inscription NE connecte PAS automatiquement
      // L'utilisateur doit ensuite se connecter
      toast.success('Compte créé avec succès ! 🎉 Veuillez vous connecter')
      navigate('/login')

    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur lors de la création du compte')
    } finally {
      setLoading(false)
    }
  }

  const selectedType = BUSINESS_TYPES.find(t => t.value === form.type)

  const strength = form.password.length === 0 ? 0
    : form.password.length < 4 ? 1
    : form.password.length < 6 ? 2
    : form.password.length < 8 ? 3 : 4

  const strengthLabel  = ['', 'Trop court', 'Faible', 'Moyen', 'Fort ✓'][strength]
  const strengthColors = ['', 'bg-red-500', 'bg-orange-400', 'bg-amber-400', 'bg-emerald-400']

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(135deg, #1e2d4a 0%, #243552 50%, #1e2d4a 100%)' }}>

      {/* Background décoratif */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-400/15 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-violet-400/15 rounded-full blur-3xl" />
        <div className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
            backgroundSize: '60px 60px'
          }} />
      </div>

      {/* Navbar */}
      <nav className="relative z-10 px-6 py-4 flex items-center justify-between backdrop-blur-sm"
        style={{ borderBottom: '1px solid rgba(255,255,255,0.15)' }}>
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-blue-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Calendar className="w-5 h-5 text-white" />
          </div>
          <span className="font-extrabold text-xl text-white">
            RDV<span className="text-blue-400">Pro</span>
          </span>
        </Link>
        <p className="text-sm text-white/85">
          Déjà un compte ?{' '}
          <Link to="/login" className="text-blue-300 font-semibold hover:text-blue-200 transition-all underline-offset-2 hover:underline">
            Se connecter
          </Link>
        </p>
      </nav>

      {/* Main */}
      <div className="relative z-10 flex-1 flex items-start justify-center px-4 py-10">
        <div className="backdrop-blur-md rounded-2xl p-8 w-full max-w-lg shadow-2xl"
          style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.25)' }}>

          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{ background: 'rgba(255,255,255,0.20)', border: '1px solid rgba(255,255,255,0.30)' }}>
              <User className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-1">Créer un compte</h1>
            <p className="text-white/85 text-sm">Choisissez votre profil et inscrivez-vous</p>
          </div>

          {/* Role selector */}
          <div className="grid grid-cols-2 gap-3 mb-8">
            {[
              { key: 'customer', icon: User,      label: 'Client',      sub: 'Réserver des RDV' },
              { key: 'provider', icon: Building2, label: 'Prestataire', sub: 'Gérer mon activité' },
            ].map(({ key, icon: Icon, label, sub }) => (
              <button key={key} type="button" onClick={() => setRole(key)}
                className={`rounded-xl p-4 text-center transition-all`}
                style={{
                  border: role === key ? '2px solid rgba(59,130,246,0.70)' : '2px solid rgba(255,255,255,0.25)',
                  background: role === key ? 'rgba(59,130,246,0.20)' : 'rgba(255,255,255,0.10)'
                }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2"
                  style={{ background: role === key ? 'rgba(59,130,246,0.30)' : 'rgba(255,255,255,0.15)' }}>
                  <Icon className={`w-5 h-5 ${role === key ? 'text-blue-300' : 'text-white/80'}`} />
                </div>
                <p className={`text-sm font-bold ${role === key ? 'text-white' : 'text-white/85'}`}>{label}</p>
                <p className={`text-xs mt-1 ${role === key ? 'text-blue-200' : 'text-white/60'}`}>{sub}</p>
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">

            {/* Nom + Téléphone */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>
                  Nom complet <span className="text-red-300">*</span>
                </label>
                <div className={ICON_INPUT} style={ICON_INPUT_STYLE}>
                  <User className="w-4 h-4 text-white/70 shrink-0" />
                  <input name="name" value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="Votre nom"
                    className={INPUT_TEXT} />
                </div>
              </div>
              <div>
                <label className={LABEL}>Téléphone</label>
                <div className={ICON_INPUT} style={ICON_INPUT_STYLE}>
                  <Phone className="w-4 h-4 text-white/70 shrink-0" />
                  <input name="phone" value={form.phone}
                    onChange={e => setForm({ ...form, phone: e.target.value })}
                    placeholder="+216 XX XXX"
                    className={INPUT_TEXT} />
                </div>
              </div>
            </div>

            {/* Email */}
            <div>
              <label className={LABEL}>
                Adresse email <span className="text-red-300">*</span>
              </label>
              <div className={ICON_INPUT} style={ICON_INPUT_STYLE}>
                <Mail className="w-4 h-4 text-white/70 shrink-0" />
                <input name="email" type="email" value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="votre@email.com"
                  className={INPUT_TEXT} />
              </div>
            </div>

            {/* Mot de passe */}
            <div>
              <label className={LABEL}>
                Mot de passe <span className="text-red-300">*</span>
              </label>
              <div className={ICON_INPUT} style={ICON_INPUT_STYLE}>
                <Lock className="w-4 h-4 text-white/70 shrink-0" />
                <input name="password" type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 8 caractères"
                  className={INPUT_TEXT} />
                <button type="button" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword
                    ? <EyeOff className="w-4 h-4 text-white/70 hover:text-white transition-all" />
                    : <Eye    className="w-4 h-4 text-white/70 hover:text-white transition-all" />
                  }
                </button>
              </div>
              {form.password.length > 0 && (
                <div className="mt-2">
                  <div className="flex gap-1">
                    {[1,2,3,4].map(i => (
                      <div key={i} className={`h-1 flex-1 rounded-full transition-all ${
                        i <= strength ? strengthColors[strength] : 'bg-white/20'
                      }`} />
                    ))}
                  </div>
                  <p className="text-xs text-white/75 mt-1">{strengthLabel}</p>
                </div>
              )}
            </div>

            {/* Type business — Provider */}
            {role === 'provider' && (
              <div>
                <label className={LABEL}>
                  Type de business <span className="text-red-300">*</span>
                </label>
                <div className="relative">
                  <button type="button"
                    onClick={() => setShowTypeDropdown(!showTypeDropdown)}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 transition-all hover:bg-white/20"
                    style={{ background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.30)' }}>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-white/70" />
                      <span className={`text-sm ${selectedType ? 'text-white' : 'text-white/60'}`}>
                        {selectedType ? selectedType.label : 'Choisissez votre activité...'}
                      </span>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-white/70 transition-transform ${showTypeDropdown ? 'rotate-180' : ''}`} />
                  </button>

                  {showTypeDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-1 rounded-xl shadow-2xl z-10 overflow-hidden"
                      style={{ background: '#2a3d5c', border: '1px solid rgba(255,255,255,0.30)' }}>
                      {BUSINESS_TYPES.map(type => (
                        <button key={type.value} type="button"
                          onClick={() => { setForm({ ...form, type: type.value }); setShowTypeDropdown(false) }}
                          className={`w-full text-left px-4 py-3 text-sm flex items-center justify-between transition-all hover:bg-white/15 ${
                            form.type === type.value ? 'text-blue-300' : 'text-white'
                          }`}
                          style={form.type === type.value ? { background: 'rgba(59,130,246,0.25)' } : {}}>
                          {type.label}
                          {form.type === type.value && <Check className="w-4 h-4 text-blue-300" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick badges */}
                <div className="flex gap-2 flex-wrap mt-2">
                  {BUSINESS_TYPES.slice(0,4).map(type => (
                    <button key={type.value} type="button"
                      onClick={() => setForm({ ...form, type: type.value })}
                      className={`text-xs px-3 py-1 rounded-full transition-all ${
                        form.type === type.value
                          ? 'bg-blue-500 text-white'
                          : 'text-white/85 hover:text-white'
                      }`}
                      style={form.type === type.value
                        ? {}
                        : { background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.30)' }
                      }>
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Adresse + Ville */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Adresse</label>
                <div className={ICON_INPUT} style={ICON_INPUT_STYLE}>
                  <MapPin className="w-4 h-4 text-white/70 shrink-0" />
                  <input name="address" value={form.address}
                    onChange={e => setForm({ ...form, address: e.target.value })}
                    placeholder="Rue, numéro..."
                    className={INPUT_TEXT} />
                </div>
              </div>
              <div>
                <label className={LABEL}>Ville</label>
                <div className={ICON_INPUT} style={ICON_INPUT_STYLE}>
                  <MapPin className="w-4 h-4 text-white/70 shrink-0" />
                  <input name="city" value={form.city}
                    onChange={e => setForm({ ...form, city: e.target.value })}
                    placeholder="Tunis..."
                    className={INPUT_TEXT} />
                </div>
              </div>
            </div>

            {/* Submit */}
            <button type="submit" disabled={loading}
              className="w-full bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white rounded-xl py-3.5 font-bold text-sm flex items-center justify-center gap-2 transition-all mt-2 shadow-lg shadow-blue-500/30">
              {loading
                ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <><span>Créer mon compte</span><ArrowRight className="w-4 h-4" /></>
              }
            </button>

            <p className="text-xs text-white/70 text-center leading-relaxed">
              En créant un compte, vous acceptez nos{' '}
              <span className="text-blue-300 cursor-pointer hover:text-blue-200">Conditions d'utilisation</span>
              {' '}et notre{' '}
              <span className="text-blue-300 cursor-pointer hover:text-blue-200">Politique de confidentialité</span>
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}