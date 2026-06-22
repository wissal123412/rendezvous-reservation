import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Calendar, Clock, Star, MapPin, ArrowRight, Zap,Bot, Bell, Users } from 'lucide-react'

function useInView() {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setInView(true) },
      { threshold: 0.15 }
    )
    if (ref.current) obs.observe(ref.current)
    return () => obs.disconnect()
  }, [])
  return [ref, inView]
}

const FEATURES = [
  { icon: Calendar, title: 'Réservations intelligentes', desc: 'Créneaux automatiques, gestion des conflits, rappels SMS .', color: 'bg-blue-500' },
  { icon: Clock,    title: 'Disponibilités avancées',   desc: 'Règles récurrentes, exceptions, gestion multi-sites et multi-staff.', color: 'bg-violet-500' },
  { icon: Star,     title: 'Avis et réputation',        desc: 'Collecte automatique des avis, scores multi-dimensions, modération.', color: 'bg-amber-500' },
  { icon: MapPin,   title: 'Géolocalisation',           desc: 'Trouvez des prestataires à proximité avec la recherche GPS.', color: 'bg-emerald-500' },
  { icon: Bell,     title: 'Notifications auto',        desc: 'SMS, et push à chaque étape du rendez-vous.', color: 'bg-cyan-500' },
  { icon: Bot, title: 'Assistant intelligent', desc: 'Un assistant disponible 24h/24 pour répondre à vos questions, vous guider et simplifier vos tâches quotidiennes.', color: 'bg-blue-500' },
]

const STEPS_PROVIDER = [
  { icon: '🏢', title: 'Créez votre profil',       desc: 'Inscription en 2 minutes, configurez vos services et votre équipe.' },
  { icon: '📅', title: 'Personnalisez votre activité',  desc: 'Mettez en place votre espace professionnel selon vos besoins.'},
  { icon: '✅', title: 'Gérez vos rendez-vous',            desc: 'Suivez, confirmez et organisez facilement les demandes de vos clients.' },
]

const STEPS_CLIENT = [
  { icon: '🔍', title: 'Trouvez un prestataire',   desc: 'Explorez les prestataires disponibles, consultez leurs services et trouvez celui qui répond à vos besoins.' },
  { icon: '📲', title: 'Réservez en ligne',         desc: 'Planifiez votre rendez-vous facilement selon vos disponibilités.' },
  { icon: '⭐', title: 'Suivre vos rendez-vous',       desc: 'Consultez vos réservations et restez informé de leur statut .' },
]

const MÉTIERS = ['Coiffure', 'Auto-école', 'Restaurant', 'Sport', 'Beauté']

