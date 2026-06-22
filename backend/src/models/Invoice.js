const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const Invoice = sequelize.define('Invoice', {
  invoice_id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  appointment_id: { type: DataTypes.UUID, allowNull: false },
  provider_id: { type: DataTypes.UUID, allowNull: false },
  customer_id: { type: DataTypes.UUID, allowNull: false },
  invoice_number: { type: DataTypes.STRING, allowNull: true },
  subtotal: { type: DataTypes.DECIMAL(10,2), allowNull: true },
  tax_amount: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  total_amount: { type: DataTypes.DECIMAL(10,2), allowNull: true },
  amount_paid: { type: DataTypes.DECIMAL(10,2), defaultValue: 0 },
  amount_due: { type: DataTypes.DECIMAL(10,2), allowNull: true },
  currency: { type: DataTypes.STRING, defaultValue: 'TND' },
  status: { type: DataTypes.STRING, defaultValue: 'draft' },
  issued_at: { type: DataTypes.DATE, allowNull: true },
  due_at: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'invoice',
  timestamps: false
})

module.exports = Invoice