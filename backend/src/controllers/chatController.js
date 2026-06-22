const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const { v4: uuidv4 } = require('uuid')
const ChatSession = require('../models/ChatSession')
const ChatEvent   = require('../models/ChatEvent')

const logEvent = async (session_id, event_type, payload = {}) => {
  try { await ChatEvent.create({ session_id, event_type, payload }) } catch {}
}

// ─── Sessions en mémoire ──────────────────────────────────────────────────────
const sessions = {}
const getSession = (sid) => {
  if (!sessions[sid]) sessions[sid] = {
    step: 'idle',
    type: null, city: null, budget: null,
    providers: [], selectedProvider: null,
    services: [], selectedService: null,
    staffList: [], selectedStaff: null,
    resources: [], selectedResource: null,
    availableDates: [],
    slots: [], selectedSlot: null,
    selectedDate: null,
    context: [],
  }
  return sessions[sid]
}
const resetSession = (sid) => { delete sessions[sid] }

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmtDate  = (dt) => new Date(dt).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
const fmtTime  = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const fmtFull  = (dt) => new Date(dt).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const fmtShort = (dt) => new Date(dt).toISOString().split('T')[0]

const TYPE_LABELS = {
  hair_salon:     { label: 'coiffeur',           emoji: '✂️',  article: 'un' },
  driving_school: { label: 'auto-école',          emoji: '🚗',  article: 'une' },
  restaurant:     { label: 'restaurant',          emoji: '🍽️',  article: 'un' },
  sport:          { label: 'coach sportif',       emoji: '💪',  article: 'un' },
  gym:            { label: 'salle de sport',      emoji: '🏋️',  article: 'une' },
  beauty:         { label: 'institut de beauté',  emoji: '💅',  article: 'un' },
}

const TYPE_PATTERNS = {
  hair_salon:     /coiff|coupe|brushing|cheveux|salon|tresse|lissage|barber/,
  driving_school: /auto.?école|auto ecole|conduite|permis|moniteur|code de la route/,
  restaurant:     /restaurant|table|manger|dîner|déjeuner|repas|pizza|sushi/,
  sport:          /coach.?sportif|entrainement|fitness|football|tennis|natation|yoga/,
  gym:            /gym|salle de sport|muscu|bodybuilding|crossfit/,
  beauty:         /beauté|spa|soin|manucure|massage|esthétique|épilation|ongle|pédicure/,
}

const CITIES = ['tunis','sfax','sousse','bizerte','kairouan','monastir','ariana','gafsa','manouba','nabeul','gabès','hammamet','djerba','mahdia','sidi bouzid','tozeur','tataouine','médenine','beja','jendouba','siliana','zaghouan','kef']

const detectType   = (msg) => { for (const [t, p] of Object.entries(TYPE_PATTERNS)) { if (p.test(msg)) return t } return null }
const detectCity   = (msg) => CITIES.find(c => msg.includes(c)) || null
const detectBudget = (msg) => { if (/pas cher|économ|petit budget|moins cher|abordable/i.test(msg)) return 'cheap'; if (/premium|luxe|haut de gamme/i.test(msg)) return 'premium'; return 'medium' }
const isSearchIntent = (msg) => /cherch|trouv|besoin|veux|voudrais|souhaite|prendre|fixer|rdv|rendez.vous|réserv|book|dispo|recommand|proche/i.test(msg)
const isSalutation = (msg) => /^(bonjour|salut|hello|bonsoir|salam|hi|coucou|bsr|bjr|hey)/i.test(msg)
const isThanks     = (msg) => /^(merci|super|parfait|nickel|top|génial|excellent|bravo|ok merci|ça marche)/i.test(msg)
const isGoodbye    = (msg) => /^(au revoir|bye|bonne journée|bonne nuit|ciao|a\+)/i.test(msg)
const isReset      = (msg) => /^(reset|recommencer|menu|accueil|retour|annuler|début|restart)$/i.test(msg)
const pick         = (arr) => arr[Math.floor(Math.random() * arr.length)]

