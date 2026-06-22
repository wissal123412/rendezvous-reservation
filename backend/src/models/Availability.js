const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const Availability = sequelize.define('Availability', {
  availability_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  resource_id: { type: DataTypes.UUID, allowNull: true },
  staff_id: { type: DataTypes.UUID, allowNull: true },
  provider_id: { type: DataTypes.UUID, allowNull: false },
  location_id: { type: DataTypes.UUID, allowNull: true },
  day_of_week: { type: DataTypes.SMALLINT, allowNull: false },
  start_time: { type: DataTypes.TIME, allowNull: false },
  end_time: { type: DataTypes.TIME, allowNull: false },
  is_recurring: { type: DataTypes.BOOLEAN, defaultValue: true },
  valid_from: { type: DataTypes.DATEONLY, allowNull: true },
  valid_until: { type: DataTypes.DATEONLY, allowNull: true },
  timezone: { type: DataTypes.STRING, defaultValue: 'Africa/Tunis' },
  status: { type: DataTypes.STRING, defaultValue: 'active' }
}, { tableName: 'availability', timestamps: false })

module.exports = Availability