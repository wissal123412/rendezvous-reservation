const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')

exports.getStats = async (req, res) => {
  try {
    const providerId = req.user.id

    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    const todayEnd = new Date()
    todayEnd.setHours(23, 59, 59, 999)

    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)

    const [appointmentsToday] = await sequelize.query(`
      SELECT COUNT(*) as count
      FROM appointment
      WHERE provider_id = :providerId
      AND start_time >= :todayStart
      AND start_time <= :todayEnd
      AND status != 'cancelled'
    `, {
      replacements: { providerId, todayStart, todayEnd },
      type: QueryTypes.SELECT
    })

    const [revenueMonth] = await sequelize.query(`
      SELECT COALESCE(SUM(p.amount), 0) as total
      FROM payment p
      JOIN appointment a ON p.appointment_id = a.appointment_id
      WHERE a.provider_id = :providerId
      AND p.paid_at >= :monthStart
      AND p.status = 'paid'
    `, {
      replacements: { providerId, monthStart },
      type: QueryTypes.SELECT
    })

    const [clientsMonth] = await sequelize.query(`
      SELECT COUNT(DISTINCT customer_id) as count
      FROM appointment
      WHERE provider_id = :providerId
      AND start_time >= :monthStart
      AND status != 'cancelled'
    `, {
      replacements: { providerId, monthStart },
      type: QueryTypes.SELECT
    })

    const [ratingAvg] = await sequelize.query(`
      SELECT 
        COALESCE(AVG(score_global), 0) as avg,
        COUNT(*) as total
      FROM rating
      WHERE provider_id = :providerId
      AND is_published = true
    `, {
      replacements: { providerId },
      type: QueryTypes.SELECT
    })

    res.json({
      appointmentsToday: parseInt(appointmentsToday.count),
      revenueMonth: parseFloat(revenueMonth.total),
      clientsMonth: parseInt(clientsMonth.count),
      ratingAvg: parseFloat(ratingAvg.avg).toFixed(1),
      ratingTotal: parseInt(ratingAvg.total)
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.getTodayAppointments = async (req, res) => {
  try {
    const providerId = req.user.id

    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    const todayEnd = new Date()
    todayEnd.setHours(23, 59, 59, 999)

    const appointments = await sequelize.query(`
      SELECT 
        a.appointment_id,
        a.start_time,
        a.end_time,
        a.status,
        c.name as customer_name,
        c.phone as customer_phone,
        s.name as service_name,
        s.duration as service_duration,
        s.price as service_price,
        st.name as staff_name
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service s ON a.service_id = s.service_id
      LEFT JOIN staff st ON a.staff_id = st.staff_id
      WHERE a.provider_id = :providerId
      AND a.start_time >= :todayStart
      AND a.start_time <= :todayEnd
      ORDER BY a.start_time ASC
    `, {
      replacements: { providerId, todayStart, todayEnd },
      type: QueryTypes.SELECT
    })

    res.json(appointments)
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.getAllAppointments = async (req, res) => {
  try {
    const providerId = req.user.id
    const { status, page = 1, limit = 10 } = req.query
    const offset = (page - 1) * limit

    let whereStatus = ''
    if (status) whereStatus = `AND a.status = :status`

    const appointments = await sequelize.query(`
      SELECT 
        a.appointment_id,
        a.start_time,
        a.end_time,
        a.status,
        a.total_price,
        a.payment_status,
        c.name as customer_name,
        c.phone as customer_phone,
        s.name as service_name,
        st.name as staff_name,
        r.name as resource_name,
        l.name as location_name
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service s ON a.service_id = s.service_id
      LEFT JOIN staff st ON a.staff_id = st.staff_id
      LEFT JOIN resource r ON a.resource_id = r.resource_id
      LEFT JOIN location l ON a.location_id = l.location_id
      WHERE a.provider_id = :providerId
      ${whereStatus}
      ORDER BY a.start_time DESC
      LIMIT :limit OFFSET :offset
    `, {
      replacements: { providerId, status, limit: parseInt(limit), offset },
      type: QueryTypes.SELECT
    })

    res.json(appointments)
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.getMyCommission = async (req, res) => {
  try {
    const providerId = req.user.id

    // Récupérer la config commission du provider
    const [provider] = await sequelize.query(`
      SELECT commission_type, commission_value
      FROM provider
      WHERE provider_id = :providerId
    `, {
      replacements: { providerId },
      type: QueryTypes.SELECT
    })

    if (!provider) {
      return res.status(404).json({ message: 'Prestataire introuvable' })
    }

    const type  = provider.commission_type  || 'percentage'
    const value = parseFloat(provider.commission_value || 10)

    // Calculer les totaux cumulés (RDV terminés) — TOUS
    const [stats] = await sequelize.query(`
      SELECT
        COALESCE(SUM(total_price), 0) AS total_revenue,
        COUNT(*) AS completed_count,
        COALESCE(SUM(
          CASE
            WHEN :type = 'fixed' THEN CAST(:value AS DECIMAL)
            WHEN :type = 'percentage' THEN total_price * (CAST(:value AS DECIMAL) / 100.0)
            ELSE 0
          END
        ), 0) AS total_commission
      FROM appointment
      WHERE provider_id = :providerId
      AND status = 'completed'
    `, {
      replacements: { providerId, type, value },
      type: QueryTypes.SELECT
    })

    // Calculer la commission ce mois
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)

    const [monthStats] = await sequelize.query(`
      SELECT
        COALESCE(SUM(
          CASE
            WHEN :type = 'fixed' THEN CAST(:value AS DECIMAL)
            WHEN :type = 'percentage' THEN total_price * (CAST(:value AS DECIMAL) / 100.0)
            ELSE 0
          END
        ), 0) AS commission_this_month
      FROM appointment
      WHERE provider_id = :providerId
      AND status = 'completed'
      AND start_time >= :monthStart
    `, {
      replacements: { providerId, type, value, monthStart },
      type: QueryTypes.SELECT
    })

    const totalRevenue    = parseFloat(stats.total_revenue)
    const totalCommission = parseFloat(stats.total_commission)

    res.json({
      commission_type: type,
      commission_value: value,
      total_revenue: totalRevenue,
      total_commission: totalCommission,
      net_revenue: totalRevenue - totalCommission,
      completed_count: parseInt(stats.completed_count),
      commission_this_month: parseFloat(monthStats.commission_this_month)
    })
  } catch (error) {
    console.error('GET MY COMMISSION ERROR:', error.message)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}