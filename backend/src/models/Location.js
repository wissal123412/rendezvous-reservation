const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const Location = sequelize.define('Location', {
  location_id: {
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
  address: { type: DataTypes.STRING },
  city:     { type: DataTypes.STRING },
  timezone: { type: DataTypes.STRING, defaultValue: 'Africa/Tunis' },
  phone:    { type: DataTypes.STRING },
  latitude: { type: DataTypes.FLOAT, allowNull: true },
  longitude:{ type: DataTypes.FLOAT, allowNull: true },
  status:   { type: DataTypes.STRING, defaultValue: 'active' }
}, {
  tableName: 'location',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
})

module.exports = Location