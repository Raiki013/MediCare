
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('token');

      if (!token) {
        setUser(null);
        return;
      }

      const response = await authAPI.getProfile();
      const currentUser = response?.data?.data?.user;

      if (currentUser) {
        setUser(currentUser);
      } else {
        setUser(null);
        await AsyncStorage.removeItem('token');
      }
    } catch (error) {
      console.log('Authentication check failed:', error?.message);

      setUser(null);
      await AsyncStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email, password) => {
    try {
      const response = await authAPI.login(email, password);

      const result = response?.data;

      if (!result?.success || !result?.data?.token || !result?.data?.user) {
        return {
          success: false,
          message: result?.message || 'Invalid login response.',
        };
      }

      if (result.data.user.role !== 'patient') {
        return {
          success: false,
          message: 'Only patient accounts can access this application.',
        };
      }

      await AsyncStorage.setItem('token', result.data.token);
      setUser(result.data.user);

      return {
        success: true,
        user: result.data.user,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error?.response?.data?.message ||
          'Login failed. Please try again.',
      };
    }
  };

  const register = async userData => {
    try {
      const response = await authAPI.register({
        ...userData,
        role: 'patient',
      });

      const result = response?.data;

      if (!result?.success) {
        return {
          success: false,
          message: result?.message || 'Registration failed.',
        };
      }

      const registeredUser = result?.data?.user;
      const token = result?.data?.token;

      if (registeredUser?.role !== 'patient') {
        return {
          success: false,
          message: 'Registration did not return a patient account.',
        };
      }

      if (token) {
        await AsyncStorage.setItem('token', token);
        setUser(registeredUser);
      }

      return {
        success: true,
        user: registeredUser,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error?.response?.data?.message ||
          'Registration failed. Please try again.',
      };
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('token');
      setUser(null);
    } catch (error) {
      console.log('Logout error:', error);
    }
  };

  const updateProfile = async profileData => {
    try {
      const response = await authAPI.updateProfile(profileData);
      const updatedUser = response?.data?.data?.user;

      if (updatedUser) {
        setUser(updatedUser);
      }

      return {
        success: true,
        user: updatedUser,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error?.response?.data?.message ||
          'Profile update failed.',
      };
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      const response = await authAPI.changePassword(
        currentPassword,
        newPassword
      );

      return {
        success: true,
        data: response?.data,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error?.response?.data?.message ||
          'Password change failed.',
      };
    }
  };

  const refreshUser = async () => {
    try {
      const response = await authAPI.getProfile();
      const updatedUser = response?.data?.data?.user;

      if (updatedUser) {
        setUser(updatedUser);
      }

      return updatedUser;
    } catch (error) {
      console.log('Refresh user error:', error);
      return null;
    }
  };

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    isPatient: user?.role === 'patient',
    isAdmin: user?.role === 'admin',
    isDoctor: user?.role === 'doctor',
    isStaff: user?.role === 'staff',
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    refreshUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
};
