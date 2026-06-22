const cron = require('node-cron')
const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const { v4: uuidv4 } = require('uuid')

// ─── 1. GÉNÉRATION DES TIMESLOTS ─────────────────────────────────────────────
async function generateTimeSlots() {
  console.log('[CRON] Generation des TimeSlots...')
  try {
    const today   = new Date()
    const endDate = new Date()
    endDate.setDate(today.getDate() + 28)

    const availabilities = await sequelize.query(`
      SELECT a.*, srv.duration as service_duration
      FROM availability a
      LEFT JOIN service srv ON srv.provider_id = a.provider_id AND srv.status = 'active'
      WHERE a.status = 'active'
        AND (a.valid_until IS NULL OR a.valid_until >= :today)
        AND (a.valid_from  IS NULL OR a.valid_from  <= :endDate)
    `, { replacements: { today, endDate }, type: QueryTypes.SELECT })

    if (availabilities.length === 0) {
      console.log('[CRON] Aucune availability active.')
      return
    }

    let slotsCreated = 0
    let slotsSkipped = 0

    for (const avail of availabilities) {
      const slotDuration = avail.service_duration || 30
      const entityField  = avail.staff_id ? 'staff_id' : 'resource_id'
      const entityId     = avail.staff_id || avail.resource_id
      if (!entityId) continue

      const cursor = new Date(today)
      while (cursor <= endDate) {
        if (cursor.getDay() === avail.day_of_week) {
          const dateStr = cursor.toISOString().split('T')[0]

          const exceptions = await sequelize.query(
            `SELECT * FROM availability_exception WHERE ${entityField} = :entityId AND date = :date`,
            { replacements: { entityId, date: dateStr }, type: QueryTypes.SELECT }
          )
          const fullDayClosed = exceptions.some(e => e.is_closed === true)
          if (fullDayClosed) { cursor.setDate(cursor.getDate() + 1); continue }

          const [startH, startM] = avail.start_time.split(':').map(Number)
          const [endH,   endM  ] = avail.end_time.split(':').map(Number)

          const slotEnd = new Date(cursor)
          slotEnd.setHours(endH, endM, 0, 0)

          const current = new Date(cursor)
          current.setHours(startH, startM, 0, 0)

          while (current < slotEnd) {
            const next = new Date(current)
            next.setMinutes(next.getMinutes() + slotDuration)
            if (next > slotEnd) break

            const existing = await sequelize.query(
              `SELECT slot_id FROM time_slot WHERE ${entityField} = :entityId AND start_time = :startTime`,
              { replacements: { entityId, startTime: current }, type: QueryTypes.SELECT }
            )

            if (existing.length > 0) {
              slotsSkipped++
            } else {
              await sequelize.query(
                `INSERT INTO time_slot (slot_id, ${entityField}, availability_id, start_time, end_time, is_booked, is_blocked)
                 VALUES (:slotId, :entityId, :availabilityId, :startTime, :endTime, false, false)`,
                {
                  replacements: {
                    slotId: uuidv4(), entityId,
                    availabilityId: avail.availability_id,
                    startTime: current, endTime: next
                  },
                  type: QueryTypes.INSERT
                }
              )
              slotsCreated++
            }
            current.setMinutes(current.getMinutes() + slotDuration)
          }
        }
        cursor.setDate(cursor.getDate() + 1)
      }
    }

    // Nettoyer les vieux slots non reserves
    await sequelize.query(
      `DELETE FROM time_slot
       WHERE start_time < :cleanBefore
         AND is_booked = false
         AND slot_id NOT IN (SELECT slot_id FROM appointment WHERE slot_id IS NOT NULL)`,
      { replacements: { cleanBefore: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }, type: QueryTypes.DELETE }
    )

    console.log(`[CRON] Slots termines — ${slotsCreated} crees, ${slotsSkipped} existants`)
  } catch (error) {
    console.error('[CRON] Erreur generateTimeSlots:', error.message)
  }
}

