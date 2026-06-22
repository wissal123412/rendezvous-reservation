const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const TimeSlot = sequelize.define('TimeSlot', {
  slot_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  resource_id: { type: DataTypes.UUID, allowNull: true },
  staff_id: { type: DataTypes.UUID, allowNull: true },
  availability_id: { type: DataTypes.UUID, allowNull: true },
  start_time: { type: DataTypes.DATE, allowNull: false },
  end_time: { type: DataTypes.DATE, allowNull: false },
  is_booked: { type: DataTypes.BOOLEAN, defaultValue: false },
  is_blocked: { type: DataTypes.BOOLEAN, defaultValue: false },
  booked_at: { type: DataTypes.DATE, allowNull: true }
}, { tableName: 'time_slot', timestamps: false })

module.exports = TimeSlot