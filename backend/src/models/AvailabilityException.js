// backend/src/models/AvailabilityException.js

const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AvailabilityException = sequelize.define('AvailabilityException', {

  exception_id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },

  // La contrainte XOR est vérifiée en base (CHECK constraint)
  // Une exception appartient à une resource OU un staff, jamais les deux
  resource_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: { model: 'resource', key: 'resource_id' }
  },

  staff_id: {
    type: DataTypes.UUID,
    allowNull: true,
    references: { model: 'staff', key: 'staff_id' }
  },

  provider_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: { model: 'provider', key: 'provider_id' }
  },

  // La date précise concernée (ex: 2026-01-14)
  date: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },

  // Si is_closed = true, start_time et end_time sont ignorés
  // Toute la journée est bloquée
  start_time: {
    type: DataTypes.TIME,
    allowNull: true
  },

  end_time: {
    type: DataTypes.TIME,
    allowNull: true
  },

  // Raison lisible : "Jour férié", "Congé Samir", etc.
  reason: {
    type: DataTypes.STRING(255),
    allowNull: true
  },

  // true = journée entière bloquée
  // false = seulement la plage [start_time, end_time] est bloquée
  is_closed: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  }

}, {
  tableName: 'availability_exception',
  timestamps: false   // pas de created_at/updated_at dans cette table
});

module.exports = AvailabilityException;