// ─── 2. PUBLICATION AUTOMATIQUE DES AVIS APRÈS 48H ──────────────────────────
async function publishPendingRatings() {
  console.log('[CRON] Publication automatique des avis 48h...')
  try {
    const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000)

    const pending = await sequelize.query(
      `SELECT r.rating_id, r.provider_id, r.staff_id,
              r.score_global, r.score_global as new_score,
              pr.avg_global as old_avg, pr.total_ratings as old_count,
              sr.avg_global as staff_old_avg, sr.total_ratings as staff_old_count
       FROM rating r
       LEFT JOIN provider_reputation pr ON pr.provider_id = r.provider_id
       LEFT JOIN staff_reputation    sr ON sr.staff_id    = r.staff_id
       WHERE r.is_published = false
         AND r.submitted_at <= :cutoff`,
      { replacements: { cutoff }, type: QueryTypes.SELECT }
    )

    if (pending.length === 0) {
      console.log('[CRON] Aucun avis a publier.')
      return
    }

    let published = 0

    for (const rating of pending) {
      const t = await sequelize.transaction()
      try {
        await sequelize.query(
          'UPDATE rating SET is_published = true WHERE rating_id = :ratingId',
          { replacements: { ratingId: rating.rating_id }, type: QueryTypes.UPDATE, transaction: t }
        )

        const oldAvg   = parseFloat(rating.old_avg)   || 0
        const oldCount = parseInt(rating.old_count)   || 0
        const newScore = parseFloat(rating.new_score) || 0
        const newCount = oldCount + 1
        const newAvg   = oldCount === 0
          ? newScore
          : parseFloat(((oldAvg * oldCount + newScore) / newCount).toFixed(2))

        const dims = await sequelize.query(
          'SELECT dimension, score FROM rating_dimension WHERE rating_id = :ratingId',
          { replacements: { ratingId: rating.rating_id }, type: QueryTypes.SELECT }
        )

        const dimMap = {}
        dims.forEach(d => { dimMap[d.dimension] = d.score })

        const provRep = await sequelize.query(
          'SELECT * FROM provider_reputation WHERE provider_id = :pid',
          { replacements: { pid: rating.provider_id }, type: QueryTypes.SELECT }
        )

        if (provRep.length === 0) {
          await sequelize.query(
            `INSERT INTO provider_reputation
              (provider_id, avg_global, total_ratings,
               avg_quality, avg_punctuality, avg_communication,
               avg_professionalism, avg_value_for_money, last_updated)
             VALUES
              (:pid, :avg, :count, :q, :p, :c, :pro, :v, NOW())`,
            {
              replacements: {
                pid: rating.provider_id,
                avg: newAvg, count: newCount,
                q:   dimMap.quality          || 0,
                p:   dimMap.punctuality       || 0,
                c:   dimMap.communication     || 0,
                pro: dimMap.professionalism   || 0,
                v:   dimMap.value_for_money   || 0,
              },
              type: QueryTypes.INSERT, transaction: t
            }
          )
        } else {
          const pr = provRep[0]
          const calcDim = (key) => {
            const old = parseFloat(pr['avg_' + key]) || 0
            const sc  = dimMap[key] || 0
            return sc > 0 ? parseFloat(((old * oldCount + sc) / newCount).toFixed(2)) : old
          }
          await sequelize.query(
            `UPDATE provider_reputation SET
               avg_global         = :avg,
               total_ratings      = :count,
               avg_quality        = :q,
               avg_punctuality    = :p,
               avg_communication  = :c,
               avg_professionalism= :pro,
               avg_value_for_money= :v,
               last_updated       = NOW()
             WHERE provider_id = :pid`,
            {
              replacements: {
                pid: rating.provider_id,
                avg: newAvg, count: newCount,
                q:   calcDim('quality'),
                p:   calcDim('punctuality'),
                c:   calcDim('communication'),
                pro: calcDim('professionalism'),
                v:   calcDim('value_for_money'),
              },
              type: QueryTypes.UPDATE, transaction: t
            }
          )
        }

        if (rating.staff_id) {
          const staffOldAvg   = parseFloat(rating.staff_old_avg)   || 0
          const staffOldCount = parseInt(rating.staff_old_count)   || 0
          const staffNewCount = staffOldCount + 1
          const staffNewAvg   = staffOldCount === 0
            ? newScore
            : parseFloat(((staffOldAvg * staffOldCount + newScore) / staffNewCount).toFixed(2))

          const staffRep = await sequelize.query(
            'SELECT * FROM staff_reputation WHERE staff_id = :sid',
            { replacements: { sid: rating.staff_id }, type: QueryTypes.SELECT }
          )

          if (staffRep.length === 0) {
            await sequelize.query(
              `INSERT INTO staff_reputation
                (staff_id, avg_global, total_ratings,
                 avg_quality, avg_punctuality, avg_communication,
                 avg_professionalism, avg_value_for_money, last_updated)
               VALUES
                (:sid, :avg, :count, :q, :p, :c, :pro, :v, NOW())`,
              {
                replacements: {
                  sid: rating.staff_id,
                  avg: staffNewAvg, count: staffNewCount,
                  q:   dimMap.quality        || 0,
                  p:   dimMap.punctuality     || 0,
                  c:   dimMap.communication   || 0,
                  pro: dimMap.professionalism || 0,
                  v:   dimMap.value_for_money || 0,
                },
                type: QueryTypes.INSERT, transaction: t
              }
            )
          } else {
            const sr = staffRep[0]
            const calcStaffDim = (key) => {
              const old = parseFloat(sr['avg_' + key]) || 0
              const sc  = dimMap[key] || 0
              return sc > 0 ? parseFloat(((old * staffOldCount + sc) / staffNewCount).toFixed(2)) : old
            }
            await sequelize.query(
              `UPDATE staff_reputation SET
                 avg_global          = :avg,
                 total_ratings       = :count,
                 avg_quality         = :q,
                 avg_punctuality     = :p,
                 avg_communication   = :c,
                 avg_professionalism = :pro,
                 avg_value_for_money = :v,
                 last_updated        = NOW()
               WHERE staff_id = :sid`,
              {
                replacements: {
                  sid: rating.staff_id,
                  avg: staffNewAvg, count: staffNewCount,
                  q:   calcStaffDim('quality'),
                  p:   calcStaffDim('punctuality'),
                  c:   calcStaffDim('communication'),
                  pro: calcStaffDim('professionalism'),
                  v:   calcStaffDim('value_for_money'),
                },
                type: QueryTypes.UPDATE, transaction: t
              }
            )
          }
        }

        await t.commit()
        published++
      } catch (err) {
        await t.rollback()
        console.error('[CRON] Erreur publication avis', rating.rating_id, err.message)
      }
    }

    console.log(`[CRON] Publication avis — ${published}/${pending.length} publies`)
  } catch (error) {
    console.error('[CRON] Erreur publishPendingRatings:', error.message)
  }
}

