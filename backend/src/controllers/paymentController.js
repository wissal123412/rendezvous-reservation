const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const Invoice = require('../models/Invoice')
const Payment = require('../models/Payment')
const { v4: uuidv4 } = require('uuid')

// GET toutes les factures du provider
exports.getInvoices = async (req, res) => {
  try {
    const { status } = req.query
    let whereStatus = ''
    let replacements = { providerId: req.user.id }

    if (status && status !== 'all') {
      whereStatus = 'AND i.status = :status'
      replacements.status = status
    }

    const invoices = await sequelize.query(`
      SELECT 
        i.invoice_id, i.invoice_number, i.status,
        i.subtotal, i.tax_amount, i.total_amount,
        i.amount_paid, i.amount_due, i.currency,
        i.issued_at, i.due_at,
        c.name  as customer_name,
        c.phone as customer_phone,
        c.email as customer_email,
        s.name  as service_name,
        st.name as staff_name,
        a.start_time as appointment_date,
        a.appointment_id
      FROM invoice i
      JOIN appointment a  ON i.appointment_id = a.appointment_id
      JOIN customer c     ON i.customer_id    = c.customer_id
      JOIN service s      ON a.service_id     = s.service_id
      LEFT JOIN staff st  ON a.staff_id       = st.staff_id
      WHERE i.provider_id = :providerId ${whereStatus}
      ORDER BY i.issued_at DESC NULLS LAST
    `, { replacements, type: QueryTypes.SELECT })

    return res.json(invoices)
  } catch (error) {
    console.error('GET INVOICES ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// GET stats paiements
exports.getPaymentStats = async (req, res) => {
  try {
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)

    const [stats] = await sequelize.query(`
      SELECT
        COALESCE(SUM(CASE WHEN p.status = 'paid' THEN p.amount ELSE 0 END), 0) as total_revenue,
        COALESCE(SUM(CASE WHEN p.status = 'paid' AND p.paid_at >= :monthStart THEN p.amount ELSE 0 END), 0) as month_revenue,
        COALESCE(SUM(CASE WHEN i.status IN ('issued', 'partially_paid', 'overdue') THEN i.amount_due ELSE 0 END), 0) as total_pending,
        COUNT(DISTINCT CASE WHEN i.status = 'paid' THEN i.invoice_id END) as paid_count,
        COUNT(DISTINCT CASE WHEN i.status IN ('issued', 'partially_paid') THEN i.invoice_id END) as pending_count,
        COUNT(DISTINCT CASE WHEN i.status = 'overdue' THEN i.invoice_id END) as overdue_count
      FROM invoice i
      LEFT JOIN payment p ON p.invoice_id = i.invoice_id
      WHERE i.provider_id = :providerId
    `, {
      replacements: { providerId: req.user.id, monthStart },
      type: QueryTypes.SELECT
    })

    return res.json(stats)
  } catch (error) {
    console.error('GET STATS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// GET paiements d'une facture
exports.getPaymentsByInvoice = async (req, res) => {
  try {
    const payments = await sequelize.query(`
      SELECT p.*
      FROM payment p
      JOIN invoice i ON p.invoice_id = i.invoice_id
      WHERE p.invoice_id = :invoiceId
        AND i.provider_id = :providerId
      ORDER BY p.sequence ASC
    `, {
      replacements: { invoiceId: req.params.invoiceId, providerId: req.user.id },
      type: QueryTypes.SELECT
    })
    return res.json(payments)
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// POST créer une facture pour un RDV
exports.createInvoice = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const { appointment_id } = req.body

    const apptResult = await sequelize.query(`
      SELECT a.*, s.price, s.name as service_name, a.customer_id
      FROM appointment a
      JOIN service s ON a.service_id = s.service_id
      WHERE a.appointment_id = :appointmentId
        AND a.provider_id = :providerId
    `, {
      replacements: { appointmentId: appointment_id, providerId: req.user.id },
      type: QueryTypes.SELECT
    })

    if (!apptResult || apptResult.length === 0) {
      await t.rollback()
      return res.status(404).json({ message: 'RDV non trouvé' })
    }
    const appt = apptResult[0]

    const existing = await sequelize.query(
      'SELECT invoice_id FROM invoice WHERE appointment_id = :appointmentId',
      { replacements: { appointmentId: appointment_id }, type: QueryTypes.SELECT }
    )
    if (existing.length > 0) {
      await t.rollback()
      return res.status(400).json({ message: 'Facture déjà créée pour ce RDV' })
    }

    const year = new Date().getFullYear()
    const countResult = await sequelize.query(
      'SELECT COUNT(*) as count FROM invoice WHERE provider_id = :providerId',
      { replacements: { providerId: req.user.id }, type: QueryTypes.SELECT }
    )
    const invoiceNumber = `FAC-${year}-${String(parseInt(countResult[0].count) + 1).padStart(4, '0')}`

    const invoiceId = uuidv4()
    const total = parseFloat(appt.price)

    await sequelize.query(`
      INSERT INTO invoice (
        invoice_id, appointment_id, provider_id, customer_id,
        invoice_number, subtotal, tax_amount, total_amount,
        amount_paid, amount_due, currency, status, issued_at
      ) VALUES (
        :invoiceId, :appointmentId, :providerId, :customerId,
        :invoiceNumber, :total, 0, :total,
        0, :total, 'TND', 'issued', NOW()
      )
    `, {
      replacements: {
        invoiceId,
        appointmentId: appointment_id,
        providerId: req.user.id,
        customerId: appt.customer_id,
        invoiceNumber,
        total
      },
      type: QueryTypes.INSERT,
      transaction: t
    })

    await t.commit()
    return res.status(201).json({
      message: 'Facture créée',
      invoice_id: invoiceId,
      invoice_number: invoiceNumber
    })
  } catch (error) {
    await t.rollback()
    console.error('CREATE INVOICE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// POST enregistrer un paiement
exports.createPayment = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const { invoice_id, amount, method, type } = req.body

    if (!invoice_id || !amount || !method) {
      await t.rollback()
      return res.status(400).json({ message: 'Facture, montant et méthode obligatoires' })
    }

    const invoiceResult = await sequelize.query(
      'SELECT * FROM invoice WHERE invoice_id = :invoiceId AND provider_id = :providerId',
      {
        replacements: { invoiceId: invoice_id, providerId: req.user.id },
        type: QueryTypes.SELECT
      }
    )
    if (!invoiceResult || invoiceResult.length === 0) {
      await t.rollback()
      return res.status(404).json({ message: 'Facture non trouvée' })
    }
    const invoice = invoiceResult[0]

    const seqResult = await sequelize.query(
      'SELECT COUNT(*) as count FROM payment WHERE invoice_id = :invoiceId',
      { replacements: { invoiceId: invoice_id }, type: QueryTypes.SELECT }
    )
    const sequence = parseInt(seqResult[0].count) + 1

    const paymentId = uuidv4()
    const paymentAmount = parseFloat(amount)

    await sequelize.query(`
      INSERT INTO payment (
        payment_id, invoice_id, appointment_id, sequence,
        type, amount, currency, method, status, paid_at
      ) VALUES (
        :paymentId, :invoiceId, :appointmentId, :sequence,
        :type, :amount, 'TND', :method, 'paid', NOW()
      )
    `, {
      replacements: {
        paymentId,
        invoiceId: invoice_id,
        appointmentId: invoice.appointment_id,
        sequence,
        type: type || 'full',
        amount: paymentAmount,
        method
      },
      type: QueryTypes.INSERT,
      transaction: t
    })

    const newAmountPaid = parseFloat(invoice.amount_paid) + paymentAmount
    const newAmountDue  = parseFloat(invoice.total_amount) - newAmountPaid
    const newStatus     = newAmountDue <= 0 ? 'paid' : 'partially_paid'

    await sequelize.query(`
      UPDATE invoice
      SET amount_paid = :amountPaid,
          amount_due  = :amountDue,
          status      = :status
      WHERE invoice_id = :invoiceId
    `, {
      replacements: {
        amountPaid: newAmountPaid,
        amountDue:  Math.max(0, newAmountDue),
        status:     newStatus,
        invoiceId:  invoice_id
      },
      type: QueryTypes.UPDATE,
      transaction: t
    })

    await sequelize.query(`
      UPDATE appointment
      SET amount_paid    = :amountPaid,
          amount_due     = :amountDue,
          payment_status = :paymentStatus
      WHERE appointment_id = :appointmentId
    `, {
      replacements: {
        amountPaid:    newAmountPaid,
        amountDue:     Math.max(0, newAmountDue),
        paymentStatus: newStatus,
        appointmentId: invoice.appointment_id
      },
      type: QueryTypes.UPDATE,
      transaction: t
    })

    await t.commit()
    return res.status(201).json({
      message:    'Paiement enregistré ✓',
      payment_id: paymentId,
      new_status: newStatus
    })
  } catch (error) {
    await t.rollback()
    console.error('CREATE PAYMENT ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}