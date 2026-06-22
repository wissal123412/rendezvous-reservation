const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const { v4: uuidv4 } = require('uuid')

// ── Fonction utilitaire : créer une notification ──
const createNotification = async (data, transaction = null) => {
  const {
    appointment_id, provider_id,
    recipient_type, recipient_id,
    event_trigger, variables = {}
  } = data

  try {
    // Chercher le template
    const templates = await sequelize.query(`
      SELECT * FROM notification_template
      WHERE event_trigger = :eventTrigger
        AND channel = 'in_app'
        AND is_active = true
        AND (provider_id = :providerId OR provider_id IS NULL)
      ORDER BY provider_id NULLS LAST
      LIMIT 1
    `, {
      replacements: { eventTrigger: event_trigger, providerId: provider_id },
      type: QueryTypes.SELECT
    })

    if (!templates || templates.length === 0) return null

    const template = templates[0]

    // Interpoler les variables dans le message
    let message = template.body_template
    let title = template.subject

    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g')
      message = message.replace(regex, value || '')
      title = title.replace(regex, value || '')
    })

    // Créer la notification (événementielle = visible tout de suite, status 'sent')
    const notificationId = uuidv4()
    await sequelize.query(`
      INSERT INTO notification (
        notification_id, appointment_id, template_id,
        provider_id, recipient_type, recipient_id,
        channel, title, message, status,
        is_read, scheduled_at, retry_count
      ) VALUES (
        :notificationId, :appointmentId, :templateId,
        :providerId, :recipientType, :recipientId,
        'in_app', :title, :message, 'sent',
        false, NOW(), 0
      )
    `, {
      replacements: {
        notificationId,
        appointmentId: appointment_id || null,
        templateId: template.template_id,
        providerId: provider_id || null,
        recipientType: recipient_type,
        recipientId: recipient_id,
        title,
        message
      },
      type: QueryTypes.INSERT,
      transaction
    })

    return notificationId
  } catch (error) {
    console.error('CREATE NOTIFICATION ERROR:', error.message)
    return null
  }
}

// ── GET notifications du provider connecté ──
exports.getProviderNotifications = async (req, res) => {
  try {
    const providerId = req.user.id
    const { unread_only } = req.query

    let whereUnread = ''
    if (unread_only === 'true') whereUnread = 'AND n.is_read = false'

    const notifications = await sequelize.query(`
      SELECT 
        n.notification_id, n.title, n.message,
        n.is_read, n.status, n.scheduled_at, n.created_at,
        n.appointment_id, n.recipient_type,
        a.start_time as appointment_date,
        s.name as service_name
      FROM notification n
      LEFT JOIN appointment a ON n.appointment_id = a.appointment_id
      LEFT JOIN service s ON a.service_id = s.service_id
      WHERE n.recipient_type = 'provider_admin'
        AND n.recipient_id = :providerId
        AND (n.scheduled_at IS NULL OR n.scheduled_at <= NOW())
        ${whereUnread}
      ORDER BY n.scheduled_at DESC
      LIMIT 50
    `, {
      replacements: { providerId },
      type: QueryTypes.SELECT
    })

    const unreadCount = notifications.filter(n => !n.is_read).length

    return res.json({ notifications, unread_count: unreadCount })
  } catch (error) {
    console.error('GET PROVIDER NOTIFICATIONS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ── GET notifications du customer connecté ──
exports.getCustomerNotifications = async (req, res) => {
  try {
    const customerId = req.user.id
    const { unread_only } = req.query

    let whereUnread = ''
    if (unread_only === 'true') whereUnread = 'AND n.is_read = false'

    const notifications = await sequelize.query(`
      SELECT 
        n.notification_id, n.title, n.message,
        n.is_read, n.status, n.scheduled_at, n.created_at,
        n.appointment_id, n.recipient_type,
        a.start_time as appointment_date,
        s.name as service_name,
        p.name as provider_name
      FROM notification n
      LEFT JOIN appointment a ON n.appointment_id = a.appointment_id
      LEFT JOIN service s ON a.service_id = s.service_id
      LEFT JOIN provider p ON a.provider_id = p.provider_id
      WHERE n.recipient_type = 'customer'
        AND n.recipient_id = :customerId
        AND (n.scheduled_at IS NULL OR n.scheduled_at <= NOW())
        ${whereUnread}
      ORDER BY n.scheduled_at DESC
      LIMIT 50
    `, {
      replacements: { customerId },
      type: QueryTypes.SELECT
    })

    const unreadCount = notifications.filter(n => !n.is_read).length

    return res.json({ notifications, unread_count: unreadCount })
  } catch (error) {
    console.error('GET CUSTOMER NOTIFICATIONS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ── PATCH marquer une notification comme lue ──
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user.id

    await sequelize.query(`
      UPDATE notification
      SET is_read = true, sent_at = NOW()
      WHERE notification_id = :id
        AND recipient_id = :userId
    `, {
      replacements: { id, userId },
      type: QueryTypes.UPDATE
    })

    return res.json({ message: 'Notification lue ✓' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ── PATCH marquer toutes comme lues ──
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.id

    await sequelize.query(`
      UPDATE notification
      SET is_read = true, sent_at = NOW()
      WHERE recipient_id = :userId
        AND is_read = false
    `, {
      replacements: { userId },
      type: QueryTypes.UPDATE
    })

    return res.json({ message: 'Toutes les notifications lues ✓' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ── Export de la fonction utilitaire pour les autres controllers ──
exports.createNotification = createNotification