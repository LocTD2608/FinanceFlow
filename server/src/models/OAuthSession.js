const mongoose = require('mongoose');

const oauthSessionSchema = new mongoose.Schema(
  {
    state: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['google', 'facebook'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'consumed'],
      default: 'pending',
      index: true,
    },
    platform: {
      type: String,
      enum: ['android', 'ios', 'web'],
      default: 'android',
    },
    webOrigin: {
      type: String,
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'oauth_sessions',
  }
);

// Auto-delete expired OAuth sessions after 5 minutes
oauthSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('OAuthSession', oauthSessionSchema);
