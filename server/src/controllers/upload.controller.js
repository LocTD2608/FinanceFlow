const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const mongoose = require('mongoose');
const UploadedAsset = require('../models/UploadedAsset');

const ALLOWED_MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const ALLOWED_FOLDERS = ['avatars', 'receipts'];
const MAX_BINARY_BYTES = 5 * 1024 * 1024; // 5MB
const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const hasValidMagicBytes = (buf, mimeType) => {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  return false;
};

/**
 * POST /api/uploads/image
 * Body: { imageBase64, mimeType, folder?: 'avatars' | 'receipts' }
 */
exports.uploadImage = async (req, res) => {
  try {
    const { imageBase64, mimeType, folder = 'receipts' } = req.body || {};

    if (!ALLOWED_FOLDERS.includes(folder)) {
      return res.status(400).json({ success: false, message: 'Thư mục lưu ảnh không hợp lệ.' });
    }
    if (!ALLOWED_MIME_EXT[mimeType]) {
      return res.status(400).json({
        success: false,
        message: 'Định dạng ảnh không được hỗ trợ (chỉ nhận JPEG, PNG, WEBP).',
      });
    }
    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      return res.status(400).json({ success: false, message: 'Dữ liệu ảnh không hợp lệ.' });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/i, '').trim();
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (!buffer || buffer.length === 0) {
      return res.status(400).json({ success: false, message: 'Ảnh rỗng hoặc mã hóa không hợp lệ.' });
    }
    if (buffer.length > MAX_BINARY_BYTES) {
      return res.status(400).json({
        success: false,
        message: 'Dung lượng ảnh vượt quá giới hạn tối đa 5MB.',
      });
    }
    if (!hasValidMagicBytes(buffer, mimeType)) {
      return res.status(400).json({
        success: false,
        message: 'Nội dung tệp không khớp với định dạng ảnh cho phép.',
      });
    }

    const ext = ALLOWED_MIME_EXT[mimeType];
    const filename = `${randomUUID()}.${ext}`;
    const relativePath = `/uploads/${folder}/${filename}`;
    const targetDir = path.join(UPLOADS_ROOT, folder);
    await fs.promises.mkdir(targetDir, { recursive: true });
    await fs.promises.writeFile(path.join(targetDir, filename), buffer);

    if (mongoose.connection.readyState === 1) {
      try {
        await UploadedAsset.findOneAndUpdate(
          { relativePath },
          {
            $set: {
              relativePath,
              folder,
              mimeType,
              size: buffer.length,
              data: buffer,
              userId: req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id) ? req.user.id : null,
            },
          },
          { upsert: true }
        );
      } catch {
        // Không làm gián đoạn upload nếu lưu bản sao DB tạm lỗi
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Tải ảnh lên thành công!',
      data: {
        url: relativePath,
        mimeType,
        size: buffer.length,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Lỗi upload ảnh: ' + error.message });
  }
};
