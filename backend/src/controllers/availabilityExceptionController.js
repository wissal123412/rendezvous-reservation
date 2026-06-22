const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const { v4: uuidv4 } = require('uuid')

// GET exceptions — staff OU resource
exports.getExceptions = async (req, res) => {
  try {
    const providerId = req.user.id
    const { staff_id, resource_id } = req.query

    let where = 'WHERE ae.provider_id = :providerId'
    const rep = { providerId }

    if (staff_id)    { where += ' AND ae.staff_id = :staffId';       rep.staffId    = staff_id    }
    if (resource_id) { where += ' AND ae.resource_id = :resourceId'; rep.resourceId = resource_id }

    const exceptions = await sequelize.query(
      `SELECT ae.*,
        s.name AS staff_name,
        r.name AS resource_name,
        r.type AS resource_type
       FROM availability_exception ae
       LEFT JOIN staff    s ON ae.staff_id    = s.staff_id
       LEFT JOIN resource r ON ae.resource_id = r.resource_id
       ${where}
       ORDER BY ae.date ASC`,
      { replacements: rep, type: QueryTypes.SELECT }
    )

    return res.json(exceptions)
  } catch (err) {
    console.error('GET EXCEPTIONS ERROR:', err.message)
    return res.status(500).json({ message: 'Erreur serveur', error: err.message })
  }
}

// POST créer une exception (staff XOR resource)
exports.createException = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const providerId = req.user.id
    const { staff_id, resource_id, date, start_time, end_time, reason, is_closed } = req.body

    const hasStaff    = !!staff_id
    const hasResource = !!resource_id

    if (!hasStaff && !hasResource) {
      await t.rollback()
      return res.status(400).json({ message: 'Un employe OU une ressource est obligatoire.' })
    }
    if (hasStaff && hasResource) {
      await t.rollback()
      return res.status(400).json({ message: 'Impossible d\'assigner a un employe ET une ressource (contrainte XOR).' })
    }
    if (!date) {
      await t.rollback()
      return res.status(400).json({ message: 'La date est obligatoire.' })
    }

    const isClosed = is_closed !== undefined ? Boolean(is_closed) : true

    if (!isClosed && (!start_time || !end_time)) {
      await t.rollback()
      return res.status(400).json({ message: 'Heures debut et fin requises pour une plage partielle.' })
    }

    // Verification appartenance provider
    if (hasStaff) {
      const check = await sequelize.query(
        'SELECT staff_id FROM staff WHERE staff_id = :staffId AND provider_id = :providerId',
        { replacements: { staffId: staff_id, providerId }, type: QueryTypes.SELECT }
      )
      if (check.length === 0) {
        await t.rollback()
        return res.status(403).json({ message: 'Employe introuvable ou non autorise.' })
      }
    }

    if (hasResource) {
      const check = await sequelize.query(
        'SELECT resource_id FROM resource WHERE resource_id = :resourceId AND provider_id = :providerId',
        { replacements: { resourceId: resource_id, providerId }, type: QueryTypes.SELECT }
      )
      if (check.length === 0) {
        await t.rollback()
        return res.status(403).json({ message: 'Ressource introuvable ou non autorisee.' })
      }
    }

    const exceptionId = uuidv4()

    await sequelize.query(
      `INSERT INTO availability_exception
        (exception_id, provider_id, staff_id, resource_id, date, start_time, end_time, reason, is_closed)
       VALUES
        (:exceptionId, :providerId, :staffId, :resourceId, :date, :startTime, :endTime, :reason, :isClosed)`,
      {
        replacements: {
          exceptionId,
          providerId,
          staffId:    hasStaff    ? staff_id    : null,
          resourceId: hasResource ? resource_id : null,
          date,
          startTime: isClosed ? null : start_time,
          endTime:   isClosed ? null : end_time,
          reason:    reason   || null,
          isClosed
        },
        type: QueryTypes.INSERT,
        transaction: t
      }
    )

    // Bloquer les creneaux staff
    if (hasStaff) {
      if (isClosed) {
        await sequelize.query(
          `UPDATE time_slot SET is_blocked = true
           WHERE staff_id = :staffId
             AND DATE(start_time AT TIME ZONE 'Africa/Tunis') = :date
             AND is_booked = false`,
          { replacements: { staffId: staff_id, date }, type: QueryTypes.UPDATE, transaction: t }
        )
      } else {
        await sequelize.query(
          `UPDATE time_slot SET is_blocked = true
           WHERE staff_id = :staffId
             AND DATE(start_time AT TIME ZONE 'Africa/Tunis') = :date
             AND start_time::time >= :startTime
             AND end_time::time   <= :endTime
             AND is_booked = false`,
          { replacements: { staffId: staff_id, date, startTime: start_time, endTime: end_time }, type: QueryTypes.UPDATE, transaction: t }
        )
      }
    }

    // Bloquer les creneaux resource
    if (hasResource) {
      if (isClosed) {
        await sequelize.query(
          `UPDATE time_slot SET is_blocked = true
           WHERE resource_id = :resourceId
             AND DATE(start_time AT TIME ZONE 'Africa/Tunis') = :date
             AND is_booked = false`,
          { replacements: { resourceId: resource_id, date }, type: QueryTypes.UPDATE, transaction: t }
        )
      } else {
        await sequelize.query(
          `UPDATE time_slot SET is_blocked = true
           WHERE resource_id = :resourceId
             AND DATE(start_time AT TIME ZONE 'Africa/Tunis') = :date
             AND start_time::time >= :startTime
             AND end_time::time   <= :endTime
             AND is_booked = false`,
          { replacements: { resourceId: resource_id, date, startTime: start_time, endTime: end_time }, type: QueryTypes.UPDATE, transaction: t }
        )
      }
    }

    await t.commit()
    return res.status(201).json({
      message: 'Exception creee + creneaux bloques',
      exception_id: exceptionId
    })

  } catch (err) {
    await t.rollback()
    console.error('CREATE EXCEPTION ERROR:', err.message)
    return res.status(500).json({ message: 'Erreur serveur', error: err.message })
  }
}