// ─── 3. CRÉATION DES RAPPELS 24H ET 1H AVANT RDV ────────────────────────────
// Cree les notifications de rappel (status 'pending') avec un scheduled_at
// dans le futur. Elles restent CACHEES jusqu'a ce que sendDueReminders les active.
async function scheduleReminders() {
  try {
    const now = new Date()

    const win24start = new Date(now.getTime() + 23 * 60 * 60 * 1000 + 55 * 60 * 1000)
    const win24end   = new Date(now.getTime() + 24 * 60 * 60 * 1000 + 5  * 60 * 1000)

    const win1start  = new Date(now.getTime() + 55 * 60 * 1000)
    const win1end    = new Date(now.getTime() + 65 * 60 * 1000)

    const appts24 = await sequelize.query(
      `SELECT a.appointment_id, a.customer_id, a.provider_id, a.start_time,
              s.name as service_name, p.name as provider_name, c.name as customer_name
       FROM appointment a
       JOIN service  s ON a.service_id  = s.service_id
       JOIN provider p ON a.provider_id = p.provider_id
       JOIN customer c ON a.customer_id = c.customer_id
       WHERE a.status = 'confirmed'
         AND a.start_time BETWEEN :win24start AND :win24end
         AND NOT EXISTS (
           SELECT 1 FROM notification n
           WHERE n.appointment_id = a.appointment_id
             AND n.recipient_type = 'customer'
             AND n.status IN ('pending','sent','delivered')
             AND n.scheduled_at BETWEEN :win24start AND :win24end
         )`,
      { replacements: { win24start, win24end }, type: QueryTypes.SELECT }
    )

    const appts1h = await sequelize.query(
      `SELECT a.appointment_id, a.customer_id, a.provider_id, a.start_time,
              s.name as service_name, p.name as provider_name, c.name as customer_name
       FROM appointment a
       JOIN service  s ON a.service_id  = s.service_id
       JOIN provider p ON a.provider_id = p.provider_id
       JOIN customer c ON a.customer_id = c.customer_id
       WHERE a.status = 'confirmed'
         AND a.start_time BETWEEN :win1start AND :win1end
         AND NOT EXISTS (
           SELECT 1 FROM notification n
           WHERE n.appointment_id = a.appointment_id
             AND n.recipient_type = 'customer'
             AND n.status IN ('pending','sent','delivered')
             AND n.scheduled_at BETWEEN :win1start AND :win1end
         )`,
      { replacements: { win1start, win1end }, type: QueryTypes.SELECT }
    )

    let created = 0

    for (const appt of appts24) {
      const scheduledAt = new Date(new Date(appt.start_time).getTime() - 24 * 60 * 60 * 1000)
      const apptDate    = new Date(appt.start_time).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
      const apptTime    = new Date(appt.start_time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

      await sequelize.query(
        `INSERT INTO notification
          (notification_id, appointment_id, provider_id,
           recipient_type, recipient_id, channel, status,
           title, message, scheduled_at)
         VALUES
          (:id, :apptId, :providerId,
           'customer', :customerId, 'in_app', 'pending',
           :title, :message, :scheduledAt)`,
        {
          replacements: {
            id: uuidv4(), apptId: appt.appointment_id, providerId: appt.provider_id,
            customerId: appt.customer_id,
            title:   'Rappel RDV demain',
            message: `Rappel : votre RDV pour ${appt.service_name} chez ${appt.provider_name} est ${apptDate} a ${apptTime}.`,
            scheduledAt
          },
          type: QueryTypes.INSERT
        }
      )
      created++
    }

    for (const appt of appts1h) {
      const scheduledAt = new Date(new Date(appt.start_time).getTime() - 60 * 60 * 1000)
      const apptTime    = new Date(appt.start_time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

      await sequelize.query(
        `INSERT INTO notification
          (notification_id, appointment_id, provider_id,
           recipient_type, recipient_id, channel, status,
           title, message, scheduled_at)
         VALUES
          (:id, :apptId, :providerId,
           'customer', :customerId, 'in_app', 'pending',
           :title, :message, :scheduledAt)`,
        {
          replacements: {
            id: uuidv4(), apptId: appt.appointment_id, providerId: appt.provider_id,
            customerId: appt.customer_id,
            title:   'RDV dans 1 heure',
            message: `Votre RDV pour ${appt.service_name} chez ${appt.provider_name} commence a ${apptTime}. Bonne chance !`,
            scheduledAt
          },
          type: QueryTypes.INSERT
        }
      )
      created++
    }

    if (created > 0) {
      console.log(`[CRON] Rappels — ${appts24.length} rappels 24h + ${appts1h.length} rappels 1h crees`)
    }
  } catch (error) {
    console.error('[CRON] Erreur scheduleReminders:', error.message)
  }
}

// ─── 4. ENVOI DES RAPPELS DONT L'HEURE EST ARRIVÉE ──────────────────────────
// Passe les rappels 'pending' a 'sent' quand leur scheduled_at <= maintenant.
// C'est SEULEMENT a ce moment que le client les voit dans sa cloche.
async function sendDueReminders() {
  try {
    await sequelize.query(
      `UPDATE notification
       SET status = 'sent', sent_at = NOW()
       WHERE status = 'pending'
         AND channel = 'in_app'
         AND scheduled_at <= NOW()`,
      { type: QueryTypes.UPDATE }
    )
  } catch (error) {
    console.error('[CRON] Erreur sendDueReminders:', error.message)
  }
}

// ─── 5. EXPIRATION AUTOMATIQUE DES RDV PASSÉS ────────────────────────────────
async function expireOldAppointments() {
  try {
    await sequelize.query(
      `UPDATE time_slot SET is_booked = false, booked_at = NULL
       WHERE slot_id IN (
         SELECT slot_id FROM appointment
         WHERE status = 'pending'
           AND start_time < NOW()
           AND slot_id IS NOT NULL
       )`,
      { type: QueryTypes.UPDATE }
    )

    await sequelize.query(
      `DELETE FROM appointment
       WHERE status = 'pending' AND start_time < NOW()`,
      { type: QueryTypes.DELETE }
    )

    await sequelize.query(
      `UPDATE appointment SET status = 'completed'
       WHERE status = 'confirmed' AND start_time < NOW()`,
      { type: QueryTypes.UPDATE }
    )

    console.log('[CRON] Expiration RDV — pending supprimes, confirmed completes')
  } catch (error) {
    console.error('[CRON] Erreur expireOldAppointments:', error.message)
  }
}

// ─── DÉMARRAGE DES CRONS ──────────────────────────────────────────────────────
function startCronJobs() {

  // Génération des slots — chaque nuit à 01h00
  cron.schedule('0 1 * * *', () => {
    generateTimeSlots()
  }, { timezone: 'Africa/Tunis' })

  // Publication auto des avis après 48h — toutes les heures
  cron.schedule('0 * * * *', () => {
    publishPendingRatings()
  }, { timezone: 'Africa/Tunis' })

  // Creation des rappels 24h et 1h — toutes les minutes
  cron.schedule('* * * * *', () => {
    scheduleReminders()
  }, { timezone: 'Africa/Tunis' })

  // Envoi des rappels dus (pending -> sent) — toutes les minutes
  cron.schedule('* * * * *', () => {
    sendDueReminders()
  }, { timezone: 'Africa/Tunis' })

  // Expiration RDV passés — toutes les heures
  cron.schedule('0 * * * *', () => {
    expireOldAppointments()
  }, { timezone: 'Africa/Tunis' })

  console.log('[CRON] 5 jobs planifies :')
  console.log('  - Slots          : chaque nuit a 01h00')
  console.log('  - Avis 48h       : toutes les heures')
  console.log('  - Creation rappels : toutes les minutes')
  console.log('  - Envoi rappels  : toutes les minutes')
  console.log('  - Expir. RDV     : toutes les heures')
}

module.exports = { startCronJobs, generateTimeSlots, publishPendingRatings, scheduleReminders, sendDueReminders, expireOldAppointments }