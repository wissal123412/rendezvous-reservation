const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const Appointment = sequelize.define('Appointment', {
  appointment_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  provider_id: { type: DataTypes.UUID, allowNull: false },
  customer_id: { type: DataTypes.UUID, allowNull: false },
  service_id: { type: DataTypes.UUID, allowNull: false },
  resource_id: { type: DataTypes.UUID, allowNull: true },
  staff_id: { type: DataTypes.UUID, allowNull: true },
  slot_id: { type: DataTypes.UUID, allowNull: true },
  location_id: { type: DataTypes.UUID, allowNull: true },
  start_time: { type: DataTypes.DATE, allowNull: false },
  end_time: { type: DataTypes.DATE, allowNull: false },
  status: { type: DataTypes.STRING, defaultValue: 'pending' },
  notes: { type: DataTypes.TEXT, allowNull: true },
  total_price: { type: DataTypes.DECIMAL(10,2), allowNull: true },
  amount_paid: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  amount_due: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  payment_status: { type: DataTypes.STRING, defaultValue: 'unpaid' }
}, {
  tableName: 'appointment',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
})

module.exports = Appointment