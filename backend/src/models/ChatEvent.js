const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const ChatEvent = sequelize.define('ChatEvent', {
  event_id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  session_id: {
    type: DataTypes.UUID,
    allowNull: false
  },
  appointment_id: {
    type: DataTypes.UUID,
    allowNull: true
  },
  event_type: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  payload: {
    type: DataTypes.JSONB,
    allowNull: true
  },
  occurred_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'chat_event',
  timestamps: false
})

module.exports = ChatEvent