export default function HomePage() {
  const [featRef,    featInView]    = useInView()
  const [stepsRef,   stepsInView]   = useInView()
  const [metiersRef, metiersInView] = useInView()
  const [scrolled, setScrolled]     = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="min-h-screen text-white overflow-x-hidden"
      style={{ background: 'linear-gradient(135deg, #1e2d4a 0%, #243552 50%, #1e2d4a 100%)' }}>

      {/* Navbar */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-300 ${scrolled ? 'backdrop-blur-md shadow-lg' : 'bg-transparent'}`}
        style={scrolled ? { background: 'rgba(30,45,74,0.95)', borderBottom: '1px solid rgba(255,255,255,0.15)' } : {}}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-blue-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/40">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-xl text-white">RDV<span className="text-blue-400">Pro</span></span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-white/85 hover:text-white transition-colors text-sm font-medium">Fonctionnalités</a>
            <a href="#how" className="text-white/85 hover:text-white transition-colors text-sm font-medium">Comment ça marche</a>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-white/85 hover:text-white transition-colors px-4 py-2 text-sm font-medium">Connexion</Link>
            <Link to="/register" className="bg-blue-500 hover:bg-blue-400 text-white px-5 py-2 rounded-xl transition-all text-sm font-semibold shadow-lg shadow-blue-500/30">Commencer</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center px-6 pt-20">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-400/35 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-violet-400/35 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-cyan-400/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
          <div className="absolute inset-0 opacity-[0.07]"
            style={{ backgroundImage: 'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
        </div>

        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 backdrop-blur-sm rounded-full px-4 py-2 mb-8 animate-fade-in"
            style={{ background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.30)' }}>
            <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />
            <span className="text-white text-sm font-medium">Plateforme SaaS de réservation multi-métiers</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight tracking-tight text-white">
            Gérez vos
            <span className="relative mx-3">
              <span className="relative z-10 text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-violet-300">rendez-vous</span>
              <span className="absolute inset-x-0 bottom-1 h-3 bg-blue-400/25 rounded-lg" />
            </span>
            <br />intelligemment
          </h1>

          <p className="text-lg md:text-xl text-white/75 mb-10 max-w-2xl mx-auto leading-relaxed">
            La plateforme tout-en-un pour gérer vos rendez-vous, votre équipe et vos resources — quel que soit votre métier.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Link to="/register"
              className="group flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white px-8 py-4 rounded-2xl font-semibold text-lg transition-all shadow-2xl shadow-blue-500/40 hover:-translate-y-0.5">
              Démarrer gratuitement
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link to="/login"
              className="flex items-center gap-2 text-white hover:text-white px-8 py-4 rounded-2xl font-semibold text-lg transition-all hover:bg-white/15"
              style={{ border: '1px solid rgba(255,255,255,0.35)' }}>
              Se connecter
            </Link>
          </div>

          <div ref={metiersRef} className="flex flex-wrap justify-center gap-2">
            {MÉTIERS.map((m, i) => (
              <span key={m}
                className={`px-4 py-1.5 rounded-full text-sm text-white transition-all duration-500 ${metiersInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
                style={{ background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.28)', transitionDelay: `${i * 80}ms` }}>
                {m}
              </span>
            ))}
          </div>
        </div>

        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 animate-bounce">
          <div className="w-5 h-8 rounded-full flex items-start justify-center p-1" style={{ border: '2px solid rgba(255,255,255,0.45)' }}>
            <div className="w-1 h-2 bg-white/65 rounded-full animate-scroll-dot" />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 px-6" style={{ background: 'rgba(255,255,255,0.08)', borderTop: '1px solid rgba(255,255,255,0.15)', borderBottom: '1px solid rgba(255,255,255,0.15)' }}>
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            { icon: '🏢', number: 'Multi-métiers', label: "Tous secteurs d'activité" },
            { icon: '⚡', number: '100%', label: 'Automatisé' },
            { icon: '🕐', number: '24/7', label: 'Réservations en ligne' },
            { icon: '🚀', number: 'Gratuit', label: 'Pour démarrer' },
          ].map((s, i) => (
            <div key={i} className="text-center group">
              <div className="text-3xl mb-2">{s.icon}</div>
              <div className="text-2xl font-bold text-white mb-1 group-hover:text-blue-300 transition-colors">{s.number}</div>
              <div className="text-white/75 text-sm">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 px-6">
        <div ref={featRef} className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-blue-300 text-sm font-semibold uppercase tracking-widest mb-3">Fonctionnalités</p>
            <h2 className="text-4xl font-bold text-white mb-4">Tout ce dont vous avez besoin</h2>
            <p className="text-white/75 text-lg max-w-xl mx-auto">Une solution complète pour gérer votre activité de A à Z</p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {FEATURES.map((f, i) => (
              <div key={i}
                className={`group rounded-2xl p-6 transition-all duration-500 hover:-translate-y-1 ${featInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}
                style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.20)', transitionDelay: `${i * 80}ms` }}>
                <div className={`w-11 h-11 ${f.color} rounded-xl flex items-center justify-center mb-4 shadow-lg`}>
                  <f.icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-white font-semibold text-lg mb-2">{f.title}</h3>
                <p className="text-white/75 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="how" className="py-24 px-6" style={{ background: 'rgba(255,255,255,0.06)' }}>
        <div ref={stepsRef} className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-violet-300 text-sm font-semibold uppercase tracking-widest mb-3">Simple et rapide</p>
            <h2 className="text-4xl font-bold text-white mb-4">Comment ça marche ?</h2>
            <p className="text-white/75 text-lg max-w-xl mx-auto">Une expérience pensée pour les prestataires et leurs clients</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            <div className={`transition-all duration-500 ${stepsInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg">Pour les prestataires</h3>
                  <p className="text-white/75 text-xs">Gérez votre activité facilement</p>
                </div>
              </div>
              <div className="space-y-3">
                {STEPS_PROVIDER.map((step, i) => (
                  <div key={i}
                    className={`flex items-start gap-4 p-5 rounded-2xl transition-all duration-500 ${stepsInView ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-8'}`}
                    style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)', transitionDelay: `${i * 100}ms` }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                      style={{ background: 'rgba(59,130,246,0.30)', border: '1px solid rgba(59,130,246,0.40)' }}>
                      {step.icon}
                    </div>
                    <div>
                      <h4 className="text-white font-semibold mb-1">{step.title}</h4>
                      <p className="text-white/75 text-sm leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className={`transition-all duration-500 ${stepsInView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`} style={{ transitionDelay: '200ms' }}>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 bg-violet-500 rounded-xl flex items-center justify-center shadow-lg shadow-violet-500/30">
                  <Users className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg">Pour les clients</h3>
                  <p className="text-white/75 text-xs">Réservez en quelques clics</p>
                </div>
              </div>
              <div className="space-y-3">
                {STEPS_CLIENT.map((step, i) => (
                  <div key={i}
                    className={`flex items-start gap-4 p-5 rounded-2xl transition-all duration-500 ${stepsInView ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}`}
                    style={{ background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.20)', transitionDelay: `${i * 100 + 200}ms` }}>
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
                      style={{ background: 'rgba(139,92,246,0.30)', border: '1px solid rgba(139,92,246,0.40)' }}>
                      {step.icon}
                    </div>
                    <div>
                      <h4 className="text-white font-semibold mb-1">{step.title}</h4>
                      <p className="text-white/75 text-sm leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/3 w-96 h-96 bg-blue-400/30 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/3 w-80 h-80 bg-violet-400/30 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 mb-6"
            style={{ background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.28)' }}>
            <Zap className="w-4 h-4 text-yellow-400" />
            <span className="text-white/90 text-sm">Prêt en quelques minutes</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4 leading-tight">
            Prêt à transformer<br />votre activité ?
          </h2>
          <p className="text-white/75 text-lg mb-10">Rejoignez des prestataires qui font confiance à RDVPro</p>
          <Link to="/register"
            className="group inline-flex items-center gap-3 text-white px-10 py-5 rounded-2xl font-bold text-lg transition-all shadow-2xl hover:-translate-y-0.5"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)' }}>
            Commencer maintenant
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6" style={{ borderTop: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.08)' }}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center">
              <Calendar className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold">RDVPro</span>
          </div>
          <p className="text-white/60 text-sm">© 2026 RDVPro. Tous droits réservés.</p>
        </div>
      </footer>

      <style>{`
        @keyframes fade-in { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes scroll-dot { 0%, 100% { transform: translateY(0); opacity: 1; } 50% { transform: translateY(8px); opacity: 0.3; } }
        .animate-fade-in { animation: fade-in 0.8s ease forwards; }
        .animate-scroll-dot { animation: scroll-dot 1.5s ease-in-out infinite; }
        html { scroll-behavior: smooth; }
      `}</style>
    </div>
  )
}