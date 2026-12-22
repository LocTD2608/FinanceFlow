const VALID_TYPES = ['expense', 'income'];
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const ICON_KEY_REGEX = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * Chuẩn hóa và kiểm tra dữ liệu danh mục (tên, loại, màu hex, slug biểu tượng).
 * Dùng chung cho cả CategoryController (user) và AdminController (hệ thống).
 */
function validateCategoryPayload(input = {}, options = {}) {
  const { partial = false, defaultIcon, defaultColor } = options;
  const value = {};

  if (!partial || input.name !== undefined) {
    const cleanName = typeof input.name === 'string' ? input.name.trim() : '';
    if (!cleanName) {
      return { valid: false, error: 'Tên danh mục là bắt buộc.' };
    }
    if (cleanName.length > 60) {
      return { valid: false, error: 'Tên danh mục tối đa 60 ký tự.' };
    }
    value.name = cleanName;
  }

  if (!partial || input.type !== undefined) {
    if (!VALID_TYPES.includes(input.type)) {
      return { valid: false, error: 'Loại danh mục phải là expense hoặc income.' };
    }
    value.type = input.type;
  }

  if (input.icon !== undefined) {
    const cleanIcon = typeof input.icon === 'string' ? input.icon.trim().toLowerCase() : '';
    if (!cleanIcon || !ICON_KEY_REGEX.test(cleanIcon)) {
      return { valid: false, error: 'Mã biểu tượng danh mục không hợp lệ.' };
    }
    value.icon = cleanIcon;
  } else if (!partial && defaultIcon) {
    value.icon = defaultIcon;
  }

  if (input.color !== undefined) {
    const cleanColor = typeof input.color === 'string' ? input.color.trim() : '';
    if (!HEX_COLOR_REGEX.test(cleanColor)) {
      return { valid: false, error: 'Mã màu danh mục phải có dạng hex #RRGGBB.' };
    }
    value.color = cleanColor.toUpperCase();
  } else if (!partial && defaultColor) {
    value.color = defaultColor;
  }

  return { valid: true, value };
}

module.exports = {
  VALID_TYPES,
  HEX_COLOR_REGEX,
  ICON_KEY_REGEX,
  validateCategoryPayload,
};
