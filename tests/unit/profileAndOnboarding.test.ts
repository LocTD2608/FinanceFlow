import fs from 'fs';
import path from 'path';
import { uploadApi } from '../../src/api/upload';
import { authApi } from '../../src/api/auth';
import { securityApi } from '../../src/api/security';
import {
  uploadAvatarAndSync,
  toggleBiometricPreference,
} from '../../src/utils/profileSecurity';

describe('Task 9: profileSecurity helpers & OnboardingScreens hygiene', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('uploadAvatarAndSync', () => {
    it('uploads to avatars folder and syncs rawUrl via authApi.updateProfile for real token', async () => {
      const uploadSpy = jest.spyOn(uploadApi, 'uploadImage').mockResolvedValue({
        success: true,
        rawUrl: '/uploads/avatars/avatar-123.jpg',
        url: 'http://localhost:5000/uploads/avatars/avatar-123.jpg',
      });
      const updateSpy = jest.spyOn(authApi, 'updateProfile').mockResolvedValue({
        success: true,
        message: 'OK',
        user: {
          id: 'u1',
          username: 'User 1',
          email: 'u1@financeflow.vn',
          avatar: '/uploads/avatars/avatar-123.jpg',
        },
      });

      const res = await uploadAvatarAndSync('real_jwt_token_123', {
        imageBase64: 'data:image/jpeg;base64,AAAA',
        mimeType: 'image/jpeg',
      });

      expect(uploadSpy).toHaveBeenCalledWith('real_jwt_token_123', {
        imageBase64: 'AAAA',
        mimeType: 'image/jpeg',
        folder: 'avatars',
      });
      expect(updateSpy).toHaveBeenCalledWith('real_jwt_token_123', {
        avatar: '/uploads/avatars/avatar-123.jpg',
      });
      expect(res.success).toBe(true);
      expect(res.rawUrl).toBe('/uploads/avatars/avatar-123.jpg');
      expect(res.resolvedUrl).toContain('/uploads/avatars/avatar-123.jpg');
    });

    it('does not call authApi.updateProfile when uploadApi.uploadImage returns success: false', async () => {
      jest.spyOn(uploadApi, 'uploadImage').mockResolvedValue({
        success: false,
        message: 'Upload failed',
      });
      const updateSpy = jest.spyOn(authApi, 'updateProfile');

      const res = await uploadAvatarAndSync('real_jwt_token_123', {
        imageBase64: 'BBBB',
        mimeType: 'image/png',
      });

      expect(updateSpy).not.toHaveBeenCalled();
      expect(res).toEqual({
        success: false,
        message: 'Upload failed',
      });
    });

    it('returns failure without calling updateProfile when uploadApi.uploadImage throws', async () => {
      jest.spyOn(uploadApi, 'uploadImage').mockRejectedValue(new Error('Network error'));
      const updateSpy = jest.spyOn(authApi, 'updateProfile');

      const res = await uploadAvatarAndSync('real_jwt_token_123', {
        imageBase64: 'CCCC',
        mimeType: 'image/jpeg',
      });

      expect(updateSpy).not.toHaveBeenCalled();
      expect(res.success).toBe(false);
      expect(res.message).toBe('Network error');
    });
  });

  describe('toggleBiometricPreference', () => {
    it('calls securityApi.toggleBiometric and returns { success: true, enabled }', async () => {
      const bioSpy = jest.spyOn(securityApi, 'toggleBiometric').mockResolvedValue({
        success: true,
        biometricEnabled: true,
        message: 'Đã bật',
      });

      const res = await toggleBiometricPreference('real_jwt_token_123', true);

      expect(bioSpy).toHaveBeenCalledWith('real_jwt_token_123', true);
      expect(res).toEqual({
        success: true,
        enabled: true,
        message: 'Đã bật',
      });
    });

    it('returns { success: false, message } when securityApi.toggleBiometric fails', async () => {
      jest.spyOn(securityApi, 'toggleBiometric').mockResolvedValue({
        success: false,
        message: 'Vui lòng thiết lập mã PIN trước.',
      });

      const res = await toggleBiometricPreference('real_jwt_token_123', true);

      expect(res).toEqual({
        success: false,
        message: 'Vui lòng thiết lập mã PIN trước.',
      });
    });
  });

  describe('OnboardingScreens static hygiene', () => {
    it('does not hardcode demo credentials into initial useState and guards isMockToken', () => {
      const onboardingPath = path.resolve(
        __dirname,
        '../../src/screens/auth/OnboardingScreens.tsx'
      );
      const source = fs.readFileSync(onboardingPath, 'utf8');

      expect(source).not.toContain("useState('lien.nguyen@financeflow.vn')");
      expect(source).not.toContain("useState('FinanceFlow2026')");
      expect(source).toContain('isMockToken');
    });
  });
});
