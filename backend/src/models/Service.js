const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const Service = sequelize.define('Service', {

  service_id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },

  provider_id: {
    type: DataTypes.UUID,
    allowNull: false
  },

  name: {
    type: DataTypes.STRING,
    allowNull: false
  },

  duration: {
    type: DataTypes.INTEGER,
    allowNull: false
  },

  // Prix en DT — peut être 0 pour les services "selon consommation"
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0
  },

  // 'fixed'       = prix fixe défini (ex: 80 DT)
  // 'consumption' = selon consommation (prix stocké à 0, affiché différemment)
  price_type: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'fixed'
  },

  status: {
    type: DataTypes.STRING,
    defaultValue: 'active'
  }

}, {
  tableName:  'service',
  timestamps: true,
  createdAt:  'created_at',
  updatedAt:  false
})

module.exports = Service