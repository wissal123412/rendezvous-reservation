import { useState, useEffect } from 'react'
import ProviderLayout from '../../components/layout/ProviderLayout'
import axios from 'axios'
import toast from 'react-hot-toast'
import { FileText, Check, CreditCard, X, ChevronDown, ChevronUp, Banknote } from 'lucide-react'

const API = 'http://localhost:5000/api'

const STATUS_CONFIG = {
  draft:          { label: 'Brouillon',  bg: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.40)', border: 'rgba(255,255,255,0.15)' },
  issued:         { label: 'Émise',      bg: 'rgba(59,130,246,0.20)',  color: '#60a5fa',                border: 'rgba(59,130,246,0.35)' },
  partially_paid: { label: 'Partiel',    bg: 'rgba(245,158,11,0.20)',  color: '#fbbf24',                border: 'rgba(245,158,11,0.35)' },
  paid:           { label: 'Payée',      bg: 'rgba(16,185,129,0.20)',  color: '#34d399',                border: 'rgba(16,185,129,0.35)' },
  overdue:        { label: 'En retard',  bg: 'rgba(239,68,68,0.20)',   color: '#f87171',                border: 'rgba(239,68,68,0.35)' },
  refunded:       { label: 'Remboursée', bg: 'rgba(139,92,246,0.20)',  color: '#a78bfa',                border: 'rgba(139,92,246,0.35)' },
}

const FILTERS = [
  { key: 'all',            label: 'Toutes' },
  { key: 'issued',         label: 'Émises' },
  { key: 'partially_paid', label: 'Partielles' },
  { key: 'paid',           label: 'Payées' },
  { key: 'overdue',        label: 'En retard' },
]

const ICON_STYLE = { background: 'rgba(255,255,255,0.10)', borderColor: 'rgba(255,255,255,0.20)' }
const READONLY_STYLE = { background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.15)' }
const LABEL = "block text-sm font-semibold text-white/85 mb-1.5"

