const Staff = require('../models/Staff')
const Location = require('../models/Location')
const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')

exports.getStaff = async (req, res) => {
  try {
    const { location_id } = req.query
    let whereClause = "s.provider_id = :providerId AND s.status = 'active'"
    const replacements = { providerId: req.user.id }
    if (location_id) {
      whereClause += ' AND s.location_id = :locationId'
      replacements.locationId = location_id
    }
    const staff = await sequelize.query(`
      SELECT s.staff_id, s.name, s.role, s.specialty,
             s.phone, s.email, s.status, s.location_id, s.created_at,
             l.name as location_name, l.city as location_city,
             (
               SELECT STRING_AGG(r.name, ', ' ORDER BY r.name)
               FROM staff_resource sr
               JOIN resource r ON sr.resource_id = r.resource_id
               WHERE sr.staff_id = s.staff_id AND r.status = 'active'
             ) as resource_names,
             (
               SELECT JSON_AGG(JSON_BUILD_OBJECT(
                 'resource_id', r.resource_id,
                 'name', r.name,
                 'type', r.type
               ) ORDER BY r.name)
               FROM staff_resource sr
               JOIN resource r ON sr.resource_id = r.resource_id
               WHERE sr.staff_id = s.staff_id AND r.status = 'active'
             ) as resources
      FROM staff s
      LEFT JOIN location l ON s.location_id = l.location_id
      WHERE ${whereClause}
      ORDER BY s.created_at DESC
    `, { replacements, type: QueryTypes.SELECT })
    res.json(staff)
  } catch (error) {
    console.error('GET STAFF ERROR:', error.message)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.createStaff = async (req, res) => {
  try {
    const { name, role, phone, email, location_id } = req.body
    if (!name)        return res.status(400).json({ message: 'Le nom est obligatoire' })
    if (!location_id) return res.status(400).json({ message: 'Le site est obligatoire' })
    const location = await Location.findOne({ where: { location_id, provider_id: req.user.id } })
    if (!location) return res.status(400).json({ message: 'Site invalide' })
    if (email && email.trim() !== '') {
      const existing = await Staff.findOne({ where: { email: email.trim() } })
      if (existing) return res.status(400).json({ message: 'Email déjà utilisé' })
    }
    const staff = await Staff.create({
      provider_id: req.user.id,
      location_id,
      name:   name.trim(),
      role:   role  || null,
      phone:  phone || null,
      email:  email && email.trim() !== '' ? email.trim() : null,
      status: 'active'
    })
    res.status(201).json({ message: 'Employé créé avec succès', staff })
  } catch (error) {
    console.error('STAFF CREATE ERROR:', error)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.updateStaff = async (req, res) => {
  try {
    const staff = await Staff.findOne({
      where: { staff_id: req.params.id, provider_id: req.user.id }
    })
    if (!staff) return res.status(404).json({ message: 'Employé non trouvé' })
    const { name, role, phone, email, location_id, status } = req.body
    await staff.update({
      name:        name        || staff.name,
      role:        role        !== undefined ? role        : staff.role,
      phone:       phone       !== undefined ? phone       : staff.phone,
      email:       email && email.trim() !== '' ? email.trim() : staff.email,
      location_id: location_id || staff.location_id,
      status:      status      || staff.status
    })
    res.json({ message: 'Employé modifié avec succès', staff })
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.deleteStaff = async (req, res) => {
  try {
    const staff = await Staff.findOne({
      where: { staff_id: req.params.id, provider_id: req.user.id }
    })
    if (!staff) return res.status(404).json({ message: 'Employé non trouvé' })
    await staff.update({ status: 'inactive' })
    res.json({ message: 'Employé désactivé avec succès' })
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── SERVICES DU STAFF ────────────────────────────────────────────────────────

exports.getStaffServices = async (req, res) => {
  try {
    const services = await sequelize.query(`
      SELECT s.service_id, s.name, s.duration, s.price
      FROM staff_service ss
      JOIN service s ON ss.service_id = s.service_id
      WHERE ss.staff_id = :staffId AND s.status = 'active'
      ORDER BY s.name
    `, { replacements: { staffId: req.params.id }, type: QueryTypes.SELECT })
    return res.json(services)
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.addStaffService = async (req, res) => {
  try {
    const { service_id } = req.body
    if (!service_id) return res.status(400).json({ message: 'service_id obligatoire' })
    await sequelize.query(
      'INSERT INTO staff_service (staff_id, service_id) VALUES (:staffId, :serviceId) ON CONFLICT DO NOTHING',
      { replacements: { staffId: req.params.id, serviceId: service_id }, type: QueryTypes.INSERT }
    )
    return res.status(201).json({ message: 'Service ajouté ✓' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.removeStaffService = async (req, res) => {
  try {
    await sequelize.query(
      'DELETE FROM staff_service WHERE staff_id = :staffId AND service_id = :serviceId',
      { replacements: { staffId: req.params.id, serviceId: req.params.serviceId }, type: QueryTypes.DELETE }
    )
    return res.json({ message: 'Service retiré ✓' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// ─── RESOURCES DU STAFF (many-to-many) ───────────────────────────────────────

exports.getStaffResources = async (req, res) => {
  try {
    const resources = await sequelize.query(`
      SELECT r.resource_id, r.name, r.type, r.capacity
      FROM staff_resource sr
      JOIN resource r ON sr.resource_id = r.resource_id
      WHERE sr.staff_id = :staffId AND r.status = 'active'
      ORDER BY r.name
    `, { replacements: { staffId: req.params.id }, type: QueryTypes.SELECT })
    return res.json(resources)
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.addStaffResource = async (req, res) => {
  try {
    const { resource_id } = req.body
    if (!resource_id) return res.status(400).json({ message: 'resource_id obligatoire' })
    await sequelize.query(
      'INSERT INTO staff_resource (staff_id, resource_id) VALUES (:staffId, :resourceId) ON CONFLICT DO NOTHING',
      { replacements: { staffId: req.params.id, resourceId: resource_id }, type: QueryTypes.INSERT }
    )
    return res.status(201).json({ message: 'Ressource ajoutée ✓' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.removeStaffResource = async (req, res) => {
  try {
    await sequelize.query(
      'DELETE FROM staff_resource WHERE staff_id = :staffId AND resource_id = :resourceId',
      { replacements: { staffId: req.params.id, resourceId: req.params.resourceId }, type: QueryTypes.DELETE }
    )
    return res.json({ message: 'Ressource retirée ✓' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.syncStaffResources = async (req, res) => {
  try {
    const { resource_ids } = req.body
    const staffId = req.params.id

    // Plusieurs staffs peuvent partager une même resource (partage temporel)
    // Ex : Ahmed utilise la CLIO Lun-Mer, Nour l'utilise Jeu-Sam
    // Les conflits sont gérés au niveau des créneaux lors de la réservation
    await sequelize.query(
      'DELETE FROM staff_resource WHERE staff_id = :staffId',
      { replacements: { staffId }, type: QueryTypes.DELETE }
    )

    if (resource_ids && resource_ids.length > 0) {
      for (const resourceId of resource_ids) {
        await sequelize.query(
          'INSERT INTO staff_resource (staff_id, resource_id) VALUES (:staffId, :resourceId) ON CONFLICT DO NOTHING',
          { replacements: { staffId, resourceId }, type: QueryTypes.INSERT }
        )
      }
    }

    return res.json({ message: 'Ressources synchronisees' })
  } catch (error) {
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}