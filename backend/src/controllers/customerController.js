const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const { v4: uuidv4 } = require('uuid')
const { createNotification } = require('./notificationController')

const formatDate = (dt) => new Date(dt).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const formatTime = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

exports.getProviderTypes = async (req, res) => {
  try {
    const types = await sequelize.query(`SELECT DISTINCT type FROM provider WHERE status = 'active' AND type IS NOT NULL ORDER BY type`, { type: QueryTypes.SELECT })
    return res.json(types.map(t => t.type))
  } catch (error) { return res.status(500).json({ message: 'Erreur serveur', error: error.message }) }
}

exports.getCities = async (req, res) => {
  try {
    const cities = await sequelize.query(`SELECT DISTINCT l.city FROM location l JOIN provider p ON l.provider_id = p.provider_id WHERE p.status = 'active' AND l.city IS NOT NULL AND l.status = 'active' ORDER BY l.city`, { type: QueryTypes.SELECT })
    return res.json(cities.map(c => c.city))
  } catch (error) { return res.status(500).json({ message: 'Erreur serveur', error: error.message }) }
}

exports.getProviders = async (req, res) => {
  try {
    const { 
      type, q, city, service, sort, 
      lat, lng, radius,
      min_price, max_price,
      min_rating,
      min_reviews,
      available_today
    } = req.query

    let conditions = ["p.status = 'active'"]
    let replacements = {}

    if (type) { 
      conditions.push('p.type = :type')
      replacements.type = type 
    }

    if (q) {
      conditions.push(`(
        LOWER(unaccent(p.name)) LIKE LOWER(unaccent(:q))
        OR LOWER(unaccent(p.type)) LIKE LOWER(unaccent(:q))
        OR LOWER(unaccent(COALESCE(p.address, ''))) LIKE LOWER(unaccent(:q))
        OR EXISTS (
          SELECT 1 FROM location lq 
          WHERE lq.provider_id = p.provider_id 
            AND lq.status = 'active'
            AND (
              LOWER(unaccent(COALESCE(lq.city, ''))) LIKE LOWER(unaccent(:q))
              OR LOWER(unaccent(COALESCE(lq.address, ''))) LIKE LOWER(unaccent(:q))
              OR LOWER(unaccent(COALESCE(lq.name, ''))) LIKE LOWER(unaccent(:q))
            )
        )
        OR EXISTS (
          SELECT 1 FROM service sq
          WHERE sq.provider_id = p.provider_id
            AND sq.status = 'active'
            AND LOWER(unaccent(sq.name)) LIKE LOWER(unaccent(:q))
        )
      )`)
      replacements.q = `%${q}%`
    }

    if (city) { 
      conditions.push(`EXISTS (
        SELECT 1 FROM location l2 
        WHERE l2.provider_id = p.provider_id 
          AND LOWER(unaccent(l2.city)) = LOWER(unaccent(:city)) 
          AND l2.status = 'active'
      )`)
      replacements.city = city 
    }

    if (service) { 
      conditions.push(`EXISTS (
        SELECT 1 FROM service sv 
        WHERE sv.provider_id = p.provider_id 
          AND LOWER(unaccent(sv.name)) LIKE LOWER(unaccent(:service)) 
          AND sv.status = 'active'
      )`)
      replacements.service = `%${service}%` 
    }

    if (min_price) {
      conditions.push(`EXISTS (SELECT 1 FROM service sv WHERE sv.provider_id = p.provider_id AND sv.price >= :minPrice AND sv.status = 'active')`)
      replacements.minPrice = parseFloat(min_price)
    }
    if (max_price) {
      conditions.push(`EXISTS (SELECT 1 FROM service sv WHERE sv.provider_id = p.provider_id AND sv.price <= :maxPrice AND sv.status = 'active')`)
      replacements.maxPrice = parseFloat(max_price)
    }

    if (min_rating) {
      conditions.push('COALESCE(pr.avg_global, 0) >= :minRating')
      replacements.minRating = parseFloat(min_rating)
    }

    if (min_reviews) {
      conditions.push('COALESCE(pr.total_ratings, 0) >= :minReviews')
      replacements.minReviews = parseInt(min_reviews)
    }

    if (available_today === 'true') {
      conditions.push(`EXISTS (
        SELECT 1 FROM time_slot ts
        JOIN availability av ON ts.availability_id = av.availability_id
        WHERE av.provider_id = p.provider_id
          AND ts.is_booked = false
          AND ts.is_blocked = false
          AND CAST(ts.start_time AS DATE) = CURRENT_DATE
          AND ts.start_time > NOW()
      )`)
    }

    const useGPS = lat && lng
    if (useGPS) {
      const radiusMeters = parseInt(radius) || 10000
      conditions.push(`EXISTS (
        SELECT 1 FROM location lgps
        WHERE lgps.provider_id = p.provider_id
          AND lgps.status = 'active'
          AND lgps.coords IS NOT NULL
          AND ST_DWithin(lgps.coords::geography, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, :radius)
      )`)
      replacements.lat    = parseFloat(lat)
      replacements.lng    = parseFloat(lng)
      replacements.radius = radiusMeters
    }

    let orderBy = 'pr.avg_global DESC NULLS LAST'
    if (sort === 'popular')    orderBy = 'pr.total_ratings DESC NULLS LAST'
    if (sort === 'name')       orderBy = 'p.name ASC'
    if (sort === 'price_asc')  orderBy = 'min_service_price ASC NULLS LAST'
    if (sort === 'price_desc') orderBy = 'max_service_price DESC NULLS LAST'

    if (sort === 'distance' && useGPS) {
      orderBy = `(SELECT MIN(ST_Distance(ldist.coords::geography, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography))
                  FROM location ldist WHERE ldist.provider_id = p.provider_id AND ldist.status = 'active' AND ldist.coords IS NOT NULL) ASC NULLS LAST`
    }

    const distanceSelect = useGPS
      ? `, ROUND(CAST((SELECT MIN(ST_Distance(ldist2.coords::geography, ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography))
           FROM location ldist2 WHERE ldist2.provider_id = p.provider_id AND ldist2.status = 'active' AND ldist2.coords IS NOT NULL) / 1000 AS NUMERIC), 2) as distance_km`
      : ''

    const providers = await sequelize.query(`
      SELECT p.provider_id, p.name, p.type, p.address, p.phone,
        COALESCE(pr.avg_global, 0) as avg_global,
        COALESCE(pr.total_ratings, 0) as total_ratings,
        (SELECT MIN(sv.price) FROM service sv WHERE sv.provider_id = p.provider_id AND sv.status = 'active') as min_service_price,
        (SELECT MAX(sv.price) FROM service sv WHERE sv.provider_id = p.provider_id AND sv.status = 'active') as max_service_price,
        (SELECT MIN(ts.start_time) FROM time_slot ts JOIN availability av ON ts.availability_id = av.availability_id WHERE av.provider_id = p.provider_id AND ts.is_booked = false AND ts.is_blocked = false AND ts.start_time > NOW()) as next_slot,
        (SELECT STRING_AGG(DISTINCT l.city, ', ' ORDER BY l.city) FROM location l WHERE l.provider_id = p.provider_id AND l.status = 'active' AND l.city IS NOT NULL) as cities
        ${distanceSelect}
      FROM provider p
      LEFT JOIN provider_reputation pr ON pr.provider_id = p.provider_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderBy}
    `, { replacements, type: QueryTypes.SELECT })
    return res.json(providers)
  } catch (error) { 
    console.error('GET PROVIDERS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message }) 
  }
}

exports.getProviderDetail = async (req, res) => {
  try {
    const { providerId } = req.params

    const providerResult = await sequelize.query(`
      SELECT p.provider_id, p.name, p.type, p.address, p.phone,
        COALESCE(pr.avg_global, 0) as avg_global,
        COALESCE(pr.total_ratings, 0) as total_ratings,
        COALESCE(pr.avg_quality, 0) as avg_quality,
        COALESCE(pr.avg_punctuality, 0) as avg_punctuality,
        COALESCE(pr.avg_communication, 0) as avg_communication,
        COALESCE(pr.avg_professionalism, 0) as avg_professionalism,
        COALESCE(pr.avg_value_for_money, 0) as avg_value_for_money
      FROM provider p
      LEFT JOIN provider_reputation pr ON pr.provider_id = p.provider_id
      WHERE p.provider_id = :providerId AND p.status = 'active'
    `, { replacements: { providerId }, type: QueryTypes.SELECT })

    if (!providerResult || providerResult.length === 0) return res.status(404).json({ message: 'Provider non trouvé' })

    const locations = await sequelize.query(`
      SELECT l.location_id, l.name, l.address, l.city, l.phone,
        (SELECT MIN(ts.start_time)
         FROM time_slot ts
         JOIN availability av ON ts.availability_id = av.availability_id
         WHERE av.provider_id = l.provider_id
           AND ts.is_booked = false
           AND ts.is_blocked = false
           AND ts.start_time > NOW()
           AND (
             EXISTS (SELECT 1 FROM staff s WHERE s.staff_id = ts.staff_id AND s.location_id = l.location_id)
             OR
             EXISTS (SELECT 1 FROM resource r WHERE r.resource_id = ts.resource_id AND r.location_id = l.location_id)
           )
        ) as next_slot
      FROM location l WHERE l.provider_id = :providerId AND l.status = 'active' ORDER BY l.name
    `, { replacements: { providerId }, type: QueryTypes.SELECT })

    const services = await sequelize.query(`
      SELECT service_id, name, duration, price
      FROM service WHERE provider_id = :providerId AND status = 'active' ORDER BY name
    `, { replacements: { providerId }, type: QueryTypes.SELECT })

    const staff = await sequelize.query(`
      SELECT s.staff_id, s.name, s.role, s.phone, s.location_id,
        l.name as location_name, l.city as location_city,
        COALESCE(sr.avg_global, 0) as avg_global,
        (SELECT STRING_AGG(sv.name, ', ') FROM staff_service ss JOIN service sv ON ss.service_id = sv.service_id WHERE ss.staff_id = s.staff_id) as services,
        (SELECT JSON_AGG(JSON_BUILD_OBJECT('resource_id', r.resource_id, 'name', r.name, 'type', r.type) ORDER BY r.name)
         FROM staff_resource sres JOIN resource r ON sres.resource_id = r.resource_id
         WHERE sres.staff_id = s.staff_id AND r.status = 'active') as resources
      FROM staff s
      JOIN location l ON s.location_id = l.location_id
      LEFT JOIN staff_reputation sr ON sr.staff_id = s.staff_id
      WHERE s.provider_id = :providerId AND s.status = 'active'
      ORDER BY l.name, s.name
    `, { replacements: { providerId }, type: QueryTypes.SELECT })

    const resources = await sequelize.query(`
      SELECT r.resource_id, r.name, r.type, r.capacity, r.location_id, l.name as location_name, l.city as location_city
      FROM resource r
      JOIN location l ON r.location_id = l.location_id
      WHERE r.provider_id = :providerId AND r.status = 'active'
      ORDER BY l.name, r.name
    `, { replacements: { providerId }, type: QueryTypes.SELECT })

    const ratings = await sequelize.query(`
      SELECT r.rating_id, r.score_global, r.comment, r.submitted_at,
        c.name as customer_name,
        st.name as staff_name
      FROM rating r
      JOIN customer c ON r.customer_id = c.customer_id
      LEFT JOIN staff st ON r.staff_id = st.staff_id
      WHERE r.provider_id = :providerId AND r.is_published = true
      ORDER BY r.submitted_at DESC
      LIMIT 10
    `, { replacements: { providerId }, type: QueryTypes.SELECT })

    return res.json({ provider: providerResult[0], locations, services, staff, resources, ratings })
  } catch (error) {
    console.error('GET PROVIDER DETAIL ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.getProviderSlots = async (req, res) => {
  try {
    const { providerId } = req.params
    const { date, staff_id, resource_id } = req.query
    if (!date) return res.status(400).json({ message: 'Date obligatoire' })

    const cleanStaffId    = (staff_id    === 'null' || staff_id    === 'undefined' || !staff_id)    ? null : staff_id
    const cleanResourceId = (resource_id === 'null' || resource_id === 'undefined' || !resource_id) ? null : resource_id

    const whereClauses = [
      'a.provider_id = :providerId',
      'CAST(ts.start_time AS DATE) = CAST(:date AS DATE)',
      'ts.is_booked = false',
      'ts.is_blocked = false',
      'ts.start_time > NOW()'
    ]
    const replacements = { providerId, date }

    if (cleanStaffId) {
      whereClauses.push('ts.staff_id = :staffId')
      replacements.staffId = cleanStaffId
    }

    if (cleanResourceId) {
      whereClauses.push('ts.resource_id = :resourceId')
      replacements.resourceId = cleanResourceId
    }

    const whereStr = whereClauses.join(' AND ')
    const slots = await sequelize.query(
      `SELECT ts.slot_id, ts.start_time, ts.end_time,
              ts.staff_id, ts.resource_id,
              s.name as staff_name,
              r.name as resource_name,
              a.location_id
       FROM time_slot ts
       INNER JOIN availability a ON ts.availability_id = a.availability_id
       LEFT JOIN staff    s ON ts.staff_id    = s.staff_id
       LEFT JOIN resource r ON ts.resource_id = r.resource_id
       WHERE ${whereStr}
       ORDER BY ts.start_time ASC`,
      { replacements, type: QueryTypes.SELECT }
    )

    return res.json(slots)
  } catch (error) {
    console.error('GET SLOTS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.bookAppointment = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const { provider_id, service_id, slot_id, start_time, end_time, staff_id, location_id, resource_id } = req.body
    const customerId = req.user.id

    if (!provider_id || !service_id || !start_time || !end_time) {
      await t.rollback()
      return res.status(400).json({ message: 'Donnees manquantes' })
    }

    const startDate = new Date(start_time)
    if (startDate < new Date()) {
      await t.rollback()
      return res.status(400).json({ message: 'Impossible de reserver un creneau dans le passe.' })
    }

    const serviceResult = await sequelize.query(
      `SELECT * FROM service WHERE service_id = :serviceId AND provider_id = :providerId AND status = 'active'`,
      { replacements: { serviceId: service_id, providerId: provider_id }, type: QueryTypes.SELECT }
    )
    if (!serviceResult || serviceResult.length === 0) {
      await t.rollback()
      return res.status(400).json({ message: 'Service invalide' })
    }
    const service = serviceResult[0]

    // ── Conflit CLIENT : le client a-t-il deja un RDV qui chevauche ? ──
    // Un client ne peut pas etre a deux rendez-vous en meme temps,
    // meme chez des prestataires / avec des staff ou ressources differents.
    const clientConflict = await sequelize.query(
      `SELECT 1 FROM appointment
       WHERE customer_id = :customerId
         AND status NOT IN ('cancelled', 'no_show')
         AND start_time < :endTime
         AND end_time   > :startTime
       LIMIT 1`,
      { replacements: { customerId, startTime: start_time, endTime: end_time }, type: QueryTypes.SELECT }
    )
    if (clientConflict.length > 0) {
      await t.rollback()
      return res.status(409).json({ message: 'Vous avez deja un rendez-vous sur ce creneau. Choisissez un autre horaire.' })
    }

    if (staff_id) {
      const staffConflict = await sequelize.query(
        `SELECT 1 FROM time_slot
         WHERE staff_id = :staffId AND is_booked = true
           AND start_time < :endTime AND end_time > :startTime
         LIMIT 1`,
        { replacements: { staffId: staff_id, startTime: start_time, endTime: end_time }, type: QueryTypes.SELECT }
      )
      if (staffConflict.length > 0) {
        await t.rollback()
        return res.status(409).json({ message: 'Ce membre du personnel est deja reserve sur ce creneau. Choisissez un autre creneau.' })
      }
    }

    let resName = 'cette ressource'
    if (resource_id) {
      const resInfo = await sequelize.query(
        `SELECT name FROM resource WHERE resource_id = :rid`,
        { replacements: { rid: resource_id }, type: QueryTypes.SELECT }
      )
      resName = resInfo[0]?.name || 'cette ressource'

      const resourceConflict = await sequelize.query(
        `SELECT 1 FROM time_slot
         WHERE resource_id = :resourceId AND is_booked = true
           AND start_time < :endTime AND end_time > :startTime
         LIMIT 1`,
        { replacements: { resourceId: resource_id, startTime: start_time, endTime: end_time }, type: QueryTypes.SELECT }
      )
      if (resourceConflict.length > 0) {
        await t.rollback()
        return res.status(409).json({ message: `${resName} est deja reservee sur ce creneau. Choisissez un autre creneau ou une autre ressource.` })
      }
    }

    if (slot_id) {
      const slotResult = await sequelize.query(
        `SELECT slot_id FROM time_slot WHERE slot_id = :slotId AND is_booked = false AND is_blocked = false`,
        { replacements: { slotId: slot_id }, type: QueryTypes.SELECT }
      )
      if (!slotResult || slotResult.length === 0) {
        await t.rollback()
        return res.status(409).json({ message: 'Ce creneau n\'est plus disponible. Choisissez un autre creneau.' })
      }
      await sequelize.query(
        `UPDATE time_slot SET is_booked = true, booked_at = NOW() WHERE slot_id = :slotId`,
        { replacements: { slotId: slot_id }, type: QueryTypes.UPDATE, transaction: t }
      )
    } else if (staff_id) {
      await sequelize.query(
        `UPDATE time_slot SET is_booked = true, booked_at = NOW()
         WHERE staff_id = :staffId AND start_time = :startTime AND is_booked = false`,
        { replacements: { staffId: staff_id, startTime: start_time }, type: QueryTypes.UPDATE, transaction: t }
      )
    }

    if (resource_id) {
      await sequelize.query(
        `UPDATE time_slot SET is_booked = true, booked_at = NOW()
         WHERE resource_id = :resourceId AND start_time = :startTime AND is_booked = false`,
        { replacements: { resourceId: resource_id, startTime: start_time }, type: QueryTypes.UPDATE, transaction: t }
      )
    }

    const appointmentId = uuidv4()
    await sequelize.query(`
      INSERT INTO appointment
        (appointment_id, provider_id, customer_id, service_id, staff_id,
         slot_id, location_id, resource_id, start_time, end_time,
         status, total_price, amount_due, payment_status)
      VALUES
        (:appointmentId, :providerId, :customerId, :serviceId, :staffId,
         :slotId, :locationId, :resourceId, :startTime, :endTime,
         'pending', :price, :price, 'unpaid')
    `, {
      replacements: {
        appointmentId,
        providerId:  provider_id,
        customerId,
        serviceId:   service_id,
        staffId:     staff_id    || null,
        slotId:      slot_id     || null,
        locationId:  location_id || null,
        resourceId:  resource_id || null,
        startTime:   start_time,
        endTime:     end_time,
        price:       service.price
      },
      type: QueryTypes.INSERT,
      transaction: t
    })

    await t.commit()

    const infoResult = await sequelize.query(`
      SELECT c.name as customer_name, p.name as provider_name
      FROM customer c, provider p
      WHERE c.customer_id = :customerId AND p.provider_id = :providerId
    `, { replacements: { customerId, providerId: provider_id }, type: QueryTypes.SELECT })

    const variables = {
      service_name:     service.name,
      provider_name:    infoResult[0]?.provider_name || '',
      customer_name:    infoResult[0]?.customer_name || 'Un client',
      appointment_date: formatDate(start_time),
      appointment_time: formatTime(start_time)
    }

    await createNotification({
      appointment_id: appointmentId, provider_id: provider_id,
      recipient_type: 'provider_admin', recipient_id: provider_id,
      event_trigger: 'new_appointment', variables
    })

    await createNotification({
      appointment_id: appointmentId, provider_id: provider_id,
      recipient_type: 'customer', recipient_id: customerId,
      event_trigger: 'appointment_confirmed', variables
    })

    return res.status(201).json({ message: 'RDV reserve avec succes', appointment_id: appointmentId })

  } catch (error) {
    if (t) await t.rollback()
    console.error('BOOK ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.getMyAppointments = async (req, res) => {
  try {
    const customerId = req.user.id
    const appointments = await sequelize.query(`
      SELECT a.appointment_id, a.start_time, a.end_time, a.status, a.total_price, a.payment_status,
        a.service_id, a.staff_id, a.resource_id, a.location_id,
        p.name as provider_name, p.type as provider_type, p.provider_id,
        s.name as service_name, s.duration as service_duration,
        st.name as staff_name, l.name as location_name, l.city as location_city,
        CASE WHEN r.rating_id IS NOT NULL THEN true ELSE false END as has_rating
      FROM appointment a
      JOIN provider p ON a.provider_id = p.provider_id
      JOIN service s ON a.service_id = s.service_id
      LEFT JOIN staff st ON a.staff_id = st.staff_id
      LEFT JOIN location l ON a.location_id = l.location_id
      LEFT JOIN rating r ON r.appointment_id = a.appointment_id
      WHERE a.customer_id = :customerId
      ORDER BY a.start_time DESC
    `, { replacements: { customerId }, type: QueryTypes.SELECT })
    return res.json(appointments)
  } catch (error) { console.error('GET MY APPOINTMENTS ERROR:', error.message); return res.status(500).json({ message: 'Erreur serveur', error: error.message }) }
}

exports.cancelMyAppointment = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const customerId = req.user.id
    const apptResult = await sequelize.query(
      `SELECT * FROM appointment WHERE appointment_id = :id AND customer_id = :customerId`,
      { replacements: { id: req.params.id, customerId }, type: QueryTypes.SELECT }
    )
    if (!apptResult || apptResult.length === 0) { await t.rollback(); return res.status(404).json({ message: 'RDV non trouvé' }) }
    const appt = apptResult[0]

    await sequelize.query(`UPDATE appointment SET status = 'cancelled' WHERE appointment_id = :id`,
      { replacements: { id: req.params.id }, type: QueryTypes.UPDATE, transaction: t })

    if (appt.slot_id) {
      await sequelize.query(`UPDATE time_slot SET is_booked = false, booked_at = NULL WHERE slot_id = :slotId`,
        { replacements: { slotId: appt.slot_id }, type: QueryTypes.UPDATE, transaction: t })
    }
    if (appt.staff_id) {
      await sequelize.query(`UPDATE time_slot SET is_booked = false, booked_at = NULL WHERE staff_id = :staffId AND start_time = :startTime`,
        { replacements: { staffId: appt.staff_id, startTime: appt.start_time }, type: QueryTypes.UPDATE, transaction: t })
    }
    if (appt.resource_id) {
      await sequelize.query(`UPDATE time_slot SET is_booked = false, booked_at = NULL WHERE resource_id = :resourceId AND start_time = :startTime`,
        { replacements: { resourceId: appt.resource_id, startTime: appt.start_time }, type: QueryTypes.UPDATE, transaction: t })
    }

    await t.commit()

    const info = await sequelize.query(`
      SELECT a.start_time, c.name as customer_name, s.name as service_name, p.name as provider_name, a.customer_id, a.provider_id
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service  s ON a.service_id  = s.service_id
      JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.appointment_id = :id
    `, { replacements: { id: req.params.id }, type: QueryTypes.SELECT })

    if (info.length > 0) {
      const i = info[0]
      const variables = {
        service_name:     i.service_name,
        provider_name:    i.provider_name,
        customer_name:    i.customer_name,
        appointment_date: formatDate(i.start_time),
        appointment_time: formatTime(i.start_time)
      }
      await createNotification({
        appointment_id: req.params.id, provider_id: i.provider_id,
        recipient_type: 'customer', recipient_id: i.customer_id,
        event_trigger: 'appointment_cancelled', variables
      })
      await createNotification({
        appointment_id: req.params.id, provider_id: i.provider_id,
        recipient_type: 'provider_admin', recipient_id: i.provider_id,
        event_trigger: 'appointment_cancelled_provider', variables
      })
    }

    return res.json({ message: 'RDV annulé' })
  } catch (error) {
    if (t) await t.rollback()
    console.error('CANCEL ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.getRescheduleSlots = async (req, res) => {
  try {
    const { id } = req.params
    const { date } = req.query
    const customerId = req.user.id

    if (!date) return res.status(400).json({ message: 'Date obligatoire' })

    const apptResult = await sequelize.query(`
      SELECT a.appointment_id, a.start_time, a.end_time, a.status,
             a.service_id, a.provider_id, a.staff_id, a.resource_id, a.location_id,
             s.duration
      FROM appointment a
      INNER JOIN service s ON s.service_id = a.service_id
      WHERE a.appointment_id = :id
        AND a.customer_id = :customerId
        AND a.status IN ('pending', 'confirmed')
        AND a.start_time > NOW()
    `, { replacements: { id, customerId }, type: QueryTypes.SELECT })

    if (!apptResult || apptResult.length === 0) {
      return res.status(404).json({ message: 'Rendez-vous introuvable ou non modifiable' })
    }

    const appt = apptResult[0]

    // Slots separes (staff XOR resource). On part de l'entite principale :
    //  - s'il y a un staff -> on liste les slots du staff
    //  - sinon -> on liste les slots de la resource
    const whereClauses = [
      'av.provider_id = :providerId',
      'CAST(ts.start_time AS DATE) = CAST(:date AS DATE)',
      'ts.is_booked = false',
      'ts.is_blocked = false',
      'ts.start_time > NOW()'
    ]
    const replacements = { providerId: appt.provider_id, date }

    if (appt.staff_id) {
      whereClauses.push('ts.staff_id = :staffId')
      replacements.staffId = appt.staff_id

      // Si le RDV a AUSSI une resource, ne garder que les horaires
      // ou cette resource est elle aussi libre (slot separe).
      if (appt.resource_id) {
        whereClauses.push(`EXISTS (
          SELECT 1 FROM time_slot ts2
          WHERE ts2.resource_id = :resourceId
            AND ts2.start_time = ts.start_time
            AND ts2.is_booked = false
            AND ts2.is_blocked = false
        )`)
        replacements.resourceId = appt.resource_id
      }
    } else if (appt.resource_id) {
      whereClauses.push('ts.resource_id = :resourceId')
      replacements.resourceId = appt.resource_id
    }

    const slots = await sequelize.query(`
      SELECT ts.slot_id, ts.start_time, ts.end_time,
             ts.staff_id, ts.resource_id,
             s.name as staff_name,
             r.name as resource_name
      FROM time_slot ts
      INNER JOIN availability av ON ts.availability_id = av.availability_id
      LEFT JOIN staff s ON ts.staff_id = s.staff_id
      LEFT JOIN resource r ON ts.resource_id = r.resource_id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY ts.start_time ASC
    `, { replacements, type: QueryTypes.SELECT })

    return res.json({ appointment: appt, slots: slots || [] })
  } catch (error) {
    console.error('GET RESCHEDULE SLOTS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.rescheduleAppointment = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const { id } = req.params
    const { new_slot_id, new_start_time, new_end_time } = req.body
    const customerId = req.user.id

    if (!new_start_time || !new_end_time) {
      await t.rollback()
      return res.status(400).json({ message: 'Nouveaux horaires obligatoires' })
    }

    const apptResult = await sequelize.query(`
      SELECT appointment_id, provider_id, status, slot_id, start_time, staff_id, resource_id
      FROM appointment 
      WHERE appointment_id = :id 
        AND customer_id = :customerId
        AND status IN ('pending', 'confirmed')
        AND start_time > NOW()
    `, { replacements: { id, customerId }, type: QueryTypes.SELECT, transaction: t })

    if (!apptResult || apptResult.length === 0) {
      await t.rollback()
      return res.status(404).json({ message: 'Rendez-vous introuvable ou non modifiable' })
    }

    const appt = apptResult[0]
    const oldStatus = appt.status
    const oldSlotId = appt.slot_id
    const oldStart  = appt.start_time

    if (new_slot_id) {
      const slotCheck = await sequelize.query(`
        SELECT slot_id FROM time_slot 
        WHERE slot_id = :slotId AND is_booked = false AND is_blocked = false
      `, { replacements: { slotId: new_slot_id }, type: QueryTypes.SELECT, transaction: t })

      if (!slotCheck || slotCheck.length === 0) {
        await t.rollback()
        return res.status(409).json({ message: 'Ce créneau n\'est plus disponible' })
      }
    }

    // ── Conflit CLIENT : un AUTRE RDV du client chevauche-t-il le nouvel horaire ? ──
    // (on exclut le RDV en cours de modification via appointment_id != :id)
    const clientConflict = await sequelize.query(
      `SELECT 1 FROM appointment
       WHERE customer_id = :customerId
         AND appointment_id != :id
         AND status NOT IN ('cancelled', 'no_show')
         AND start_time < :newEnd
         AND end_time   > :newStart
       LIMIT 1`,
      { replacements: { customerId, id, newStart: new_start_time, newEnd: new_end_time }, type: QueryTypes.SELECT, transaction: t }
    )
    if (clientConflict.length > 0) {
      await t.rollback()
      return res.status(409).json({ message: 'Vous avez deja un autre rendez-vous sur ce creneau. Choisissez un autre horaire.' })
    }

    if (oldSlotId) {
      await sequelize.query(`UPDATE time_slot SET is_booked = false, booked_at = NULL WHERE slot_id = :slotId`,
        { replacements: { slotId: oldSlotId }, type: QueryTypes.UPDATE, transaction: t })
    }
    if (appt.resource_id) {
      await sequelize.query(`UPDATE time_slot SET is_booked = false, booked_at = NULL WHERE resource_id = :resourceId AND start_time = :oldStart`,
        { replacements: { resourceId: appt.resource_id, oldStart }, type: QueryTypes.UPDATE, transaction: t })
    }

    if (new_slot_id) {
      await sequelize.query(`UPDATE time_slot SET is_booked = true, booked_at = NOW() WHERE slot_id = :slotId`,
        { replacements: { slotId: new_slot_id }, type: QueryTypes.UPDATE, transaction: t })
    }
    if (appt.resource_id) {
      await sequelize.query(`UPDATE time_slot SET is_booked = true, booked_at = NOW() WHERE resource_id = :resourceId AND start_time = :newStart AND is_booked = false`,
        { replacements: { resourceId: appt.resource_id, newStart: new_start_time }, type: QueryTypes.UPDATE, transaction: t })
    }

    const newStatus = 'pending'

    await sequelize.query(`
      UPDATE appointment
      SET start_time = :newStart, end_time = :newEnd, slot_id = :newSlotId, status = :newStatus
      WHERE appointment_id = :id
    `, {
      replacements: { id, newStart: new_start_time, newEnd: new_end_time, newSlotId: new_slot_id || null, newStatus },
      type: QueryTypes.UPDATE, transaction: t
    })

    await t.commit()

    const info = await sequelize.query(`
      SELECT c.name as customer_name, s.name as service_name, p.name as provider_name, a.customer_id, a.provider_id
      FROM appointment a
      JOIN customer c ON a.customer_id = c.customer_id
      JOIN service  s ON a.service_id  = s.service_id
      JOIN provider p ON a.provider_id = p.provider_id
      WHERE a.appointment_id = :id
    `, { replacements: { id }, type: QueryTypes.SELECT })

    if (info.length > 0) {
      const i = info[0]
      const variables = {
        service_name:     i.service_name,
        provider_name:    i.provider_name,
        customer_name:    i.customer_name,
        appointment_date: formatDate(new_start_time),
        appointment_time: formatTime(new_start_time)
      }
      await createNotification({
        appointment_id: id, provider_id: i.provider_id,
        recipient_type: 'provider_admin', recipient_id: i.provider_id,
        event_trigger: 'new_appointment', variables
      })
      await createNotification({
        appointment_id: id, provider_id: i.provider_id,
        recipient_type: 'customer', recipient_id: i.customer_id,
        event_trigger: 'appointment_confirmed', variables
      })
    }

    return res.json({ message: 'Rendez-vous modifié avec succès', newStatus, requiresConfirmation: oldStatus === 'confirmed' })
  } catch (error) {
    if (t) await t.rollback()
    console.error('RESCHEDULE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.submitRating = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const { appointment_id, score_global, comment, quality, punctuality, communication, professionalism, value_for_money } = req.body
    const customerId = req.user.id
    if (!appointment_id || !score_global) { await t.rollback(); return res.status(400).json({ message: 'RDV et note obligatoires' }) }
    const apptResult = await sequelize.query(`SELECT * FROM appointment WHERE appointment_id = :appointmentId AND customer_id = :customerId AND status = 'completed'`, { replacements: { appointmentId: appointment_id, customerId }, type: QueryTypes.SELECT })
    if (!apptResult || apptResult.length === 0) { await t.rollback(); return res.status(404).json({ message: 'RDV non trouvé ou non terminé' }) }
    const appt = apptResult[0]
    const ratingId = uuidv4()
    await sequelize.query(`INSERT INTO rating (rating_id, appointment_id, customer_id, provider_id, staff_id, score_global, comment, is_published, submitted_at) VALUES (:ratingId, :appointmentId, :customerId, :providerId, :staffId, :scoreGlobal, :comment, false, NOW())`,
      { replacements: { ratingId, appointmentId: appointment_id, customerId, providerId: appt.provider_id, staffId: appt.staff_id || null, scoreGlobal: parseInt(score_global), comment: comment || null }, type: QueryTypes.INSERT, transaction: t })
    const dims = { quality, punctuality, communication, professionalism, value_for_money }
    for (const [dimension, score] of Object.entries(dims)) {
      if (score) await sequelize.query(`INSERT INTO rating_dimension (dimension_id, rating_id, dimension, score) VALUES (:dimId, :ratingId, :dimension, :score)`,
        { replacements: { dimId: uuidv4(), ratingId, dimension, score: parseInt(score) }, type: QueryTypes.INSERT, transaction: t })
    }
    await t.commit()
    return res.status(201).json({ message: 'Avis soumis ✓' })
  } catch (error) { if (t) await t.rollback(); console.error('SUBMIT RATING ERROR:', error.message); return res.status(500).json({ message: 'Erreur serveur', error: error.message }) }
}

exports.getFavorites = async (req, res) => {
  try {
    const customerId = req.user.id
    const favorites = await sequelize.query(`
      SELECT f.favorite_id, f.provider_id, f.created_at, p.name, p.type, p.address, p.phone,
        COALESCE(pr.avg_global, 0) as avg_global, COALESCE(pr.total_ratings, 0) as total_ratings
      FROM customer_favorite f
      JOIN provider p ON f.provider_id = p.provider_id
      LEFT JOIN provider_reputation pr ON pr.provider_id = p.provider_id
      WHERE f.customer_id = :customerId ORDER BY f.created_at DESC
    `, { replacements: { customerId }, type: QueryTypes.SELECT })
    return res.json(favorites)
  } catch (error) { return res.status(500).json({ message: 'Erreur serveur', error: error.message }) }
}

exports.addFavorite = async (req, res) => {
  try {
    const customerId = req.user.id
    const { providerId } = req.params
    const existing = await sequelize.query('SELECT favorite_id FROM customer_favorite WHERE customer_id = :customerId AND provider_id = :providerId', { replacements: { customerId, providerId }, type: QueryTypes.SELECT })
    if (existing.length > 0) return res.status(400).json({ message: 'Déjà dans les favoris' })
    await sequelize.query('INSERT INTO customer_favorite (favorite_id, customer_id, provider_id) VALUES (:id, :customerId, :providerId)', { replacements: { id: uuidv4(), customerId, providerId }, type: QueryTypes.INSERT })
    return res.status(201).json({ message: 'Ajouté aux favoris ✓' })
  } catch (error) { return res.status(500).json({ message: 'Erreur serveur', error: error.message }) }
}

exports.removeFavorite = async (req, res) => {
  try {
    const customerId = req.user.id
    const { providerId } = req.params
    await sequelize.query('DELETE FROM customer_favorite WHERE customer_id = :customerId AND provider_id = :providerId', { replacements: { customerId, providerId }, type: QueryTypes.DELETE })
    return res.json({ message: 'Retiré des favoris' })
  } catch (error) { return res.status(500).json({ message: 'Erreur serveur', error: error.message }) }
}