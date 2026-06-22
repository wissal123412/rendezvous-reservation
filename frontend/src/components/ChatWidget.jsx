import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { MessageCircle, X, Send, Bot, User } from 'lucide-react'

const API = 'http://localhost:5000/api'

const formatText = (text) => {
  return text.split('\n').map((line, i) => {
    if (line === '---') return <hr key={i} className="border-gray-200 my-2" />
    const formatted = line
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/_(.*?)_/g, '<em>$1</em>')
    return (
      <p key={i}
        className={line === '' ? 'h-1.5' : 'leading-relaxed'}
        dangerouslySetInnerHTML={{ __html: formatted }} />
    )
  })
}

export default function ChatWidget() {
  const navigate = useNavigate()

  const [open,      setOpen]      = useState(false)
  const [messages,  setMessages]  = useState([])
  const [input,     setInput]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [sessionId, setSessionId] = useState(null)
  const [unread,    setUnread]    = useState(0)
  const bottomRef = useRef(null)
  const inputRef  = useRef(null)

  const token   = localStorage.getItem('token')
  const headers = token ? { Authorization: `Bearer ${token}` } : {}

  useEffect(() => {
    if (open && !sessionId) initSession()
    if (open) { setUnread(0); setTimeout(() => inputRef.current?.focus(), 300) }
  }, [open])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const initSession = async () => {
    try {
      const res = await axios.post(`${API}/chat/session`, {}, { headers })
      setSessionId(res.data.session_id)
      setMessages([{
        id: Date.now(), role: 'bot',
        text: "Bonjour ! 👋 Je suis votre assistant RDVPro.\n\nJe peux **réserver un rendez-vous pour vous** de A à Z !\n\nDites-moi simplement ce que vous cherchez :\n• _\"Coiffeur à Tunis\"_\n• _\"Auto-école à Sousse\"_\n• _\"Mes rendez-vous\"_"
      }])
    } catch {}
  }

  const sendMessage = async (text) => {
    const msgText = (text || input).trim()
    if (!msgText || loading || !sessionId) return

    const userMsg = { id: Date.now(), role: 'user', text: msgText }
    setMessages(p => [...p, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await axios.post(`${API}/chat/message`,
        { session_id: sessionId, message: msgText },
        { headers }
      )

      let reply = res.data.reply || ''

      // Détecter la redirection après réservation
      const redirectMatch = reply.match(/__REDIRECT__(.+)/)
      if (redirectMatch) {
        reply = reply.replace(/__REDIRECT__.+/, '').trim()
        setMessages(p => [...p, { id: Date.now() + 1, role: 'bot', text: reply }])
        setLoading(false)
        // Rediriger après 2.5 secondes
        setTimeout(() => {
          setOpen(false)
          navigate(redirectMatch[1])
        }, 2500)
        return
      }

      setMessages(p => [...p, { id: Date.now() + 1, role: 'bot', text: reply }])
      if (!open) setUnread(n => n + 1)
    } catch {
      setMessages(p => [...p, {
        id: Date.now() + 1, role: 'bot',
        text: "😔 Désolé, une erreur s'est produite. Réessayez."
      }])
    } finally { setLoading(false) }
  }

  const QUICK_REPLIES = [
    { label: '✂️ Coiffeur',      msg: 'Je cherche un coiffeur' },
    { label: '🚗 Auto-école',    msg: 'Je cherche une auto-école' },
    { label: '📅 Mes RDV',       msg: 'Mes rendez-vous' },
    { label: '❤️ Mes favoris',   msg: 'Mes favoris' },
  ]

  // Suggestions contextuelles selon le dernier message du bot
  const lastBotMsg = [...messages].reverse().find(m => m.role === 'bot')?.text || ''
  const showOuiNon = lastBotMsg.includes('Tapez **"oui"**')
  const showNumbers = lastBotMsg.match(/Tapez le \*\*numéro\*\*/) || lastBotMsg.match(/Tapez un \*\*numéro\*\*/)
  const numberCount = showNumbers
    ? (lastBotMsg.match(/^\*\*\d+\./gm) || []).length || 5
    : 0

  return (
    <>
      {/* ── Bouton flottant ── */}
      <div className="fixed bottom-6 right-6 z-50">
        {!open && (
          <button onClick={() => setOpen(true)}
            className="relative w-14 h-14 rounded-full flex items-center justify-center shadow-2xl transition-all hover:scale-105 active:scale-95"
            style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', boxShadow: '0 8px 32px rgba(59,130,246,0.45)' }}>
            <MessageCircle className="w-6 h-6 text-white" />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-bounce">
                {unread}
              </span>
            )}
          </button>
        )}

        {/* ── Fenêtre chat ── */}
        {open && (
          <div className="w-96 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            style={{ height: '580px', border: '1px solid rgba(0,0,0,0.10)' }}>

            {/* Header */}
            <div className="px-5 py-4 flex items-center gap-3 shrink-0"
              style={{ background: 'linear-gradient(135deg, #1e3a5f, #2d4a7a)' }}>
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 relative"
                style={{ background: 'rgba(255,255,255,0.20)' }}>
                <Bot className="w-5 h-5 text-white" />
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-white text-sm">Assistant RDVPro</p>
                <p className="text-xs" style={{ color: 'rgba(255,255,255,0.65)' }}>
                  {loading ? '⌨️ En train d\'écrire...' : '● En ligne'}
                </p>
              </div>
              <button onClick={() => setOpen(false)}
                className="p-2 rounded-xl transition-all"
                style={{ color: 'rgba(255,255,255,0.70)' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ background: '#f1f5f9' }}>
              {messages.map(msg => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} gap-2 items-end`}>
                  {msg.role === 'bot' && (
                    <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mb-1"
                      style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
                      <Bot className="w-3.5 h-3.5 text-white" />
                    </div>
                  )}
                  <div className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                    msg.role === 'user' ? 'rounded-br-md text-white' : 'rounded-bl-md'
                  }`}
                    style={msg.role === 'user'
                      ? { background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)', boxShadow: '0 2px 8px rgba(59,130,246,0.30)' }
                      : { background: 'white', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', color: '#1e293b' }
                    }>
                    {formatText(msg.text)}
                  </div>
                  {msg.role === 'user' && (
                    <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mb-1"
                      style={{ background: 'rgba(59,130,246,0.15)' }}>
                      <User className="w-3.5 h-3.5 text-blue-500" />
                    </div>
                  )}
                </div>
              ))}

              {/* Indicateur de frappe */}
              {loading && (
                <div className="flex justify-start gap-2 items-end">
                  <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
                    <Bot className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="rounded-2xl rounded-bl-md px-4 py-3" style={{ background: 'white', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
                    <div className="flex gap-1.5 items-center h-4">
                      {[0,1,2].map(i => (
                        <div key={i} className="w-2 h-2 rounded-full bg-blue-400"
                          style={{ animation: 'chatBounce 1.2s infinite', animationDelay: `${i * 0.2}s` }} />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Suggestions rapides */}
            <div className="px-3 py-2 shrink-0" style={{ background: '#f8fafc', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
              {/* Oui / Non */}
              {showOuiNon && (
                <div className="flex gap-2">
                  <button onClick={() => sendMessage('oui')}
                    className="flex-1 py-2 rounded-xl text-sm font-bold transition-all text-white"
                    style={{ background: 'linear-gradient(135deg,#22c55e,#15803d)' }}>
                    ✅ Confirmer
                  </button>
                  <button onClick={() => sendMessage('non')}
                    className="flex-1 py-2 rounded-xl text-sm font-bold transition-all text-white"
                    style={{ background: 'rgba(239,68,68,0.85)' }}>
                    ❌ Annuler
                  </button>
                </div>
              )}
              {/* Numéros si liste */}
              {!showOuiNon && showNumbers && numberCount > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {Array.from({ length: Math.min(numberCount, 5) }, (_, i) => (
                    <button key={i+1} onClick={() => sendMessage(String(i+1))}
                      className="shrink-0 w-9 h-9 rounded-xl text-sm font-bold transition-all"
                      style={{ background: 'rgba(59,130,246,0.15)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.30)' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.30)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(59,130,246,0.15)'}>
                      {i+1}
                    </button>
                  ))}
                </div>
              )}
              {/* Quick replies initiales */}
              {!showOuiNon && !showNumbers && messages.length <= 2 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {QUICK_REPLIES.map(q => (
                    <button key={q.msg} onClick={() => sendMessage(q.msg)}
                      className="shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap"
                      style={{ background: 'rgba(59,130,246,0.12)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.25)' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.22)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(59,130,246,0.12)'}>
                      {q.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Input */}
            <div className="px-4 py-3 flex gap-2 shrink-0"
              style={{ background: 'white', borderTop: '1px solid rgba(0,0,0,0.08)' }}>
              <input ref={inputRef} type="text" value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                placeholder="Tapez votre message..."
                className="flex-1 rounded-2xl px-4 py-2.5 text-sm outline-none"
                style={{ background: '#f1f5f9', color: '#1e293b', border: '1px solid rgba(0,0,0,0.10)' }} />
              <button onClick={() => sendMessage()} disabled={!input.trim() || loading}
                className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all disabled:opacity-40"
                style={{ background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)' }}>
                <Send className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes chatBounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.6 }
          40% { transform: translateY(-5px); opacity: 1 }
        }
      `}</style>
    </>
  )
}