const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Customer = sequelize.define('Customer', {
  customer_id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  phone: DataTypes.STRING,
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  password_hash: {
    type: DataTypes.STRING,
    allowNull: false
  },
  address: DataTypes.STRING,
  city: DataTypes.STRING,
  notes: DataTypes.TEXT
}, {
  tableName: 'customer',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false
});

module.exports = Customer;