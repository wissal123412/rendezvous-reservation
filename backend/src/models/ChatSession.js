const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/database')

const ChatSession = sequelize.define('ChatSession', {
  session_id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  customer_id: {
    type: DataTypes.UUID,
    allowNull: true
  },
  channel: {
    type: DataTypes.STRING(50),
    defaultValue: 'web'
  },
  status: {
    type: DataTypes.STRING(50),
    defaultValue: 'active'
  },
  started_at: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  ended_at: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'chat_session',
  timestamps: false
})

module.exports = ChatSession