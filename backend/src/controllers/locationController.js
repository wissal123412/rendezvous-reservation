const Location = require('../models/Location')
const { sequelize } = require('../config/database')
const { QueryTypes } = require('sequelize')

exports.getLocations = async (req, res) => {
  try {
    const locations = await Location.findAll({
      where: { provider_id: req.user.id, status: 'active' },
      order: [['created_at', 'DESC']]
    })
    res.json(locations)
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.createLocation = async (req, res) => {
  try {
    const { name, address, city, phone, timezone, latitude, longitude } = req.body
    if (!name) return res.status(400).json({ message: 'Le nom est obligatoire' })

    const location = await Location.create({
      provider_id: req.user.id,
      name,
      address:   address   || null,
      city:      city      || null,
      phone:     phone     || null,
      timezone:  timezone  || 'Africa/Tunis',
      latitude:  latitude  ? parseFloat(latitude)  : null,
      longitude: longitude ? parseFloat(longitude) : null,
      status: 'active'
    })

    // Mettre à jour les coords PostGIS si lat/lng fournis
    if (latitude && longitude) {
      await sequelize.query(`
        UPDATE location
        SET coords = ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)
        WHERE location_id = :id
      `, {
        replacements: {
          lng: parseFloat(longitude),
          lat: parseFloat(latitude),
          id:  location.location_id
        },
        type: QueryTypes.UPDATE
      })
    }

    res.status(201).json({ message: 'Site créé', location })
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.updateLocation = async (req, res) => {
  try {
    const location = await Location.findOne({
      where: { location_id: req.params.id, provider_id: req.user.id }
    })
    if (!location) return res.status(404).json({ message: 'Site non trouvé' })

    const { name, address, city, phone, timezone, status, latitude, longitude } = req.body

    await location.update({
      name:      name      || location.name,
      address:   address   !== undefined ? address   : location.address,
      city:      city      !== undefined ? city      : location.city,
      phone:     phone     !== undefined ? phone     : location.phone,
      timezone:  timezone  || location.timezone,
      status:    status    || location.status,
      latitude:  latitude  !== undefined ? (latitude  ? parseFloat(latitude)  : null) : location.latitude,
      longitude: longitude !== undefined ? (longitude ? parseFloat(longitude) : null) : location.longitude,
    })

    // Mettre à jour coords PostGIS
    const lat = latitude  !== undefined ? latitude  : location.latitude
    const lng = longitude !== undefined ? longitude : location.longitude
    if (lat && lng) {
      await sequelize.query(`
        UPDATE location
        SET coords = ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)
        WHERE location_id = :id
      `, {
        replacements: { lng: parseFloat(lng), lat: parseFloat(lat), id: req.params.id },
        type: QueryTypes.UPDATE
      })
    }

    res.json({ message: 'Site modifié', location })
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

exports.deleteLocation = async (req, res) => {
  try {
    const location = await Location.findOne({
      where: { location_id: req.params.id, provider_id: req.user.id }
    })
    if (!location) return res.status(404).json({ message: 'Site non trouvé' })
    await location.update({ status: 'inactive' })
    res.json({ message: 'Site désactivé' })
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}