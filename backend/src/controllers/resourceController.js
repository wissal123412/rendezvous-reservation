const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')
const { v4: uuidv4 } = require('uuid')

// GET toutes les ressources du provider
exports.getResources = async (req, res) => {
  try {
    const resources = await sequelize.query(`
      SELECT r.resource_id, r.name, r.type, r.capacity, r.status,
             r.location_id, l.name as location_name, l.city as location_city
      FROM resource r
      LEFT JOIN location l ON r.location_id = l.location_id
      WHERE r.provider_id = :providerId
      ORDER BY l.name, r.name
    `, { replacements: { providerId: req.user.id }, type: QueryTypes.SELECT })
    return res.json(resources)
  } catch (error) {
    console.error('GET RESOURCES ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// POST créer une ressource
exports.createResource = async (req, res) => {
  try {
    const { name, type, capacity, location_id, status } = req.body
    if (!name || !location_id) return res.status(400).json({ message: 'Nom et localisation obligatoires' })

    const resourceId = uuidv4()
    await sequelize.query(`
      INSERT INTO resource (resource_id, provider_id, location_id, name, type, capacity, status)
      VALUES (:resourceId, :providerId, :locationId, :name, :type, :capacity, :status)
    `, {
      replacements: {
        resourceId, providerId: req.user.id,
        locationId: location_id, name,
        type: type || 'other',
        capacity: capacity || 1,
        status: status || 'active'
      },
      type: QueryTypes.INSERT
    })
    return res.status(201).json({ message: 'Ressource créée ✓', resource_id: resourceId })
  } catch (error) {
    console.error('CREATE RESOURCE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// PUT modifier une ressource
exports.updateResource = async (req, res) => {
  try {
    const { name, type, capacity, location_id, status } = req.body
    const { id } = req.params

    const existing = await sequelize.query(
      'SELECT resource_id FROM resource WHERE resource_id = :id AND provider_id = :providerId',
      { replacements: { id, providerId: req.user.id }, type: QueryTypes.SELECT }
    )
    if (existing.length === 0) return res.status(404).json({ message: 'Ressource non trouvée' })

    await sequelize.query(`
      UPDATE resource SET name = :name, type = :type, capacity = :capacity,
        location_id = :locationId, status = :status
      WHERE resource_id = :id AND provider_id = :providerId
    `, {
      replacements: { id, providerId: req.user.id, name, type: type || 'other', capacity: capacity || 1, locationId: location_id, status: status || 'active' },
      type: QueryTypes.UPDATE
    })
    return res.json({ message: 'Ressource modifiée ✓' })
  } catch (error) {
    console.error('UPDATE RESOURCE ERROR:', error.message)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// DELETE supprimer une ressource
exports.deleteResource = async (req, res) => {
  try {
    const { id } = req.params

    const existing = await sequelize.query(
      `SELECT resource_id
       FROM resource
       WHERE resource_id = :id
       AND provider_id = :providerId`,
      {
        replacements: { id, providerId: req.user.id },
        type: QueryTypes.SELECT
      }
    )

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Ressource non trouvée' })
    }

    await sequelize.query(
      `DELETE FROM resource
       WHERE resource_id = :id
       AND provider_id = :providerId`,
      {
        replacements: { id, providerId: req.user.id },
        type: QueryTypes.DELETE
      }
    )

    return res.json({ message: 'Ressource supprimée définitivement ✓' })

  } catch (error) {
    console.error(error)
    return res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}