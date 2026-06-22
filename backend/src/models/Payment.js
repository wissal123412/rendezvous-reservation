const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const Payment = sequelize.define('Payment', {
  payment_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  invoice_id: { type: DataTypes.UUID, allowNull: false },
  appointment_id: { type: DataTypes.UUID, allowNull: false },
  sequence: { type: DataTypes.INTEGER, defaultValue: 1 },
  type: { type: DataTypes.STRING, allowNull: false },
  amount: { type: DataTypes.DECIMAL(10,2), allowNull: false },
  tax_amount: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  refund_amount: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  currency: { type: DataTypes.STRING, defaultValue: 'TND' },
  method: { type: DataTypes.STRING, defaultValue: 'cash' },
  status: { type: DataTypes.STRING, defaultValue: 'pending' },
  gateway_ref: { type: DataTypes.STRING, allowNull: true },
  due_date: { type: DataTypes.DATE, allowNull: true },
  paid_at: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'payment',
  timestamps: false
})

module.exports = Payment