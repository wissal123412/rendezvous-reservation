import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Calendar, Mail, Lock, Eye, EyeOff, ArrowRight, User, Building2, Shield } from 'lucide-react'

// ─── Styles centralisés ─────────────────────────────────────────
const ICON_INPUT = "flex items-center gap-2 border rounded-xl px-3 py-2.5 transition-all focus-within:border-white/50 focus-within:bg-white/20"
const ICON_INPUT_STYLE = { background: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.30)' }
const LABEL = "block text-sm font-semibold text-white mb-1.5"
const INPUT_TEXT = "bg-transparent outline-none text-sm text-white placeholder-white/60 w-full"

export default function LoginPage() {
  const navigate = useNavigate()
  const [role, setRole]                 = useState('customer')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading]           = useState(false)
  const [form, setForm]                 = useState({ email: '', password: '' })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.email || !form.password) return toast.error('Veuillez remplir tous les champs')
    setLoading(true)
    try {
      const endpoints = {
        customer: 'http://localhost:5000/api/auth/customer/login',
        provider: 'http://localhost:5000/api/auth/provider/login',
        admin:    'http://localhost:5000/api/auth/admin/login',
      }

      const res = await axios.post(endpoints[role], form)

      localStorage.setItem('token', res.data.token)
      localStorage.setItem('user', JSON.stringify(res.data.provider || res.data.customer || res.data.admin))
      localStorage.setItem('role', role)

      toast.success('Bienvenue ! 👋')

      if (role === 'provider') {
        navigate('/provider/dashboard')
      } else if (role === 'admin') {
        navigate('/admin/dashboard')
      } else {
        navigate('/customer/dashboard')
      }

    } catch (err) {
      const errorType = err.response?.data?.error_type
      const message   = err.response?.data?.message

      // ── CAS 1 : Compte introuvable → proposer l'inscription ──
      if (errorType === 'user_not_found') {
        // L'admin ne peut pas s'inscrire → message simple
        if (role === 'admin') {
          toast.error(message || "Aucun compte administrateur trouvé")
        } else {
          toast.error("Aucun compte trouvé. Redirection vers l'inscription...")
          // Redirige vers l'inscription en pré-remplissant l'email et le rôle
          setTimeout(() => {
            navigate('/register', { state: { email: form.email, role } })
          }, 1500)
        }
      }
      // ── CAS 2 : Mot de passe incorrect ──
      else if (errorType === 'wrong_password') {
        toast.error('Mot de passe incorrect. Veuillez réessayer.')
      }
      // ── CAS 3 : Compte désactivé ──
      else if (errorType === 'account_disabled') {
        toast.error(message || 'Ce compte est désactivé')
      }
      // ── Autres erreurs ──
      else {
        toast.error(message || 'Email ou mot de passe incorrect')
      }
    } finally {
      setLoading(false)
    }
  }

  const roles = [
    { key: 'customer', icon: User,      label: 'Client' },
    { key: 'provider', icon: Building2, label: 'Prestataire' },
    { key: 'admin',    icon: Shield,    label: 'Admin' },
  ]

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
        {/* Lien S'inscrire — represents <<extend>> Se connecter → S'inscrire */}
        <p className="text-sm text-white/85">
          Pas encore de compte ?{' '}
          <Link to="/register" className="text-blue-300 font-semibold hover:text-blue-200 transition-all underline-offset-2 hover:underline">
            S'inscrire
          </Link>
        </p>
      </nav>

      {/* Main */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="backdrop-blur-md rounded-2xl p-8 w-full max-w-md shadow-2xl"
          style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.25)' }}>

          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{ background: 'rgba(255,255,255,0.20)', border: '1px solid rgba(255,255,255,0.30)' }}>
              <Lock className="w-7 h-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-1">Connexion</h1>
            <p className="text-white/85 text-sm">Bon retour ! Connectez-vous à votre compte</p>
          </div>

          {/* Role selector */}
          <div className="flex gap-1 p-1 rounded-xl mb-8"
            style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)' }}>
            {roles.map(({ key, icon: Icon, label }) => (
              <button key={key} type="button" onClick={() => setRole(key)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                  role === key
                    ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}>
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Email */}
            <div>
              <label className={LABEL}>Adresse email</label>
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
              <label className={LABEL}>Mot de passe</label>
              <div className={ICON_INPUT} style={ICON_INPUT_STYLE}>
                <Lock className="w-4 h-4 text-white/70 shrink-0" />
                <input name="password" type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Votre mot de passe"
                  className={INPUT_TEXT} />
                <button type="button" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword
                    ? <EyeOff className="w-4 h-4 text-white/70 hover:text-white transition-all" />
                    : <Eye    className="w-4 h-4 text-white/70 hover:text-white transition-all" />
                  }
                </button>
              </div>
            </div>

            {/* Info admin */}
            {role === 'admin' && (
              <div className="rounded-xl px-4 py-3 flex items-start gap-2"
                style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.35)' }}>
                <Shield className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <p className="text-amber-200 text-xs">Accès réservé aux administrateurs de la plateforme.</p>
              </div>
            )}

            {/* Submit */}
            <button type="submit" disabled={loading}
              className="w-full bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white rounded-xl py-3.5 font-bold text-sm flex items-center justify-center gap-2 transition-all mt-2 shadow-lg shadow-blue-500/30">
              {loading
                ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <><span>Se connecter</span><ArrowRight className="w-4 h-4" /></>
              }
            </button>

            {/* Lien S'inscrire bas — second extend visible */}
            <p className="text-xs text-white/70 text-center mt-2">
              Vous n'avez pas encore de compte ?{' '}
              <Link to="/register" className="text-blue-300 font-semibold hover:text-blue-200 transition-all">
                Créez-en un
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}