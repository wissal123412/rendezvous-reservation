const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const Rating = sequelize.define('Rating', {
  rating_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  appointment_id: { type: DataTypes.UUID, allowNull: false },
  customer_id: { type: DataTypes.UUID, allowNull: false },
  provider_id: { type: DataTypes.UUID, allowNull: false },
  staff_id: { type: DataTypes.UUID, allowNull: true },
  score_global: { type: DataTypes.SMALLINT, allowNull: false },
  comment: { type: DataTypes.TEXT, allowNull: true },
  is_published: { type: DataTypes.BOOLEAN, defaultValue: false },
  submitted_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  tableName: 'rating',
  timestamps: false
})

module.exports = Rating