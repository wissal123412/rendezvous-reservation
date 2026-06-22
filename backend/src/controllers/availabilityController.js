const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const Availability = require('../models/Availability')
const TimeSlot = require('../models/TimeSlot')
const { v4: uuidv4 } = require('uuid')

// ─── GET toutes les disponibilités ───────────────────────────────────────────
exports.getAvailabilities = async (req, res) => {
  try {
    const { staff_id, resource_id } = req.query
    let where = "WHERE a.provider_id = :providerId AND a.status = 'active'"
    const rep = { providerId: req.user.id }

    if (staff_id)    { where += ' AND a.staff_id = :staffId';       rep.staffId    = staff_id    }
    if (resource_id) { where += ' AND a.resource_id = :resourceId'; rep.resourceId = resource_id }

    const availabilities = await sequelize.query(`
      SELECT
        a.*,
        s.name AS staff_name,
        r.name AS resource_name,
        r.type AS resource_type,
        l.name AS location_name
      FROM availability a
      LEFT JOIN staff    s ON a.staff_id    = s.staff_id
      LEFT JOIN resource r ON a.resource_id = r.resource_id
      LEFT JOIN location l ON a.location_id = l.location_id
      ${where}
      ORDER BY a.day_of_week, a.start_time
    `, { replacements: rep, type: QueryTypes.SELECT })

    return res.json(availabilities)
  } catch (error) {
    console.error('GET AVAILABILITIES ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── POST créer une disponibilité (staff XOR resource) ───────────────────────
exports.createAvailability = async (req, res) => {
  try {
    const {
      staff_id, resource_id, location_id,
      day_of_week, start_time, end_time,
      valid_from, valid_until
    } = req.body

    // Validation de base
    if (day_of_week === undefined || !start_time || !end_time) {
      return res.status(400).json({ message: 'Jour, heure debut et fin obligatoires' })
    }

    // Validation XOR
    const hasStaff    = !!staff_id
    const hasResource = !!resource_id

    if (!hasStaff && !hasResource) {
      return res.status(400).json({ message: 'Un employe OU une ressource est obligatoire (contrainte XOR)' })
    }
    if (hasStaff && hasResource) {
      return res.status(400).json({ message: 'Impossible d\'assigner a un employe ET une ressource en meme temps (contrainte XOR)' })
    }

    // ── Vérification doublon ──────────────────────────────────────────────────
    // Une resource OU un staff ne peut pas avoir 2 availabilities le même jour
    const dayInt = parseInt(day_of_week)

    if (hasStaff) {
      const existing = await Availability.findOne({
        where: {
          staff_id:    staff_id,
          day_of_week: dayInt,
          status:      'active'
        }
      })
      if (existing) {
        return res.status(409).json({
          message: `Cet employe a deja une disponibilite configuree pour ce jour (${['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'][dayInt]}). Modifiez l'existante plutot que d'en creer une nouvelle.`
        })
      }
    }

    if (hasResource) {
      const existing = await Availability.findOne({
        where: {
          resource_id: resource_id,
          day_of_week: dayInt,
          status:      'active'
        }
      })
      if (existing) {
        return res.status(409).json({
          message: `Cette ressource a deja une disponibilite configuree pour ce jour (${['Dimanche','Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi'][dayInt]}). Modifiez l'existante plutot que d'en creer une nouvelle.`
        })
      }
    }
    // ─────────────────────────────────────────────────────────────────────────

    const availability = await Availability.create({
      availability_id: uuidv4(),
      staff_id:    hasStaff    ? staff_id    : null,
      resource_id: hasResource ? resource_id : null,
      provider_id: req.user.id,
      location_id: location_id || null,
      day_of_week: dayInt,
      start_time,
      end_time,
      valid_from:   valid_from  || null,
      valid_until:  valid_until || null,
      is_recurring: true,
      status: 'active'
    })

    await generateTimeSlotsForAvailability(availability)

    return res.status(201).json({
      message: 'Disponibilite creee + creneaux generes',
      availability
    })
  } catch (error) {
    console.error('CREATE AVAILABILITY ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── PUT modifier une disponibilité ──────────────────────────────────────────
exports.updateAvailability = async (req, res) => {
  try {
    const {
      staff_id, resource_id, location_id,
      day_of_week, start_time, end_time,
      valid_from, valid_until
    } = req.body

    const avail = await Availability.findOne({
      where: { availability_id: req.params.id, provider_id: req.user.id }
    })
    if (!avail) return res.status(404).json({ message: 'Disponibilite non trouvee' })

    // Validation XOR si l'un des deux est fourni
    const hasStaff    = staff_id    !== undefined ? !!staff_id    : !!avail.staff_id
    const hasResource = resource_id !== undefined ? !!resource_id : !!avail.resource_id

    if (hasStaff && hasResource) {
      return res.status(400).json({ message: 'Contrainte XOR : employe OU ressource, pas les deux' })
    }

    await avail.update({
      staff_id:    staff_id    !== undefined ? (staff_id    || null) : avail.staff_id,
      resource_id: resource_id !== undefined ? (resource_id || null) : avail.resource_id,
      location_id: location_id !== undefined ? (location_id || null) : avail.location_id,
      day_of_week: day_of_week !== undefined ? parseInt(day_of_week) : avail.day_of_week,
      start_time:  start_time  || avail.start_time,
      end_time:    end_time    || avail.end_time,
      valid_from:  valid_from  !== undefined ? (valid_from  || null) : avail.valid_from,
      valid_until: valid_until !== undefined ? (valid_until || null) : avail.valid_until,
    })

    // Supprimer les slots futurs non réservés et régénérer
    await sequelize.query(
      `DELETE FROM time_slot
       WHERE availability_id = :availabilityId
         AND is_booked = false
         AND start_time > NOW()`,
      { replacements: { availabilityId: req.params.id }, type: QueryTypes.DELETE }
    )

    await generateTimeSlotsForAvailability(avail)

    return res.json({ message: 'Disponibilite modifiee + creneaux regeneres' })
  } catch (error) {
    console.error('UPDATE AVAILABILITY ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── DELETE désactiver une disponibilité ─────────────────────────────────────
exports.deleteAvailability = async (req, res) => {
  try {
    const avail = await Availability.findOne({
      where: { availability_id: req.params.id, provider_id: req.user.id }
    })
    if (!avail) return res.status(404).json({ message: 'Disponibilite non trouvee' })

    await avail.update({ status: 'inactive' })

    await sequelize.query(
      `DELETE FROM time_slot
       WHERE availability_id = :availabilityId
         AND is_booked = false
         AND start_time > NOW()`,
      { replacements: { availabilityId: req.params.id }, type: QueryTypes.DELETE }
    )

    return res.json({ message: 'Disponibilite supprimee' })
  } catch (error) {
    console.error('DELETE AVAILABILITY ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── GET créneaux disponibles pour une date (customer) ───────────────────────
exports.getAvailableSlots = async (req, res) => {
  try {
    const { date, staff_id, resource_id } = req.query

    if (!date) return res.status(400).json({ message: 'Date obligatoire' })

    let extraWhere = ''
    const rep = { providerId: req.user.id, date }

    if (staff_id)    { extraWhere += ' AND ts.staff_id = :staffId';       rep.staffId    = staff_id    }
    if (resource_id) { extraWhere += ' AND ts.resource_id = :resourceId'; rep.resourceId = resource_id }

    const slots = await sequelize.query(`
      SELECT
        ts.slot_id, ts.start_time, ts.end_time, ts.is_booked,
        ts.staff_id, ts.resource_id,
        s.name AS staff_name,
        r.name AS resource_name
      FROM time_slot ts
      LEFT JOIN staff    s ON ts.staff_id    = s.staff_id
      LEFT JOIN resource r ON ts.resource_id = r.resource_id
      LEFT JOIN availability a ON ts.availability_id = a.availability_id
      WHERE a.provider_id = :providerId
        AND DATE(ts.start_time) = :date
        AND ts.is_booked  = false
        AND ts.is_blocked = false
        ${extraWhere}
      ORDER BY ts.start_time
    `, { replacements: rep, type: QueryTypes.SELECT })

    return res.json(slots)
  } catch (error) {
    console.error('GET SLOTS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── GET tous les slots du provider (page provider) ──────────────────────────
exports.getAllSlots = async (req, res) => {
  try {
    const { staff_id, resource_id } = req.query
    let where = 'a.provider_id = :providerId AND ts.start_time >= NOW()'
    const rep = { providerId: req.user.id }

    if (staff_id)    { where += ' AND ts.staff_id = :staffId';       rep.staffId    = staff_id    }
    if (resource_id) { where += ' AND ts.resource_id = :resourceId'; rep.resourceId = resource_id }

    const slots = await sequelize.query(`
      SELECT
        ts.slot_id, ts.start_time, ts.end_time,
        ts.is_booked, ts.is_blocked,
        ts.staff_id, ts.resource_id,
        s.name AS staff_name,
        r.name AS resource_name
      FROM time_slot ts
      LEFT JOIN staff    s ON ts.staff_id    = s.staff_id
      LEFT JOIN resource r ON ts.resource_id = r.resource_id
      LEFT JOIN availability a ON ts.availability_id = a.availability_id
      WHERE ${where}
      ORDER BY ts.start_time
      LIMIT 200
    `, { replacements: rep, type: QueryTypes.SELECT })

    return res.json(slots)
  } catch (error) {
    console.error('GET ALL SLOTS ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── FERMETURES DU SALON ─────────────────────────────────────────────────────

exports.getLocationClosures = async (req, res) => {
  try {
    const providerId = req.user.id
    const today = new Date().toISOString().slice(0, 10)
    const closures = await sequelize.query(`
      SELECT lc.*, l.name AS location_name, l.city AS location_city
      FROM location_closure lc
      JOIN location l ON lc.location_id = l.location_id
      WHERE lc.provider_id = :providerId AND lc.date >= :today
      ORDER BY lc.date ASC
    `, { replacements: { providerId, today }, type: QueryTypes.SELECT })
    return res.json(closures)
  } catch (error) {
    console.error('GET CLOSURES ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.createLocationClosure = async (req, res) => {
  try {
    const providerId = req.user.id
    const { location_id, date, is_closed, start_time, end_time, reason } = req.body

    if (!location_id) return res.status(400).json({ message: 'Site obligatoire' })
    if (!date)        return res.status(400).json({ message: 'Date obligatoire' })

    const locCheck = await sequelize.query(
      'SELECT location_id FROM location WHERE location_id = :locationId AND provider_id = :providerId',
      { replacements: { locationId: location_id, providerId }, type: QueryTypes.SELECT }
    )
    if (locCheck.length === 0) return res.status(403).json({ message: 'Site introuvable ou non autorise' })

    const existing = await sequelize.query(
      'SELECT closure_id FROM location_closure WHERE location_id = :locationId AND date = :date',
      { replacements: { locationId: location_id, date }, type: QueryTypes.SELECT }
    )
    if (existing.length > 0) return res.status(400).json({ message: 'Une fermeture existe deja pour ce site a cette date' })

    const closureId = uuidv4()
    const isClosed  = is_closed !== undefined ? Boolean(is_closed) : true

    await sequelize.query(
      `INSERT INTO location_closure (closure_id, provider_id, location_id, date, is_closed, start_time, end_time, reason)
       VALUES (:closureId, :providerId, :locationId, :date, :isClosed, :startTime, :endTime, :reason)`,
      {
        replacements: {
          closureId, providerId,
          locationId: location_id, date, isClosed,
          startTime: isClosed ? null : (start_time || null),
          endTime:   isClosed ? null : (end_time   || null),
          reason:    reason   || null
        },
        type: QueryTypes.INSERT
      }
    )
    return res.status(201).json({ message: 'Fermeture enregistree', closure_id: closureId })
  } catch (error) {
    console.error('CREATE CLOSURE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.deleteLocationClosure = async (req, res) => {
  try {
    const providerId = req.user.id
    const { id } = req.params
    const result = await sequelize.query(
      'SELECT closure_id FROM location_closure WHERE closure_id = :id AND provider_id = :providerId',
      { replacements: { id, providerId }, type: QueryTypes.SELECT }
    )
    if (result.length === 0) return res.status(404).json({ message: 'Fermeture introuvable' })
    await sequelize.query(
      'DELETE FROM location_closure WHERE closure_id = :id',
      { replacements: { id }, type: QueryTypes.DELETE }
    )
    return res.json({ message: 'Fermeture supprimee' })
  } catch (error) {
    console.error('DELETE CLOSURE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── Génération TimeSlots (staff OU resource) ─────────────────────────────────
async function generateTimeSlotsForAvailability(availability) {
  const slots   = []
  const today   = new Date()
  const endDate = new Date()
  endDate.setDate(today.getDate() + 28)

  for (let d = new Date(today); d <= endDate; d.setDate(d.getDate() + 1)) {
    if (d.getDay() !== availability.day_of_week) continue
    if (availability.valid_from  && d < new Date(availability.valid_from))  continue
    if (availability.valid_until && d > new Date(availability.valid_until)) continue

    const [startH, startM] = availability.start_time.split(':').map(Number)
    const [endH,   endM]   = availability.end_time.split(':').map(Number)

    const slotStart = new Date(d); slotStart.setHours(startH, startM, 0, 0)
    const slotEnd   = new Date(d); slotEnd.setHours(endH, endM, 0, 0)

    const current = new Date(slotStart)
    while (current < slotEnd) {
      const next = new Date(current)
      next.setMinutes(next.getMinutes() + 30)
      if (next > slotEnd) break

      slots.push({
        slot_id:         uuidv4(),
        staff_id:        availability.staff_id    || null,
        resource_id:     availability.resource_id || null,
        availability_id: availability.availability_id,
        start_time:      new Date(current),
        end_time:        new Date(next),
        is_booked:       false,
        is_blocked:      false
      })
      current.setMinutes(current.getMinutes() + 30)
    }
  }

  if (slots.length > 0) {
    await TimeSlot.bulkCreate(slots, { ignoreDuplicates: true })
  }
}

module.exports.generateTimeSlotsForAvailability = generateTimeSlotsForAvailability