// ─── Détection de date naturelle ──────────────────────────────────────────────
const parseDate = (msg) => {
  const today = new Date()
  if (/aujourd'?hui|maintenant|ce soir|ce matin/i.test(msg)) return fmtShort(today)
  if (/demain/i.test(msg)) { const d = new Date(today); d.setDate(d.getDate() + 1); return fmtShort(d) }
  if (/après.demain|apres.demain/i.test(msg)) { const d = new Date(today); d.setDate(d.getDate() + 2); return fmtShort(d) }

  const DAYS = { lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6, dimanche: 0 }
  for (const [name, num] of Object.entries(DAYS)) {
    if (msg.includes(name)) {
      const d = new Date(today)
      const diff = (num - d.getDay() + 7) % 7 || 7
      d.setDate(d.getDate() + diff)
      return fmtShort(d)
    }
  }

  // Format JJ/MM ou JJ-MM-AAAA
  const match = msg.match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{4}))?/)
  if (match) {
    const day = match[1].padStart(2, '0')
    const mon = match[2].padStart(2, '0')
    const year = match[3] || new Date().getFullYear()
    return `${year}-${mon}-${day}`
  }
  return null
}

// ─── Moteur principal ─────────────────────────────────────────────────────────
const buildReply = async (message, session_id, customer_id) => {
  const raw   = message.trim()
  const msg   = raw.toLowerCase()
  const state = getSession(session_id)
  state.context = [...(state.context || []).slice(-2), msg]

  // ── Commandes globales ──
  if (isReset(msg)) { resetSession(session_id); return "🔄 On repart à zéro !\n\nQue puis-je faire pour vous ?" }
  if (isGoodbye(msg)) { resetSession(session_id); return pick(["À bientôt ! 👋", "Bonne journée ! ☀️", "À la prochaine ! 😊"]) }
  if (isThanks(msg))   return pick(["Avec plaisir ! 😊", "De rien !", "Toujours là pour vous ! 🤝"])

  if (isSalutation(msg) && state.step === 'idle') {
    const h = new Date().getHours()
    const g = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir'
    return `${g} ! 👋 Je suis votre assistant RDVPro.\n\nJe peux **réserver un rendez-vous** pour vous de A à Z !\n\nDites-moi simplement ce que vous cherchez :\n• _"Je veux un coiffeur à Tunis"_\n• _"Auto-école à Sousse"_\n• _"Mes rendez-vous"_\n• _"Aide"_`
  }

  if (/aide|help|\?$|que.sais.tu|que.peux.tu/i.test(msg)) {
    return "🤖 **Ce que je sais faire :**\n\n✂️ Coiffeur · 🚗 Auto-école · 🍽️ Restaurant\n💪 Coach sportif · 🏋️ Salle de sport · 💅 Beauté\n📅 Mes rendez-vous · ❤️ Mes favoris · ⭐ Meilleurs\n\nDites-moi simplement ce que vous cherchez et je m'occupe de **tout** — jusqu'à la confirmation du RDV !"
  }

  // ── Mes RDV ──
  if (/mes.?(rdv|rendez.vous|réservation)|agenda|planning/i.test(msg)) {
    if (!customer_id) return "🔐 Connectez-vous pour voir vos rendez-vous."
    const appts = await sequelize.query(`
      SELECT a.status, a.start_time, s.name as service_name, p.name as provider_name, st.name as staff_name
      FROM appointment a
      JOIN service s ON a.service_id = s.service_id
      JOIN provider p ON a.provider_id = p.provider_id
      LEFT JOIN staff st ON a.staff_id = st.staff_id
      WHERE a.customer_id = :cid AND a.status IN ('pending','confirmed') AND a.start_time >= NOW()
      ORDER BY a.start_time ASC LIMIT 5
    `, { replacements: { cid: customer_id }, type: QueryTypes.SELECT })
    if (appts.length === 0) return "📭 Aucun rendez-vous à venir.\n\nVoulez-vous en réserver un ? Dites-moi quel service vous cherchez !"
    const e = { pending: '⏳', confirmed: '✅' }
    const list = appts.map((a, i) => `${i+1}. **${a.service_name}** chez ${a.provider_name}\n   📅 ${fmtDate(a.start_time)} à ${fmtTime(a.start_time)}${a.staff_name ? `\n   👤 ${a.staff_name}` : ''}\n   ${e[a.status] || '•'} ${a.status === 'pending' ? 'En attente' : 'Confirmé'}`).join('\n\n')
    return `📅 **Vos prochains RDV :**\n\n${list}`
  }

  // ── Favoris ──
  if (/favori|préféré/i.test(msg)) {
    if (!customer_id) return "🔐 Connectez-vous pour voir vos favoris."
    const favs = await sequelize.query(`
      SELECT p.provider_id, p.name, p.type, COALESCE(pr.avg_global, 0) as avg_global
      FROM customer_favorite f JOIN provider p ON f.provider_id = p.provider_id
      LEFT JOIN provider_reputation pr ON pr.provider_id = p.provider_id
      WHERE f.customer_id = :cid ORDER BY f.created_at DESC LIMIT 5
    `, { replacements: { cid: customer_id }, type: QueryTypes.SELECT })
    if (favs.length === 0) return "❤️ Vous n'avez pas encore de favoris."
    state.providers = favs; state.step = 'ask_choice'; sessions[session_id] = state
    const list = favs.map((f, i) => `${i+1}. ${TYPE_LABELS[f.type]?.emoji || '🏢'} **${f.name}**${f.avg_global > 0 ? ` — ⭐ ${parseFloat(f.avg_global).toFixed(1)}` : ''}`).join('\n')
    return `❤️ **Vos favoris :**\n\n${list}\n\nTapez un **numéro** pour réserver.`
  }

  // ════════════════════════════════════════
  // FLUX DE RÉSERVATION COMPLET
  // ════════════════════════════════════════

  // ── STEP : ask_choice — choisir prestataire ──
  if (state.step === 'ask_choice' && /^[1-9]$/.test(msg.trim())) {
    const idx = parseInt(msg.trim()) - 1
    if (idx >= state.providers.length) return `Tapez un numéro entre 1 et ${state.providers.length}.`
    state.selectedProvider = state.providers[idx]

    // Charger les services
    const services = await sequelize.query(`
      SELECT service_id, name, price, duration FROM service
      WHERE provider_id = :pid AND status = 'active' ORDER BY name ASC
    `, { replacements: { pid: state.selectedProvider.provider_id }, type: QueryTypes.SELECT })

    if (services.length === 0) {
      state.step = 'idle'; sessions[session_id] = state
      return `😔 **${state.selectedProvider.name}** n'a pas encore de services configurés.`
    }

    state.services = services
    state.step = 'ask_service'
    sessions[session_id] = state

    const t = TYPE_LABELS[state.selectedProvider.type]
    const list = services.map((s, i) => `${i+1}. **${s.name}** — ${s.price} DT _(${s.duration} min)_`).join('\n')
    return `${t?.emoji || '🏢'} **${state.selectedProvider.name}**\n\n**Choisissez un service :**\n\n${list}`
  }

  // ── STEP : ask_service ──
  if (state.step === 'ask_service' && /^[1-9]$/.test(msg.trim())) {
    const idx = parseInt(msg.trim()) - 1
    if (idx >= state.services.length) return `Tapez un numéro entre 1 et ${state.services.length}.`
    state.selectedService = state.services[idx]

    // Charger le staff de la localisation du prestataire
    const staffList = await sequelize.query(`
      SELECT s.staff_id, s.name, s.role, s.location_id,
             l.name as location_name, l.city,
             (SELECT JSON_AGG(JSON_BUILD_OBJECT('resource_id', r.resource_id, 'name', r.name))
              FROM staff_resource sr JOIN resource r ON sr.resource_id = r.resource_id
              WHERE sr.staff_id = s.staff_id AND r.status = 'active') as resources
      FROM staff s
      JOIN location l ON s.location_id = l.location_id
      JOIN staff_service ss ON ss.staff_id = s.staff_id
      WHERE s.provider_id = :pid AND s.status = 'active'
        AND ss.service_id = :sid
      ORDER BY l.city, s.name
    `, { replacements: { pid: state.selectedProvider.provider_id, sid: state.selectedService.service_id }, type: QueryTypes.SELECT })

    if (staffList.length === 0) {
      // Pas de staff — aller directement aux dates
      state.staffList = []
      state.selectedStaff = null
      state.step = 'ask_date'
      sessions[session_id] = state
      return `✅ Service : **${state.selectedService.name}** (${state.selectedService.price} DT)\n\n📅 **Quelle date vous convient ?**\n\nExemples : _"demain"_, _"samedi"_, _"15/06"_`
    }

    state.staffList = staffList
    state.step = 'ask_staff'
    sessions[session_id] = state

    const list = staffList.map((s, i) => `${i+1}. **${s.name}**${s.role ? ` — ${s.role}` : ''} 📍 ${s.city || s.location_name}`).join('\n')
    return `✅ Service : **${state.selectedService.name}** (${state.selectedService.price} DT)\n\n👤 **Choisissez un employé :**\n\n${list}`
  }

  // ── STEP : ask_staff ──
  if (state.step === 'ask_staff' && /^[1-9]$/.test(msg.trim())) {
    const idx = parseInt(msg.trim()) - 1
    if (idx >= state.staffList.length) return `Tapez un numéro entre 1 et ${state.staffList.length}.`
    state.selectedStaff = state.staffList[idx]

    // Vérifier si le staff a des resources
    const resources = state.selectedStaff.resources || []
    const parsedResources = typeof resources === 'string' ? JSON.parse(resources) : resources

    if (parsedResources && parsedResources.length > 0) {
      state.resources = parsedResources
      state.step = 'ask_resource'
      sessions[session_id] = state
      const list = parsedResources.map((r, i) => `${i+1}. 🚗 **${r.name}**`).join('\n')
      return `👤 Employé : **${state.selectedStaff.name}**\n\n**Choisissez une ressource :**\n\n${list}`
    }

    // Pas de resource → date directement
    state.selectedResource = null
    state.step = 'ask_date'
    sessions[session_id] = state
    return `👤 Employé : **${state.selectedStaff.name}**\n\n📅 **Quelle date vous convient ?**\n\nExemples : _"demain"_, _"samedi"_, _"15/06"_, _"20/06/2026"_`
  }

  // ── STEP : ask_resource ──
  if (state.step === 'ask_resource' && /^[1-9]$/.test(msg.trim())) {
    const idx = parseInt(msg.trim()) - 1
    if (idx >= state.resources.length) return `Tapez un numéro entre 1 et ${state.resources.length}.`
    state.selectedResource = state.resources[idx]
    state.step = 'ask_date'
    sessions[session_id] = state
    return `🚗 Ressource : **${state.selectedResource.name}**\n\n📅 **Quelle date vous convient ?**\n\nExemples : _"demain"_, _"samedi"_, _"15/06"_, _"20/06/2026"_`
  }

  // ── STEP : ask_date ──
  if (state.step === 'ask_date') {
    const dateStr = parseDate(msg)
    if (!dateStr) return "📅 Je n'ai pas compris la date.\n\nEssayez : _\"demain\"_, _\"samedi\"_, _\"15/06\"_ ou _\"20/06/2026\"_"

    const parsedDate = new Date(dateStr)
    if (parsedDate < new Date(new Date().setHours(0,0,0,0))) return "⚠️ Cette date est déjà passée. Choisissez une date à partir d'aujourd'hui."

    state.selectedDate = dateStr
    state.step = 'ask_slot'
    sessions[session_id] = state

    // Charger les créneaux
    const staffId    = state.selectedStaff?.staff_id || null
    const providerId = state.selectedProvider.provider_id

    let where = ['a.provider_id = :pid', 'CAST(ts.start_time AS DATE) = CAST(:date AS DATE)', 'ts.is_booked = false', 'ts.is_blocked = false']
    const rep = { pid: providerId, date: dateStr }
    if (staffId) { where.push('ts.staff_id = :staffId'); rep.staffId = staffId }

    const slots = await sequelize.query(`
      SELECT ts.slot_id, ts.start_time, ts.end_time, ts.staff_id, s.name as staff_name
      FROM time_slot ts
      JOIN availability a ON ts.availability_id = a.availability_id
      LEFT JOIN staff s ON ts.staff_id = s.staff_id
      WHERE ${where.join(' AND ')}
      ORDER BY ts.start_time ASC
    `, { replacements: rep, type: QueryTypes.SELECT })

    if (slots.length === 0) {
      state.step = 'ask_date'
      sessions[session_id] = state
      return `😔 Aucun créneau disponible le **${fmtFull(parsedDate)}**.\n\nEssayez une autre date :  _"demain"_, _"vendredi"_...`
    }

    state.slots = slots
    sessions[session_id] = state

    const list = slots.slice(0, 12).map((s, i) => `${i+1}. 🕐 ${fmtTime(s.start_time)}`).join('  ')
    return `📅 **${fmtFull(parsedDate)}** — ${slots.length} créneau(x) disponible(s) :\n\n${list}\n\nTapez le **numéro** du créneau souhaité.`
  }

  // ── STEP : ask_slot ──
  if (state.step === 'ask_slot' && /^[1-9][0-9]?$/.test(msg.trim())) {
    const idx = parseInt(msg.trim()) - 1
    if (idx >= state.slots.length) return `Tapez un numéro entre 1 et ${Math.min(state.slots.length, 12)}.`
    state.selectedSlot = state.slots[idx]
    state.step = 'confirm'
    sessions[session_id] = state

    // Résumé récapitulatif
    const s = state
    const lines = [
      `🏢 **Prestataire** : ${s.selectedProvider.name}`,
      `💼 **Service** : ${s.selectedService.name} — ${s.selectedService.price} DT`,
      s.selectedStaff    ? `👤 **Employé** : ${s.selectedStaff.name}` : null,
      s.selectedResource ? `🚗 **Ressource** : ${s.selectedResource.name}` : null,
      `📅 **Date** : ${fmtFull(s.selectedDate)}`,
      `🕐 **Heure** : ${fmtTime(s.selectedSlot.start_time)} → ${fmtTime(s.selectedSlot.end_time)}`,
      `💰 **Total** : ${s.selectedService.price} DT`,
    ].filter(Boolean)

    return `✅ **Récapitulatif de votre RDV :**\n\n${lines.join('\n')}\n\n---\nTapez **"oui"** pour confirmer ou **"non"** pour annuler.`
  }

  // ── STEP : confirm ──
  if (state.step === 'confirm') {
    if (/^(non|annul|cancel|pas|stop|nope|n)$/i.test(msg)) {
      resetSession(session_id)
      return "❌ Réservation annulée.\n\nTapez **menu** pour recommencer."
    }

    if (/^(oui|yes|ok|confirme|yep|o|ouais|bien sûr|d'accord|daccord|valider|go|allons|parfait)/i.test(msg)) {
      if (!customer_id) return "🔐 Vous devez être **connecté** pour réserver.\n\nConnectez-vous puis revenez ici !"

      // Vérifier que le créneau est encore disponible
      const slotCheck = await sequelize.query(
        'SELECT slot_id FROM time_slot WHERE slot_id = :slotId AND is_booked = false',
        { replacements: { slotId: state.selectedSlot.slot_id }, type: QueryTypes.SELECT }
      )

      if (slotCheck.length === 0) {
        state.step = 'ask_date'
        sessions[session_id] = state
        return "😔 Ce créneau vient d'être pris par quelqu'un d'autre.\n\nChoisissez une autre date :"
      }

      // Transaction : créer le RDV + verrouiller le créneau
      const t = await sequelize.transaction()
      try {
        const appointmentId = uuidv4()
        const s = state

        await sequelize.query(
          'UPDATE time_slot SET is_booked = true, booked_at = NOW() WHERE slot_id = :slotId',
          { replacements: { slotId: s.selectedSlot.slot_id }, type: QueryTypes.UPDATE, transaction: t }
        )

        // Récupérer location_id
        const locId = s.selectedStaff?.location_id || null

        await sequelize.query(`
          INSERT INTO appointment (appointment_id, provider_id, customer_id, service_id, staff_id, slot_id, location_id, resource_id, start_time, end_time, status, total_price, amount_due, payment_status)
          VALUES (:apptId, :pid, :cid, :sid, :staffId, :slotId, :locId, :resId, :start, :end, 'pending', :price, :price, 'unpaid')
        `, {
          replacements: {
            apptId: appointmentId,
            pid:    s.selectedProvider.provider_id,
            cid:    customer_id,
            sid:    s.selectedService.service_id,
            staffId: s.selectedStaff?.staff_id   || null,
            slotId:  s.selectedSlot.slot_id,
            locId,
            resId:  s.selectedResource?.resource_id || null,
            start:  s.selectedSlot.start_time,
            end:    s.selectedSlot.end_time,
            price:  s.selectedService.price,
          },
          type: QueryTypes.INSERT,
          transaction: t
        })

        await t.commit()

        await logEvent(session_id, 'appointment_created', { appointment_id: appointmentId, customer_id })
        resetSession(session_id)

        return `🎉 **Rendez-vous confirmé !**\n\n✅ **${s.selectedService.name}** chez **${s.selectedProvider.name}**\n📅 ${fmtFull(s.selectedDate)} à ${fmtTime(s.selectedSlot.start_time)}${s.selectedStaff ? `\n👤 ${s.selectedStaff.name}` : ''}${s.selectedResource ? `\n🚗 ${s.selectedResource.name}` : ''}\n💰 ${s.selectedService.price} DT — paiement sur place\n\n__REDIRECT__/customer/appointments`

      } catch (err) {
        await t.rollback()
        console.error('Booking error:', err.message)
        return "❌ Erreur lors de la réservation. Réessayez ou réservez depuis la page du prestataire."
      }
    }

    return "Tapez **\"oui\"** pour confirmer ou **\"non\"** pour annuler."
  }

  // ════════════════════════════════════════
  // DÉTECTION TYPE + VILLE → LANCER RECHERCHE
  // ════════════════════════════════════════
  const detectedType = detectType(msg)
  const detectedCity = detectCity(msg)

  if (detectedType && (isSearchIntent(msg) || state.step === 'idle')) {
    state.type = detectedType
    const t = TYPE_LABELS[detectedType]

    if (detectedCity) {
      state.city = detectedCity
      return await doSearch(state, session_id, detectedCity, detectedType, msg)
    }

    state.step = 'ask_city'
    sessions[session_id] = state
    return `${t?.emoji} Super ! Je cherche ${t?.article} **${t?.label}** pour vous.\n\n📍 Dans quelle **ville** ?`
  }

  if (state.step === 'ask_city' && msg.length >= 2) {
    state.city = raw.trim()
    sessions[session_id] = state
    return await doSearch(state, session_id, state.city, state.type, msg)
  }

  // Réponse par défaut
  return `🤔 Je n'ai pas bien compris.\n\nEssayez :\n• _"Coiffeur à Tunis"_\n• _"Auto-école à Sousse"_\n• _"Mes rendez-vous"_\n\nOu tapez **aide**.`
}

// ─── Recherche prestataires ───────────────────────────────────────────────────
const doSearch = async (state, session_id, city, type, msg) => {
  const budget = detectBudget(msg)
  state.budget = budget

  const providers = await sequelize.query(`
    SELECT p.provider_id, p.name, p.type, p.address,
           COALESCE(pr.avg_global, 0) as avg_global,
           COALESCE(pr.total_ratings, 0) as total_ratings,
           (SELECT MIN(ts.start_time)
            FROM time_slot ts
            JOIN availability av ON ts.availability_id = av.availability_id
            JOIN staff s ON ts.staff_id = s.staff_id
            JOIN location l2 ON s.location_id = l2.location_id
            WHERE av.provider_id = p.provider_id
              AND LOWER(l2.city) LIKE LOWER(:city)
              AND ts.is_booked = false AND ts.is_blocked = false AND ts.start_time > NOW()
           ) as next_slot,
           (SELECT MIN(sv.price) FROM service sv WHERE sv.provider_id = p.provider_id AND sv.status = 'active') as min_price
    FROM provider p
    LEFT JOIN provider_reputation pr ON pr.provider_id = p.provider_id
    WHERE p.status = 'active' AND p.type = :type
      AND EXISTS (SELECT 1 FROM location l WHERE l.provider_id = p.provider_id AND LOWER(l.city) LIKE LOWER(:city) AND l.status = 'active')
    ORDER BY pr.avg_global DESC NULLS LAST LIMIT 5
  `, { replacements: { type, city: `%${city}%` }, type: QueryTypes.SELECT })

  if (providers.length === 0) {
    state.step = 'ask_city'; state.city = null; sessions[session_id] = state
    const t = TYPE_LABELS[type]
    return `😔 Aucun **${t?.label}** trouvé à **${city}**.\n\nEssayez une autre ville :`
  }

  state.providers = providers
  state.step = 'ask_choice'
  sessions[session_id] = state

  const t = TYPE_LABELS[type]
  const cityDisplay = city.charAt(0).toUpperCase() + city.slice(1)
  const list = providers.map((p, i) => {
    const slot   = p.next_slot ? `🕐 ${fmtDate(p.next_slot)} à ${fmtTime(p.next_slot)}` : '❌ Pas de créneau'
    const price  = p.min_price ? `💰 dès ${p.min_price} DT` : ''
    const rating = p.avg_global > 0 ? `⭐ ${parseFloat(p.avg_global).toFixed(1)}` : '🆕 Nouveau'
    return `**${i+1}. ${p.name}**\n   ${rating}  ${price}\n   ${slot}`
  }).join('\n\n')

  return `${t?.emoji} **${providers.length} prestataire(s) à ${cityDisplay} :**\n\n${list}\n\nTapez le **numéro** pour choisir et réserver.`
}

// ─── API endpoints ────────────────────────────────────────────────────────────
exports.startSession = async (req, res) => {
  try {
    const customer_id = req.user?.id || null
    const session = await ChatSession.create({ customer_id, channel: 'web', status: 'active' })
    res.json({ session_id: session.session_id })
  } catch (err) { res.status(500).json({ message: 'Erreur création session', error: err.message }) }
}

exports.closeSession = async (req, res) => {
  try {
    const { session_id } = req.params
    await ChatSession.update({ status: 'closed', ended_at: new Date() }, { where: { session_id } })
    if (sessions[session_id]) delete sessions[session_id]
    res.json({ message: 'Session fermée' })
  } catch { res.status(500).json({ message: 'Erreur fermeture session' }) }
}

exports.sendMessage = async (req, res) => {
  try {
    const { session_id, message } = req.body
    const customer_id = req.user?.id || null
    if (!session_id || !message) return res.status(400).json({ message: 'session_id et message requis' })
    const reply = await buildReply(message, session_id, customer_id)
    await logEvent(session_id, 'message', { message, reply: reply.replace('__REDIRECT__/customer/appointments', ''), customer_id })
    res.json({ reply })
  } catch (err) {
    console.error('Chat error:', err.message)
    res.status(500).json({ message: 'Erreur du chatbot', error: err.message })
  }
}

exports.searchProviders = async (req, res) => {
  try {
    const { type, q } = req.query
    const params = {}
    let where = "WHERE p.status = 'active'"
    if (type) { where += " AND p.type = :type"; params.type = type }
    if (q)    { where += " AND p.name ILIKE :q"; params.q = `%${q}%` }
    const providers = await sequelize.query(`
      SELECT p.provider_id, p.name, p.type, p.address, p.phone, pr.avg_global, pr.total_ratings
      FROM provider p LEFT JOIN provider_reputation pr ON p.provider_id = pr.provider_id
      ${where} ORDER BY pr.avg_global DESC NULLS LAST LIMIT 10
    `, { replacements: params, type: QueryTypes.SELECT })
    res.json(providers)
  } catch (err) { res.status(500).json({ message: 'Erreur recherche', error: err.message }) }
}