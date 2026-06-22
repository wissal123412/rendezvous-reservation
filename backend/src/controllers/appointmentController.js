const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const Appointment = require('../models/Appointment')
const { v4: uuidv4 } = require('uuid')
const { createNotification } = require('./notificationController')

const formatDate = (dt) => new Date(dt).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const formatTime = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// GET tous les RDV
// GET tous les RDV
exports.getAppointments = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query
    const offset = (parseInt(page) - 1) * parseInt(limit)
    let whereStatus = ''
    let replacements = { providerId: req.user.id, limit: parseInt(limit), offset: parseInt(offset) }
    if (status && status !== 'all') { whereStatus = "AND a.status = :status"; replacements.status = status }

    const appointments = await sequelize.query(`
      SELECT a.appointment_id, a.start_time, a.end_time, a.status,
        a.notes, a.total_price, a.payment_status, a.created_at,
        c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
        s.name as service_name, s.duration as service_duration, s.price as service_price,
        st.name as staff_name,
        r.name as resource_name,
        l.name as location_name
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service s ON a.service_id = s.service_id
      LEFT JOIN staff st ON a.staff_id = st.staff_id
      LEFT JOIN resource r ON a.resource_id = r.resource_id
      LEFT JOIN location l ON a.location_id = l.location_id
      WHERE a.provider_id = :providerId ${whereStatus}
      ORDER BY a.start_time DESC
      LIMIT :limit OFFSET :offset
    `, { replacements, type: QueryTypes.SELECT })

    const countResult = await sequelize.query(`
      SELECT COUNT(*)::int as count FROM appointment a
      WHERE a.provider_id = :providerId ${whereStatus}
    `, { replacements, type: QueryTypes.SELECT })

    return res.json({ appointments, total: countResult[0].count, page: parseInt(page) })
  } catch (error) {
    console.error('GET APPOINTMENTS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// GET RDV aujourd'hui
exports.getTodayAppointments = async (req, res) => {
  try {
    const todayStart = new Date(); todayStart.setHours(0,0,0,0)
    const todayEnd   = new Date(); todayEnd.setHours(23,59,59,999)

    const appointments = await sequelize.query(`
      SELECT a.appointment_id, a.start_time, a.end_time, a.status, a.notes,
        c.name as customer_name, c.phone as customer_phone,
        s.name as service_name, s.duration as service_duration, st.name as staff_name
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service s ON a.service_id = s.service_id
      LEFT JOIN staff st ON a.staff_id = st.staff_id
      WHERE a.provider_id = :providerId
        AND a.start_time >= :todayStart AND a.start_time <= :todayEnd
        AND a.status != 'cancelled'
      ORDER BY a.start_time ASC
    `, { replacements: { providerId: req.user.id, todayStart, todayEnd }, type: QueryTypes.SELECT })

    return res.json(appointments)
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// GET RDV par ID
exports.getAppointmentById = async (req, res) => {
  try {
    const result = await sequelize.query(`
      SELECT a.*, c.name as customer_name, c.phone as customer_phone, c.email as customer_email,
        s.name as service_name, s.duration as service_duration, s.price as service_price,
        st.name as staff_name, l.name as location_name
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service s ON a.service_id = s.service_id
      LEFT JOIN staff st ON a.staff_id = st.staff_id
      LEFT JOIN location l ON a.location_id = l.location_id
      WHERE a.appointment_id = :appointmentId AND a.provider_id = :providerId
    `, { replacements: { appointmentId: req.params.id, providerId: req.user.id }, type: QueryTypes.SELECT })

    if (!result || result.length === 0) return res.status(404).json({ message: 'RDV non trouvé' })
    return res.json(result[0])
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// POST créer RDV
exports.createAppointment = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const { customer_name, customer_phone, customer_email, service_id, staff_id, location_id, slot_id, start_time, end_time, notes } = req.body
    if (!service_id || !start_time || !end_time) { await t.rollback(); return res.status(400).json({ message: 'Service, début et fin obligatoires' }) }

    const serviceResult = await sequelize.query(
      'SELECT * FROM service WHERE service_id = :serviceId AND provider_id = :providerId',
      { replacements: { serviceId: service_id, providerId: req.user.id }, type: QueryTypes.SELECT }
    )
    if (!serviceResult || serviceResult.length === 0) { await t.rollback(); return res.status(400).json({ message: 'Service invalide' }) }
    const service = serviceResult[0]

    const providerResult = await sequelize.query('SELECT * FROM provider WHERE provider_id = :providerId', { replacements: { providerId: req.user.id }, type: QueryTypes.SELECT })
    const provider = providerResult[0]

    let customerId
    if (customer_email) {
      const existing = await sequelize.query('SELECT customer_id FROM customer WHERE email = :email', { replacements: { email: customer_email }, type: QueryTypes.SELECT })
      if (existing.length > 0) customerId = existing[0].customer_id
    }
    if (!customerId) {
      customerId = uuidv4()
      const email = customer_email || `client_${customerId}@rdvpro.tn`
      await sequelize.query(`INSERT INTO customer (customer_id, name, phone, email, password_hash) VALUES (:id, :name, :phone, :email, :hash)`,
        { replacements: { id: customerId, name: customer_name || 'Client', phone: customer_phone || null, email, hash: 'no_password' }, type: QueryTypes.INSERT, transaction: t })
    }

    if (slot_id) {
      const slotResult = await sequelize.query('SELECT slot_id FROM time_slot WHERE slot_id = :slotId AND is_booked = false', { replacements: { slotId: slot_id }, type: QueryTypes.SELECT })
      if (!slotResult || slotResult.length === 0) { await t.rollback(); return res.status(409).json({ message: 'Créneau déjà réservé' }) }
      await sequelize.query('UPDATE time_slot SET is_booked = true, booked_at = NOW() WHERE slot_id = :slotId', { replacements: { slotId: slot_id }, type: QueryTypes.UPDATE, transaction: t })
    }

    const appointmentId = uuidv4()
    await sequelize.query(`
      INSERT INTO appointment (appointment_id, provider_id, customer_id, service_id, staff_id, location_id, slot_id, start_time, end_time, status, notes, total_price, amount_due, payment_status)
      VALUES (:appointmentId, :providerId, :customerId, :serviceId, :staffId, :locationId, :slotId, :startTime, :endTime, 'confirmed', :notes, :price, :price, 'unpaid')
    `, {
      replacements: { appointmentId, providerId: req.user.id, customerId, serviceId: service_id, staffId: staff_id || null, locationId: location_id || null, slotId: slot_id || null, startTime: start_time, endTime: end_time, notes: notes || null, price: service.price },
      type: QueryTypes.INSERT, transaction: t
    })

    await t.commit()

    const variables = { service_name: service.name, provider_name: provider?.name || '', customer_name: customer_name || 'Client', appointment_date: formatDate(start_time), appointment_time: formatTime(start_time) }
    await createNotification({ appointment_id: appointmentId, provider_id: req.user.id, recipient_type: 'provider_admin', recipient_id: req.user.id, event_trigger: 'new_appointment', variables })
    await createNotification({ appointment_id: appointmentId, provider_id: req.user.id, recipient_type: 'customer', recipient_id: customerId, event_trigger: 'appointment_confirmed', variables })

    return res.status(201).json({ message: 'RDV créé avec succès', appointment_id: appointmentId })
  } catch (error) {
    await t.rollback()
    console.error('CREATE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// PATCH confirmer
exports.confirmAppointment = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const appt = await Appointment.findOne({ where: { appointment_id: req.params.id, provider_id: req.user.id } })
    if (!appt) { await t.rollback(); return res.status(404).json({ message: 'RDV non trouvé' }) }

    await appt.update({ status: 'confirmed' }, { transaction: t })

    // Vérifier si facture existe déjà
    const existingInvoice = await sequelize.query(
      'SELECT invoice_id FROM invoice WHERE appointment_id = :appointmentId',
      { replacements: { appointmentId: req.params.id }, type: QueryTypes.SELECT }
    )

    if (existingInvoice.length === 0) {
      // ── Générer numéro unique avec UUID partiel pour éviter les doublons ──
      const year = new Date().getFullYear()
      const unique = uuidv4().split('-')[0].toUpperCase()
      const invoiceNumber = `FAC-${year}-${unique}`
      const total = parseFloat(appt.total_price) || 0

      await sequelize.query(`
        INSERT INTO invoice (invoice_id, appointment_id, provider_id, customer_id, invoice_number, subtotal, tax_amount, total_amount, amount_paid, amount_due, currency, status, issued_at)
        VALUES (:invoiceId, :appointmentId, :providerId, :customerId, :invoiceNumber, :total, 0, :total, 0, :total, 'TND', 'issued', NOW())
      `, {
        replacements: { invoiceId: uuidv4(), appointmentId: req.params.id, providerId: req.user.id, customerId: appt.customer_id, invoiceNumber, total },
        type: QueryTypes.INSERT, transaction: t
      })
    }

    await t.commit()

    const apptInfo = await sequelize.query(`
      SELECT a.start_time, c.name as customer_name, s.name as service_name, p.name as provider_name, a.customer_id
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service s ON a.service_id = s.service_id
      JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.appointment_id = :appointmentId
    `, { replacements: { appointmentId: req.params.id }, type: QueryTypes.SELECT })

    if (apptInfo.length > 0) {
      const info = apptInfo[0]
      const variables = { service_name: info.service_name, provider_name: info.provider_name, customer_name: info.customer_name, appointment_date: formatDate(info.start_time), appointment_time: formatTime(info.start_time) }
      await createNotification({ appointment_id: req.params.id, provider_id: req.user.id, recipient_type: 'customer', recipient_id: info.customer_id, event_trigger: 'appointment_confirmed', variables })
    }

    return res.json({ message: 'RDV confirmé + facture créée ✓' })
  } catch (error) {
    await t.rollback()
    console.error('CONFIRM ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// PATCH annuler
exports.cancelAppointment = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const appt = await Appointment.findOne({ where: { appointment_id: req.params.id, provider_id: req.user.id } })
    if (!appt) { await t.rollback(); return res.status(404).json({ message: 'RDV non trouvé' }) }

    await appt.update({ status: 'cancelled' }, { transaction: t })
    if (appt.slot_id) {
      await sequelize.query('UPDATE time_slot SET is_booked = false, booked_at = NULL WHERE slot_id = :slotId', { replacements: { slotId: appt.slot_id }, type: QueryTypes.UPDATE, transaction: t })
    }
    await t.commit()

    const apptInfo = await sequelize.query(`
      SELECT a.start_time, c.name as customer_name, s.name as service_name, p.name as provider_name, a.customer_id
      FROM appointment a JOIN customer c ON a.customer_id = c.customer_id JOIN service s ON a.service_id = s.service_id JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.appointment_id = :appointmentId
    `, { replacements: { appointmentId: req.params.id }, type: QueryTypes.SELECT })

    if (apptInfo.length > 0) {
      const info = apptInfo[0]
      const variables = { service_name: info.service_name, provider_name: info.provider_name, customer_name: info.customer_name, appointment_date: formatDate(info.start_time), appointment_time: formatTime(info.start_time) }
      await createNotification({ appointment_id: req.params.id, provider_id: req.user.id, recipient_type: 'customer', recipient_id: info.customer_id, event_trigger: 'appointment_cancelled', variables })
      await createNotification({ appointment_id: req.params.id, provider_id: req.user.id, recipient_type: 'provider_admin', recipient_id: req.user.id, event_trigger: 'appointment_cancelled_provider', variables })
    }

    return res.json({ message: 'RDV annulé' })
  } catch (error) {
    await t.rollback()
    console.error('CANCEL ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// PATCH terminer
exports.completeAppointment = async (req, res) => {
  try {
    const appt = await Appointment.findOne({ where: { appointment_id: req.params.id, provider_id: req.user.id } })
    if (!appt) return res.status(404).json({ message: 'RDV non trouvé' })

    await appt.update({ status: 'completed' })

    const apptInfo = await sequelize.query(`
      SELECT a.start_time, c.name as customer_name, s.name as service_name, p.name as provider_name, a.customer_id
      FROM appointment a JOIN customer c ON a.customer_id = c.customer_id JOIN service s ON a.service_id = s.service_id JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.appointment_id = :appointmentId
    `, { replacements: { appointmentId: req.params.id }, type: QueryTypes.SELECT })

    if (apptInfo.length > 0) {
      const info = apptInfo[0]
      const variables = { service_name: info.service_name, provider_name: info.provider_name, customer_name: info.customer_name, appointment_date: formatDate(info.start_time), appointment_time: formatTime(info.start_time) }
      await createNotification({ appointment_id: req.params.id, provider_id: req.user.id, recipient_type: 'customer', recipient_id: info.customer_id, event_trigger: 'appointment_completed', variables })
    }

    return res.json({ message: 'RDV terminé ✓' })
  } catch (error) {
    console.error('COMPLETE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}