// DELETE supprimer une exception + debloquer creneaux
exports.deleteException = async (req, res) => {
  const t = await sequelize.transaction()
  try {
    const providerId = req.user.id
    const { id } = req.params

    const result = await sequelize.query(
      'SELECT * FROM availability_exception WHERE exception_id = :id AND provider_id = :providerId',
      { replacements: { id, providerId }, type: QueryTypes.SELECT }
    )

    if (result.length === 0) {
      await t.rollback()
      return res.status(404).json({ message: 'Exception introuvable.' })
    }

    const ex = result[0]

    if (ex.staff_id) {
      await sequelize.query(
        `UPDATE time_slot SET is_blocked = false
         WHERE staff_id = :staffId
           AND DATE(start_time AT TIME ZONE 'Africa/Tunis') = :date
           AND is_booked = false`,
        { replacements: { staffId: ex.staff_id, date: ex.date }, type: QueryTypes.UPDATE, transaction: t }
      )
    }

    if (ex.resource_id) {
      await sequelize.query(
        `UPDATE time_slot SET is_blocked = false
         WHERE resource_id = :resourceId
           AND DATE(start_time AT TIME ZONE 'Africa/Tunis') = :date
           AND is_booked = false`,
        { replacements: { resourceId: ex.resource_id, date: ex.date }, type: QueryTypes.UPDATE, transaction: t }
      )
    }

    await sequelize.query(
      'DELETE FROM availability_exception WHERE exception_id = :id',
      { replacements: { id }, type: QueryTypes.DELETE, transaction: t }
    )

    await t.commit()
    return res.json({ message: 'Exception supprimee + creneaux debloques' })

  } catch (err) {
    await t.rollback()
    console.error('DELETE EXCEPTION ERROR:', err.message)
    return res.status(500).json({ message: 'Erreur serveur', error: err.message })
  }
}