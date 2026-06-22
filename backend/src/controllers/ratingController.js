const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const Rating = require('../models/Rating')
const { v4: uuidv4 } = require('uuid')

// GET tous les avis du provider
exports.getRatings = async (req, res) => {
  try {
    const { published } = req.query
    let wherePublished = ''
    let replacements = { providerId: req.user.id }

    if (published === 'true') {
      wherePublished = 'AND r.is_published = true'
    } else if (published === 'false') {
      wherePublished = 'AND r.is_published = false'
    }

    const ratings = await sequelize.query(`
      SELECT 
        r.rating_id, r.score_global, r.comment,
        r.is_published, r.submitted_at,
        c.name as customer_name,
        st.name as staff_name,
        s.name as service_name,
        a.start_time as appointment_date,
        a.appointment_id,
        rd_quality.score as quality,
        rd_punct.score as punctuality,
        rd_comm.score as communication,
        rd_prof.score as professionalism,
        rd_value.score as value_for_money
      FROM rating r
      JOIN customer c ON r.customer_id = c.customer_id
      JOIN appointment a ON r.appointment_id = a.appointment_id
      JOIN service s ON a.service_id = s.service_id
      LEFT JOIN staff st ON r.staff_id = st.staff_id
      LEFT JOIN rating_dimension rd_quality 
        ON rd_quality.rating_id = r.rating_id AND rd_quality.dimension = 'quality'
      LEFT JOIN rating_dimension rd_punct 
        ON rd_punct.rating_id = r.rating_id AND rd_punct.dimension = 'punctuality'
      LEFT JOIN rating_dimension rd_comm 
        ON rd_comm.rating_id = r.rating_id AND rd_comm.dimension = 'communication'
      LEFT JOIN rating_dimension rd_prof 
        ON rd_prof.rating_id = r.rating_id AND rd_prof.dimension = 'professionalism'
      LEFT JOIN rating_dimension rd_value 
        ON rd_value.rating_id = r.rating_id AND rd_value.dimension = 'value_for_money'
      WHERE r.provider_id = :providerId ${wherePublished}
      ORDER BY r.submitted_at DESC
    `, { replacements, type: QueryTypes.SELECT })

    return res.json(ratings)
  } catch (error) {
    console.error('GET RATINGS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// GET stats réputation
exports.getReputationStats = async (req, res) => {
  try {
    const [stats] = await sequelize.query(`
      SELECT
        COALESCE(AVG(r.score_global), 0) as avg_global,
        COUNT(r.rating_id) as total_ratings,
        COUNT(CASE WHEN r.is_published = true THEN 1 END) as published_count,
        COUNT(CASE WHEN r.is_published = false THEN 1 END) as pending_count,
        COALESCE(AVG(CASE WHEN rd.dimension = 'quality' THEN rd.score END), 0) as avg_quality,
        COALESCE(AVG(CASE WHEN rd.dimension = 'punctuality' THEN rd.score END), 0) as avg_punctuality,
        COALESCE(AVG(CASE WHEN rd.dimension = 'communication' THEN rd.score END), 0) as avg_communication,
        COALESCE(AVG(CASE WHEN rd.dimension = 'professionalism' THEN rd.score END), 0) as avg_professionalism,
        COALESCE(AVG(CASE WHEN rd.dimension = 'value_for_money' THEN rd.score END), 0) as avg_value_for_money
      FROM rating r
      LEFT JOIN rating_dimension rd ON rd.rating_id = r.rating_id
      WHERE r.provider_id = :providerId AND r.is_published = true
    `, {
      replacements: { providerId: req.user.id },
      type: QueryTypes.SELECT
    })

    return res.json(stats)
  } catch (error) {
    console.error('GET REPUTATION ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// POST créer un avis (avec calcul automatique du score_global)
exports.createRating = async (req, res) => {
  try {
    const DIMENSION_KEYS = ['quality', 'punctuality', 'communication', 'professionalism', 'value_for_money']

    // Validation des critères
    const dimScores = DIMENSION_KEYS.map(k => Number(req.body[k]))
    const allValid = dimScores.every(v => v >= 1 && v <= 5)
    if (!allValid) {
      return res.status(400).json({ message: 'Tous les critères doivent être notés entre 1 et 5' })
    }

    // Calcul automatique du score global = moyenne des 5 critères (côté serveur)
    const score_global = Math.round((dimScores.reduce((a, b) => a + b, 0) / dimScores.length) * 10) / 10

    const { appointment_id, comment } = req.body

    // Vérifier que le rendez-vous appartient au client et est terminé
    const [appointment] = await sequelize.query(`
      SELECT a.appointment_id, a.provider_id, a.service_id, a.staff_id
      FROM appointment a
      WHERE a.appointment_id = :appointmentId
        AND a.customer_id = :customerId
        AND a.status = 'completed'
    `, {
      replacements: { appointmentId: appointment_id, customerId: req.user.id },
      type: QueryTypes.SELECT
    })

    if (!appointment) {
      return res.status(404).json({ message: 'Rendez-vous introuvable ou non éligible' })
    }

    // Vérifier qu'il n'y a pas déjà un avis
    const [existing] = await sequelize.query(`
      SELECT rating_id FROM rating WHERE appointment_id = :appointmentId
    `, {
      replacements: { appointmentId: appointment_id },
      type: QueryTypes.SELECT
    })

    if (existing) {
      return res.status(409).json({ message: 'Un avis a déjà été soumis pour ce rendez-vous' })
    }

    const rating_id = uuidv4()

    // Insérer le rating avec le score_global calculé automatiquement
    await sequelize.query(`
      INSERT INTO rating (rating_id, appointment_id, customer_id, provider_id, staff_id, score_global, comment, is_published, submitted_at)
      VALUES (:rating_id, :appointment_id, :customer_id, :provider_id, :staff_id, :score_global, :comment, false, NOW())
    `, {
      replacements: {
        rating_id,
        appointment_id,
        customer_id: req.user.id,
        provider_id: appointment.provider_id,
        staff_id: appointment.staff_id || null,
        score_global,
        comment: comment || null
      },
      type: QueryTypes.INSERT
    })

    // Insérer les dimensions
    for (const key of DIMENSION_KEYS) {
      await sequelize.query(`
        INSERT INTO rating_dimension (rating_id, dimension, score)
        VALUES (:rating_id, :dimension, :score)
      `, {
        replacements: { rating_id, dimension: key, score: Number(req.body[key]) },
        type: QueryTypes.INSERT
      })
    }

    return res.status(201).json({
      message: 'Avis soumis ✓',
      score_global
    })
  } catch (error) {
    console.error('CREATE RATING ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// PATCH publier un avis
exports.publishRating = async (req, res) => {
  try {
    const rating = await Rating.findOne({
      where: { rating_id: req.params.id, provider_id: req.user.id }
    })
    if (!rating) return res.status(404).json({ message: 'Avis non trouvé' })

    await rating.update({ is_published: true })

    // Mettre à jour provider_reputation
    await sequelize.query(`
      INSERT INTO provider_reputation (provider_id, avg_global, total_ratings, last_updated)
      SELECT 
        provider_id,
        AVG(score_global),
        COUNT(*),
        NOW()
      FROM rating
      WHERE provider_id = :providerId AND is_published = true
      GROUP BY provider_id
      ON CONFLICT (provider_id) DO UPDATE SET
        avg_global = EXCLUDED.avg_global,
        total_ratings = EXCLUDED.total_ratings,
        last_updated = NOW()
    `, {
      replacements: { providerId: req.user.id },
      type: QueryTypes.INSERT
    })

    return res.json({ message: 'Avis publié ✓' })
  } catch (error) {
    console.error('PUBLISH ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// PATCH masquer un avis
exports.unpublishRating = async (req, res) => {
  try {
    const rating = await Rating.findOne({
      where: { rating_id: req.params.id, provider_id: req.user.id }
    })
    if (!rating) return res.status(404).json({ message: 'Avis non trouvé' })
    await rating.update({ is_published: false })
    return res.json({ message: 'Avis masqué' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}