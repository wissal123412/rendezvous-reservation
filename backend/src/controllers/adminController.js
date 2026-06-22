const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')

// ─── Formule SQL réutilisable pour calculer la commission par opération ───
const COMMISSION_FORMULA = `
  CASE 
    WHEN a.status = 'completed' AND p.commission_type = 'fixed' 
      THEN p.commission_value
    WHEN a.status = 'completed' AND p.commission_type = 'percentage' 
      THEN a.total_price * (p.commission_value / 100)
    ELSE 0
  END
`

// ─── GET statistiques globales (avec commissions cumulées) ────────────
exports.getStats = async (req, res) => {
  try {
    const [stats] = await sequelize.query(`
      SELECT
        -- Compteurs généraux
        (SELECT COUNT(*) FROM provider WHERE status = 'active')  AS total_providers,
        (SELECT COUNT(*) FROM provider)                           AS total_providers_all,
        (SELECT COUNT(*) FROM customer)                           AS total_customers,
        (SELECT COUNT(*) FROM appointment)                        AS total_appointments,
        (SELECT COUNT(*) FROM appointment WHERE status = 'completed')  AS completed_appointments,
        (SELECT COUNT(*) FROM appointment WHERE status = 'pending')    AS pending_appointments,
        (SELECT COUNT(*) FROM appointment WHERE status = 'cancelled')  AS cancelled_appointments,

        -- Revenus bruts cumulés (tous prestataires confondus)
        (SELECT COALESCE(SUM(total_price), 0)
           FROM appointment WHERE status = 'completed') AS total_revenue,

        -- COMMISSION CUMULÉE — selon le type de chaque prestataire
        (SELECT COALESCE(SUM(${COMMISSION_FORMULA}), 0)
           FROM appointment a
           JOIN provider p ON a.provider_id = p.provider_id
           WHERE a.status = 'completed') AS total_commission,

        -- Panier moyen
        (SELECT COALESCE(AVG(total_price), 0)
           FROM appointment WHERE status = 'completed') AS avg_order_value,

        -- Ce mois
        (SELECT COUNT(*) FROM appointment
           WHERE created_at >= date_trunc('month', NOW())) AS appointments_this_month,
        (SELECT COALESCE(SUM(total_price), 0)
           FROM appointment
           WHERE status = 'completed'
             AND created_at >= date_trunc('month', NOW())) AS revenue_this_month,

        -- COMMISSION CE MOIS — cumulée
        (SELECT COALESCE(SUM(${COMMISSION_FORMULA}), 0)
           FROM appointment a
           JOIN provider p ON a.provider_id = p.provider_id
           WHERE a.status = 'completed'
             AND a.created_at >= date_trunc('month', NOW())) AS commission_this_month,

        -- Croissance (7 derniers jours)
        (SELECT COUNT(*) FROM provider  WHERE created_at >= NOW() - INTERVAL '7 days') AS new_providers_week,
        (SELECT COUNT(*) FROM customer  WHERE created_at >= NOW() - INTERVAL '7 days') AS new_customers_week,

        -- COMBIEN DE PRESTATAIRES EN POURCENTAGE / EN FIXE
        (SELECT COUNT(*) FROM provider WHERE commission_type = 'percentage') AS providers_percentage,
        (SELECT COUNT(*) FROM provider WHERE commission_type = 'fixed') AS providers_fixed
    `, { type: QueryTypes.SELECT })

    return res.json(stats)
  } catch (error) {
    console.error('GET STATS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── GET tous les providers avec commissions cumulées ─────────────────
exports.getProviders = async (req, res) => {
  try {
    const providers = await sequelize.query(`
      SELECT
        p.provider_id,
        p.name,
        p.type,
        p.email,
        p.phone,
        p.address,
        p.status,
        p.created_at,
        p.commission_type,
        p.commission_value,

        COALESCE(pr.avg_global, 0)    AS avg_global,
        COALESCE(pr.total_ratings, 0) AS total_ratings,

        -- Volume RDV
        COUNT(DISTINCT a.appointment_id) AS total_appointments,
        COUNT(DISTINCT CASE WHEN a.status = 'completed'  THEN a.appointment_id END) AS completed_appointments,
        COUNT(DISTINCT CASE WHEN a.status = 'pending'    THEN a.appointment_id END) AS pending_appointments,
        COUNT(DISTINCT CASE WHEN a.status = 'cancelled'  THEN a.appointment_id END) AS cancelled_appointments,
        COUNT(DISTINCT CASE WHEN a.status = 'confirmed'  THEN a.appointment_id END) AS confirmed_appointments,

        -- Revenus bruts cumulés
        COALESCE(SUM(CASE WHEN a.status = 'completed' THEN a.total_price ELSE 0 END), 0) AS total_revenue,

        -- COMMISSION CUMULÉE selon le type
        COALESCE(SUM(${COMMISSION_FORMULA}), 0) AS total_commission,

        -- Net cumulé prestataire (revenus - commissions)
        COALESCE(SUM(
          CASE 
            WHEN a.status = 'completed' AND p.commission_type = 'fixed' 
              THEN a.total_price - p.commission_value
            WHEN a.status = 'completed' AND p.commission_type = 'percentage' 
              THEN a.total_price * (1 - p.commission_value / 100)
            ELSE 0
          END
        ), 0) AS net_revenue,

        -- Ce mois
        COALESCE(SUM(CASE WHEN a.status = 'completed'
          AND a.created_at >= date_trunc('month', NOW())
          THEN a.total_price ELSE 0 END), 0) AS revenue_this_month,
        COUNT(DISTINCT CASE WHEN a.created_at >= date_trunc('month', NOW())
          THEN a.appointment_id END) AS appointments_this_month,

        COUNT(DISTINCT a.customer_id) AS unique_customers,
        (SELECT COUNT(*) FROM service s WHERE s.provider_id = p.provider_id) AS total_services,
        MAX(a.start_time) AS last_appointment_at

      FROM provider p
      LEFT JOIN provider_reputation pr ON pr.provider_id = p.provider_id
      LEFT JOIN appointment a ON a.provider_id = p.provider_id
      GROUP BY p.provider_id, pr.avg_global, pr.total_ratings
      ORDER BY total_commission DESC
    `, { type: QueryTypes.SELECT })

    return res.json(providers)
  } catch (error) {
    console.error('GET PROVIDERS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── GET détail d'un prestataire (avec commission par opération) ──────
exports.getProviderDetail = async (req, res) => {
  try {
    const { id } = req.params

    // Infos générales
    const [provider] = await sequelize.query(`
      SELECT
        p.*,
        COALESCE(pr.avg_global, 0)    AS avg_global,
        COALESCE(pr.total_ratings, 0) AS total_ratings
      FROM provider p
      LEFT JOIN provider_reputation pr ON pr.provider_id = p.provider_id
      WHERE p.provider_id = :id
    `, { replacements: { id }, type: QueryTypes.SELECT })

    if (!provider) return res.status(404).json({ message: 'Prestataire introuvable' })

    // Stats financières cumulées
    const [financials] = await sequelize.query(`
      SELECT
        COALESCE(SUM(CASE WHEN a.status = 'completed' THEN a.total_price ELSE 0 END), 0) AS total_revenue,

        COALESCE(SUM(${COMMISSION_FORMULA}), 0) AS total_commission,

        COALESCE(SUM(
          CASE 
            WHEN a.status = 'completed' AND p.commission_type = 'fixed' 
              THEN a.total_price - p.commission_value
            WHEN a.status = 'completed' AND p.commission_type = 'percentage' 
              THEN a.total_price * (1 - p.commission_value / 100)
            ELSE 0
          END
        ), 0) AS net_revenue,

        COALESCE(AVG(CASE WHEN a.status = 'completed' THEN a.total_price END), 0) AS avg_order_value,
        COUNT(*)                                                                  AS total_appointments,
        COUNT(CASE WHEN a.status = 'completed' THEN 1 END)                       AS completed,
        COUNT(CASE WHEN a.status = 'pending'   THEN 1 END)                       AS pending,
        COUNT(CASE WHEN a.status = 'cancelled' THEN 1 END)                       AS cancelled,
        COUNT(CASE WHEN a.status = 'confirmed' THEN 1 END)                       AS confirmed,
        COUNT(DISTINCT a.customer_id)                                             AS unique_customers
      FROM appointment a
      JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.provider_id = :id
    `, { replacements: { id }, type: QueryTypes.SELECT })

    // Revenus mensuels (6 derniers mois) avec commissions
    const monthlyRevenue = await sequelize.query(`
      SELECT
        to_char(date_trunc('month', a.start_time), 'YYYY-MM') AS month,
        COALESCE(SUM(CASE WHEN a.status = 'completed' THEN a.total_price ELSE 0 END), 0) AS revenue,
        COALESCE(SUM(${COMMISSION_FORMULA}), 0) AS commission,
        COUNT(*) AS appointments
      FROM appointment a
      JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.provider_id = :id
        AND a.start_time >= NOW() - INTERVAL '6 months'
      GROUP BY date_trunc('month', a.start_time)
      ORDER BY date_trunc('month', a.start_time) ASC
    `, { replacements: { id }, type: QueryTypes.SELECT })

    // Services
    const services = await sequelize.query(`
      SELECT
        s.service_id, s.name, s.price, s.duration,
        COUNT(a.appointment_id) AS booking_count,
        COALESCE(SUM(CASE WHEN a.status = 'completed' THEN a.total_price ELSE 0 END), 0) AS service_revenue
      FROM service s
      LEFT JOIN appointment a ON a.service_id = s.service_id AND a.provider_id = :id
      WHERE s.provider_id = :id
      GROUP BY s.service_id
      ORDER BY booking_count DESC
    `, { replacements: { id }, type: QueryTypes.SELECT })

    // ⭐ DERNIERS RDV avec COMMISSION PAR OPÉRATION
    const recentAppointments = await sequelize.query(`
      SELECT
        a.appointment_id,
        a.start_time,
        a.status,
        a.total_price,
        c.name AS customer_name,
        s.name AS service_name,
        -- Commission par opération
        CASE 
          WHEN a.status = 'completed' AND p.commission_type = 'fixed' 
            THEN p.commission_value
          WHEN a.status = 'completed' AND p.commission_type = 'percentage' 
            THEN a.total_price * (p.commission_value / 100)
          ELSE 0
        END AS commission_amount
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service s ON a.service_id = s.service_id
      JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.provider_id = :id
      ORDER BY a.start_time DESC
      LIMIT 20
    `, { replacements: { id }, type: QueryTypes.SELECT })

    return res.json({ provider, financials, monthlyRevenue, services, recentAppointments })
  } catch (error) {
    console.error('GET PROVIDER DETAIL ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── PATCH activer / désactiver un provider ───────────────────────────
exports.toggleProvider = async (req, res) => {
  try {
    const { status } = req.body
    const allowed = ['active', 'inactive', 'suspended']
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: 'Statut invalide' })
    }
    await sequelize.query(
      'UPDATE provider SET status = :status WHERE provider_id = :id',
      { replacements: { status, id: req.params.id }, type: QueryTypes.UPDATE }
    )
    return res.json({ message: `Provider ${status}` })
  } catch (error) {
    console.error('TOGGLE PROVIDER ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── PATCH modifier la commission d'un prestataire ────────────────────
exports.updateProviderCommission = async (req, res) => {
  try {
    const { id } = req.params
    const { commission_type, commission_value } = req.body

    if (!['percentage', 'fixed'].includes(commission_type)) {
      return res.status(400).json({ message: 'Type de commission invalide' })
    }
    const value = parseFloat(commission_value)
    if (isNaN(value) || value < 0) {
      return res.status(400).json({ message: 'Valeur invalide' })
    }
    if (commission_type === 'percentage' && value > 100) {
      return res.status(400).json({ message: 'Le pourcentage ne peut pas dépasser 100%' })
    }

    await sequelize.query(`
      UPDATE provider
      SET commission_type = :commission_type,
          commission_value = :commission_value
      WHERE provider_id = :id
    `, {
      replacements: { id, commission_type, commission_value: value },
      type: QueryTypes.UPDATE
    })

    return res.json({ 
      message: 'Commission mise à jour avec succès',
      commission_type,
      commission_value: value
    })
  } catch (error) {
    console.error('UPDATE COMMISSION ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}