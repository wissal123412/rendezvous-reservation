const Service = require('../models/Service')
const { Op } = require('sequelize')

// GET tous les services du provider
exports.getServices = async (req, res) => {
  try {
    const providerId = req.user.id
    const services = await Service.findAll({
      where: { provider_id: providerId },
      order: [['created_at', 'DESC']]
    })
    res.json(services)
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// POST créer un service
exports.createService = async (req, res) => {
  try {
    const providerId = req.user.id
    const { name, duration, price, price_type, status } = req.body

    // Validation nom + durée obligatoires
    if (!name || !duration) {
      return res.status(400).json({ message: 'Nom et duree sont obligatoires' })
    }

    if (duration <= 0) {
      return res.status(400).json({ message: 'La duree doit etre superieure a 0' })
    }

    // Prix : obligatoire seulement si prix fixe
    const finalPriceType = price_type || 'fixed'
    if (finalPriceType === 'fixed' && (price === undefined || price === null || price === '')) {
      return res.status(400).json({ message: 'Le prix est obligatoire pour un service a prix fixe' })
    }

    // Prix selon consommation → stocker 0 en base
    const finalPrice = finalPriceType === 'consumption' ? 0 : parseFloat(price)

    if (finalPriceType === 'fixed' && finalPrice < 0) {
      return res.status(400).json({ message: 'Le prix ne peut pas etre negatif' })
    }

    const service = await Service.create({
      provider_id: providerId,
      name,
      duration:   parseInt(duration),
      price:      finalPrice,
      price_type: finalPriceType,
      status:     status || 'active'
    })

    res.status(201).json({ message: 'Service cree avec succes', service })

  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// PUT modifier un service
exports.updateService = async (req, res) => {
  try {
    const providerId = req.user.id
    const { id } = req.params

    const service = await Service.findOne({
      where: { service_id: id, provider_id: providerId }
    })

    if (!service) {
      return res.status(404).json({ message: 'Service non trouve' })
    }

    const { name, duration, price, price_type, status } = req.body

    const finalPriceType = price_type || service.price_type || 'fixed'
    const finalPrice = finalPriceType === 'consumption'
      ? 0
      : (price !== undefined && price !== null && price !== '' ? parseFloat(price) : service.price)

    await service.update({
      name:       name       || service.name,
      duration:   duration   ? parseInt(duration) : service.duration,
      price:      finalPrice,
      price_type: finalPriceType,
      status:     status     || service.status
    })

    res.json({ message: 'Service modifie avec succes', service })

  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}

// DELETE supprimer un service (soft delete → inactive)
exports.deleteService = async (req, res) => {
  try {
    const providerId = req.user.id
    const { id } = req.params

    const service = await Service.findOne({
      where: { service_id: id, provider_id: providerId }
    })

    if (!service) {
      return res.status(404).json({ message: 'Service non trouve' })
    }

    await service.update({ status: 'inactive' })

    res.json({ message: 'Service desactive avec succes' })

  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Erreur serveur', error: error.message })
  }
}