const fmtDate   = (dt) => dt ? new Date(dt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const fmtAmount = (a)  => a  ? `${parseFloat(a).toLocaleString('fr-TN', { minimumFractionDigits: 2 })} DT` : '0.00 DT'
const fmtMonthKey = (dt) => {
  const d = new Date(dt)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const fmtMonthLabel = (key) => {
  const [year, month] = key.split('-')
  const d = new Date(parseInt(year), parseInt(month) - 1, 1)
  return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}

// ─── Tableau d'un mois ────────────────────────────────────────────────────────
function MonthTable({ monthKey, invoices, onPay }) {
  const [open, setOpen] = useState(true)

  const totalEncaisse = invoices
    .filter(i => i.status === 'paid' || i.status === 'partially_paid')
    .reduce((s, i) => s + (parseFloat(i.amount_paid) || 0), 0)

  const totalDu = invoices
    .filter(i => i.status !== 'paid' && i.status !== 'refunded')
    .reduce((s, i) => s + (parseFloat(i.amount_due) || 0), 0)

  const paidCount = invoices.filter(i => i.status === 'paid').length

  return (
    <div className="rounded-2xl overflow-hidden"
      style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>

      {/* Header mois */}
      <button className="w-full flex items-center justify-between px-5 py-4 transition-all"
        style={{ background: 'rgba(255,255,255,0.05)' }}
        onClick={() => setOpen(o => !o)}>
        <div className="flex items-center gap-3 flex-wrap">
          <p className="font-bold text-white capitalize">{fmtMonthLabel(monthKey)}</p>
          <span className="text-xs px-2.5 py-0.5 rounded-full"
            style={{ background: 'rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.65)', border: '1px solid rgba(255,255,255,0.18)' }}>
            {invoices.length} facture(s)
          </span>
          {totalEncaisse > 0 && (
            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold"
              style={{ background: 'rgba(16,185,129,0.20)', color: '#34d399', border: '1px solid rgba(16,185,129,0.35)' }}>
              {fmtAmount(totalEncaisse)} encaissés
            </span>
          )}
          {totalDu > 0 && (
            <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold"
              style={{ background: 'rgba(245,158,11,0.20)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.35)' }}>
              {fmtAmount(totalDu)} en attente
            </span>
          )}
          {paidCount > 0 && (
            <span className="text-xs px-2.5 py-0.5 rounded-full"
              style={{ background: 'rgba(16,185,129,0.12)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.20)' }}>
              {paidCount} payée(s)
            </span>
          )}
        </div>
        {open
          ? <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.40)' }} />
          : <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'rgba(255,255,255,0.40)' }} />
        }
      </button>

      {/* Tableau */}
      {open && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
              <tr>
                {['Date', 'N° Facture', 'Staff', 'Service', 'Client', 'Total', 'Payé', 'Reste', 'Statut', 'Action'].map((h, i) => (
                  <th key={i}
                    className={`py-3 text-xs font-semibold uppercase tracking-wide whitespace-nowrap ${i === 9 ? 'text-center' : 'text-left'} ${i === 0 ? 'pl-5' : 'px-4'}`}
                    style={{ color: 'rgba(255,255,255,0.45)' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv, i) => {
                const st = STATUS_CONFIG[inv.status] || STATUS_CONFIG.issued
                const initials = inv.staff_name
                  ? inv.staff_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                  : '?'
                return (
                  <tr key={inv.invoice_id}
                    style={{ borderBottom: i < invoices.length - 1 ? '1px solid rgba(255,255,255,0.07)' : 'none' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>

                    {/* Date */}
                    <td className="pl-5 py-3.5 whitespace-nowrap text-sm"
                      style={{ color: 'rgba(255,255,255,0.70)' }}>
                      {fmtDate(inv.issued_at || inv.appointment_date)}
                    </td>

                    {/* N° Facture */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="text-xs font-mono font-semibold"
                        style={{ color: 'rgba(255,255,255,0.55)' }}>
                        {inv.invoice_number || '—'}
                      </span>
                    </td>

                    {/* Staff */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-blue-300 shrink-0"
                          style={{ background: 'rgba(59,130,246,0.22)', border: '1px solid rgba(59,130,246,0.35)' }}>
                          {initials}
                        </div>
                        <span className="text-white font-medium">{inv.staff_name || '—'}</span>
                      </div>
                    </td>

                    {/* Service */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-sm"
                      style={{ color: 'rgba(255,255,255,0.80)' }}>
                      {inv.service_name || '—'}
                    </td>

                    {/* Client */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="text-white font-medium">{inv.customer_name || '—'}</p>
                    </td>

                    {/* Total */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-white">
                      {fmtAmount(inv.total_amount)}
                    </td>

                    {/* Payé */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-emerald-400">
                      {parseFloat(inv.amount_paid) > 0 ? fmtAmount(inv.amount_paid) : '—'}
                    </td>

                    {/* Reste */}
                    <td className="px-4 py-3.5 whitespace-nowrap font-semibold"
                      style={{ color: parseFloat(inv.amount_due) > 0 ? '#f87171' : 'rgba(255,255,255,0.30)' }}>
                      {parseFloat(inv.amount_due) > 0 ? fmtAmount(inv.amount_due) : '—'}
                    </td>

                    {/* Statut */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold"
                        style={{ background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
                        {st.label}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      {['issued', 'partially_paid'].includes(inv.status) ? (
                        <button onClick={() => onPay(inv)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all mx-auto"
                          style={{ background: 'rgba(59,130,246,0.25)', color: '#60a5fa', border: '1px solid rgba(59,130,246,0.40)' }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.40)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'rgba(59,130,246,0.25)'}>
                          <CreditCard className="w-3.5 h-3.5" /> Payer
                        </button>
                      ) : inv.status === 'paid' ? (
                        <div className="flex items-center justify-center">
                          <div className="p-1.5 rounded-lg"
                            style={{ background: 'rgba(16,185,129,0.20)', border: '1px solid rgba(16,185,129,0.35)' }}>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs" style={{ color: 'rgba(255,255,255,0.25)' }}>—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─── Page principale ──────────────────────────────────────────────────────────
export default function PaymentsPage() {
  const [invoices, setInvoices]         = useState([])
  const [stats, setStats]               = useState(null)
  const [loading, setLoading]           = useState(true)
  const [filter, setFilter]             = useState('all')
  const [showPayModal, setShowPayModal] = useState(false)
  const [selectedInvoice, setSelected]  = useState(null)
  const [payAmount, setPayAmount]       = useState('')

  const token   = localStorage.getItem('token')
  const headers = { Authorization: `Bearer ${token}` }

  useEffect(() => { fetchData() }, [filter])

  const fetchData = async () => {
    try {
      setLoading(true)
      const url = filter === 'all'
        ? `${API}/billing/invoices`
        : `${API}/billing/invoices?status=${filter}`
      const [invoiceRes, statsRes] = await Promise.all([
        axios.get(url, { headers }),
        axios.get(`${API}/billing/stats`, { headers })
      ])
      setInvoices(invoiceRes.data)
      setStats(statsRes.data)
    } catch { toast.error('Erreur de chargement') }
    finally  { setLoading(false) }
  }

  const openPayModal = (invoice) => {
    setSelected(invoice)
    setPayAmount(invoice.amount_due)
    setShowPayModal(true)
  }

  const handlePayment = async () => {
    if (!payAmount || payAmount <= 0) return toast.error('Montant invalide')
    try {
      await axios.post(`${API}/billing/payments`, {
        invoice_id: selectedInvoice.invoice_id,
        amount:     parseFloat(payAmount),
        method:     'cash',
        type:       'full'
      }, { headers })
      toast.success('Paiement enregistré ✓')
      setShowPayModal(false)
      fetchData()
    } catch (err) { toast.error(err.response?.data?.message || 'Erreur') }
  }

  // Grouper par mois
  const grouped = invoices.reduce((acc, inv) => {
    const key = fmtMonthKey(inv.issued_at || inv.appointment_date || inv.created_at)
    if (!acc[key]) acc[key] = []
    acc[key].push(inv)
    return acc
  }, {})

  const sortedMonths = Object.keys(grouped).sort().reverse()

  return (
    <ProviderLayout>
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Paiements</h1>
            <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.55)' }}>
              Gestion des factures et paiements
            </p>
          </div>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: 'Revenus du mois', value: fmtAmount(stats.month_revenue), color: '#ffffff',  bg: 'rgba(255,255,255,0.09)',  border: 'rgba(255,255,255,0.18)' },
              { label: 'Total revenus',   value: fmtAmount(stats.total_revenue),  color: '#34d399',  bg: 'rgba(16,185,129,0.12)',   border: 'rgba(16,185,129,0.25)' },
              { label: 'En attente',      value: fmtAmount(stats.total_pending),  color: '#fbbf24',  bg: 'rgba(245,158,11,0.12)',   border: 'rgba(245,158,11,0.25)' },
              { label: 'Factures payées', value: stats.paid_count || 0,           color: '#60a5fa',  bg: 'rgba(59,130,246,0.12)',   border: 'rgba(59,130,246,0.25)' },
            ].map(({ label, value, color, bg, border }) => (
              <div key={label} className="rounded-2xl p-4"
                style={{ background: bg, border: `1px solid ${border}` }}>
                <p className="text-xs mb-1" style={{ color: 'rgba(255,255,255,0.55)' }}>{label}</p>
                <p className="text-xl font-bold" style={{ color }}>{value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filtres */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {FILTERS.map(f => (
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

        {/* Contenu */}
        {loading ? (
          <div className="space-y-4">
            {[1,2].map(i => (
              <div key={i} className="rounded-2xl animate-pulse h-40"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)' }} />
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-20 rounded-2xl"
            style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.15)' }}>
            <FileText className="w-12 h-12 mx-auto mb-4" style={{ color: 'rgba(255,255,255,0.25)' }} />
            <p className="font-medium text-white mb-1">Aucune facture</p>
            <p className="text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>
              Les factures apparaissent avec les RDV confirmés
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {sortedMonths.map(monthKey => (
              <MonthTable
                key={monthKey}
                monthKey={monthKey}
                invoices={grouped[monthKey].sort((a, b) =>
                  new Date(b.issued_at || b.appointment_date) - new Date(a.issued_at || a.appointment_date)
                )}
                onPay={openPayModal}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modal paiement */}
      {showPayModal && selectedInvoice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="rounded-2xl shadow-2xl p-6 w-full max-w-md"
            style={{ background: '#1e2d4a', border: '1px solid rgba(255,255,255,0.20)' }}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-white">Enregistrer un paiement</h2>
                <p className="text-sm mt-0.5" style={{ color: 'rgba(255,255,255,0.55)' }}>
                  {selectedInvoice.invoice_number} — {selectedInvoice.customer_name}
                </p>
              </div>
              <button onClick={() => setShowPayModal(false)}
                style={{ color: 'rgba(255,255,255,0.60)' }}
                onMouseEnter={e => e.currentTarget.style.color = 'white'}
                onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.60)'}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Résumé */}
            <div className="rounded-xl p-4 mb-5 space-y-2"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}>
              {[
                { label: 'Total facture', value: fmtAmount(selectedInvoice.total_amount), color: 'text-white' },
                { label: 'Déjà payé',     value: fmtAmount(selectedInvoice.amount_paid),  color: 'text-emerald-400' },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex justify-between text-sm">
                  <span style={{ color: 'rgba(255,255,255,0.55)' }}>{label}</span>
                  <span className={`font-semibold ${color}`}>{value}</span>
                </div>
              ))}
              <div className="flex justify-between text-sm pt-2"
                style={{ borderTop: '1px solid rgba(255,255,255,0.10)' }}>
                <span className="font-semibold text-white">Reste à payer</span>
                <span className="font-bold text-red-400">{fmtAmount(selectedInvoice.amount_due)}</span>
              </div>
            </div>

            <div className="space-y-3 mb-5">
              {/* Montant */}
              <div>
                <label className={LABEL}>Montant à encaisser (DT)</label>
                <input type="number" step="0.01" value={payAmount}
                  onChange={e => setPayAmount(e.target.value)}
                  className="w-full border rounded-xl px-3 py-2.5 text-sm text-white outline-none"
                  style={ICON_STYLE} />
              </div>

              {/* Méthode de paiement — fixe : Espèces */}
              <div>
                <label className={LABEL}>Méthode de paiement</label>
                <div className="w-full border rounded-xl px-3 py-2.5 text-sm flex items-center gap-2"
                  style={READONLY_STYLE}>
                  <Banknote className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-white">Espèces</span>
                </div>
              </div>

              {/* Type de paiement — fixe : Complet */}
              <div>
                <label className={LABEL}>Type de paiement</label>
                <div className="w-full border rounded-xl px-3 py-2.5 text-sm flex items-center gap-2"
                  style={READONLY_STYLE}>
                  <Check className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="text-white">Paiement complet</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setShowPayModal(false)}
                className="flex-1 rounded-xl py-2.5 text-sm font-semibold transition-all"
                style={{ border: '1px solid rgba(255,255,255,0.20)', color: 'rgba(255,255,255,0.80)' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                Annuler
              </button>
              <button onClick={handlePayment}
                className="flex-1 bg-blue-500 hover:bg-blue-400 text-white rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 transition-all">
                <Check className="w-4 h-4" /> Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </ProviderLayout>
  )
}