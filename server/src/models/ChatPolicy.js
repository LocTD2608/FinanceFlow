const mongoose = require('mongoose');

const chatPolicySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'default',
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    allowBillOcr: {
      type: Boolean,
      default: true,
    },
    allowDraftTransactions: {
      type: Boolean,
      default: true,
    },
    allowDraftBudgets: {
      type: Boolean,
      default: true,
    },
    messageQuotaPerMinute: {
      type: Number,
      default: 10,
      min: 1,
      max: 60,
    },
    actionQuotaPerMinute: {
      type: Number,
      default: 30,
      min: 1,
      max: 120,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'chat_policies',
  }
);

module.exports = mongoose.model('ChatPolicy', chatPolicySchema);
