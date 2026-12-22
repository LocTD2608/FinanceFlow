const mongoose = require('mongoose');

const uploadedAssetSchema = new mongoose.Schema(
  {
    relativePath: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    folder: {
      type: String,
      enum: ['avatars', 'receipts'],
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    data: {
      type: Buffer,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'uploaded_assets',
  }
);

module.exports = mongoose.model('UploadedAsset', uploadedAssetSchema);
