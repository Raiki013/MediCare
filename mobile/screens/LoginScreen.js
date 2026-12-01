
import React, { useState } from 'react';

import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Modal,
  StatusBar,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { useAuth } from '../contexts/AuthContext';

const COLORS = {
  primary: '#2563EB',
  secondary: '#0891B2',
  background: '#0F172A',
  card: '#172554',
  white: '#FFFFFF',
  muted: '#BFDBFE',
  border: 'rgba(147,197,253,0.25)',
  danger: '#FCA5A5',
};

const LoginScreen = ({ navigation }) => {
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showFeatures, setShowFeatures] = useState(false);

  const [errors, setErrors] = useState({});

  // ==========================================
  // HOSPITAL FEATURES
  // ==========================================

  const features = [
    {
      icon: 'shield-check',
      title: 'Secure Medical Records',
      description:
        'Your medical information is protected with secure account access.',
    },
    {
      icon: 'calendar-clock',
      title: 'Smart Scheduling',
      description:
        'Book appointments and manage your healthcare schedule.',
    },
    {
      icon: 'doctor',
      title: 'Expert Medical Team',
      description:
        'Browse doctors and discover available medical specialists.',
    },
    {
      icon: 'cellphone',
      title: 'Mobile Healthcare',
      description:
        'Access your hospital services conveniently from your phone.',
    },
  ];

  // ==========================================
  // FORM VALIDATION
  // ==========================================

  const validateForm = () => {
    let newErrors = {};

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email.trim()) {
      newErrors.email = 'Email address is required.';
    } else if (!emailRegex.test(email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';
    } else if (password.length < 6) {
      newErrors.password =
        'Password must be at least 6 characters.';
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  // ==========================================
  // LOGIN
  // ==========================================

  const handleLogin = async () => {
    if (isLoading) return;

    if (!validateForm()) return;

    setIsLoading(true);

    try {
      const result = await login(
        email.trim().toLowerCase(),
        password
      );

      if (result.success) {
        Alert.alert(
          'Welcome to MediCare+',
          'You have successfully logged in.',
          [{ text: 'Continue' }]
        );

        // AuthContext updates the authentication state.
        // App.js automatically switches to the patient dashboard.
      } else {
        Alert.alert(
          'Login Failed',
          result.message || 'Please check your credentials.'
        );
      }
    } catch (error) {
      console.error('Login error:', error);

      Alert.alert(
        'Error',
        'Unable to login. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // ==========================================
  // NAVIGATION TO OTHER AUTH SCREENS
  // ==========================================

  const openAuthScreen = (screen) => {
    const routes = navigation?.getState()?.routeNames || [];

    if (routes.includes(screen)) {
      navigation.navigate(screen);
    } else {
      Alert.alert(
        'Coming Soon',
        'This screen has not been added to the mobile application yet.'
      );
    }
  };

  // ==========================================
  // INPUT FIELD
  // ==========================================

  const renderInput = ({
    label,
    value,
    onChangeText,
    placeholder,
    icon,
    error,
    secureTextEntry,
    rightComponent,
    keyboardType,
    autoCapitalize,
  }) => {
    return (
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>{label}</Text>

        <View
          style={[
            styles.inputContainer,
            error && styles.inputError,
          ]}
        >
          <MaterialCommunityIcons
            name={icon}
            size={21}
            color="#93C5FD"
          />

          <TextInput
            style={styles.input}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#94A3B8"
            secureTextEntry={secureTextEntry}
            keyboardType={keyboardType || 'default'}
            autoCapitalize={autoCapitalize || 'none'}
            autoCorrect={false}
            editable={!isLoading}
          />

          {rightComponent}
        </View>

        {!!error && (
          <Text style={styles.errorText}>{error}</Text>
        )}
      </View>
    );
  };

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="light-content"
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>

            {/* BRANDING */}

            <View style={styles.brandContainer}>
              <View style={styles.logoContainer}>
                <MaterialCommunityIcons
                  name="stethoscope"
                  size={34}
                  color={COLORS.primary}
                />
              </View>

              <Text style={styles.brandTitle}>
                MediCare+
              </Text>

              <Text style={styles.brandSubtitle}>
                Hospital Management System
              </Text>
            </View>

            {/* FEATURES BUTTON */}

            <TouchableOpacity
              style={styles.featuresButton}
              onPress={() => setShowFeatures(true)}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="information-outline"
                size={18}
                color="#BFDBFE"
              />

              <Text style={styles.featuresButtonText}>
                Discover MediCare+ Features
              </Text>
            </TouchableOpacity>

            {/* LOGIN CARD */}

            <View style={styles.loginCard}>

              <View style={styles.cardHeader}>
                <Text style={styles.welcomeTitle}>
                  Welcome Back
                </Text>

                <Text style={styles.welcomeSubtitle}>
                  Sign in to access your patient account
                </Text>
              </View>

              {/* EMAIL */}

              {renderInput({
                label: 'Email Address',
                value: email,
                onChangeText: (text) => {
                  setEmail(text);
                  setErrors((prev) => ({
                    ...prev,
                    email: '',
                  }));
                },
                placeholder: 'Enter your email',
                icon: 'email-outline',
                error: errors.email,
                keyboardType: 'email-address',
              })}

              {/* PASSWORD */}

              <View style={styles.passwordSection}>
                {renderInput({
                  label: 'Password',
                  value: password,
                  onChangeText: (text) => {
                    setPassword(text);
                    setErrors((prev) => ({
                      ...prev,
                      password: '',
                    }));
                  },
                  placeholder: 'Enter your password',
                  icon: 'lock-outline',
                  error: errors.password,
                  secureTextEntry: !showPassword,
                  rightComponent: (
                    <TouchableOpacity
                      onPress={() =>
                        setShowPassword(!showPassword)
                      }
                      style={styles.eyeButton}
                    >
                      <MaterialCommunityIcons
                        name={
                          showPassword
                            ? 'eye-off-outline'
                            : 'eye-outline'
                        }
                        size={22}
                        color="#93C5FD"
                      />
                    </TouchableOpacity>
                  ),
                })}

                <TouchableOpacity
                  style={styles.forgotButton}
                  onPress={() =>
                    openAuthScreen('ForgotPassword')
                  }
                >
                  <Text style={styles.forgotText}>
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              </View>

              {/* LOGIN BUTTON */}

              <TouchableOpacity
                style={[
                  styles.loginButton,
                  isLoading && styles.disabledButton,
                ]}
                onPress={handleLogin}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator
                      color="#FFFFFF"
                      size="small"
                    />

                    <Text style={styles.loginButtonText}>
                      Signing in...
                    </Text>
                  </View>
                ) : (
                  <View style={styles.loadingRow}>
                    <Text style={styles.loginButtonText}>
                      Sign In to Dashboard
                    </Text>

                    <MaterialCommunityIcons
                      name="arrow-right"
                      size={21}
                      color="#FFFFFF"
                    />
                  </View>
                )}
              </TouchableOpacity>

              {/* REGISTER */}

              <View style={styles.registerContainer}>
                <Text style={styles.registerText}>
                  Don't have an account?
                </Text>

                <TouchableOpacity
                  onPress={() =>
                    openAuthScreen('Register')
                  }
                >
                  <Text style={styles.registerLink}>
                    Register now
                  </Text>
                </TouchableOpacity>
              </View>

            </View>

            {/* SECURITY NOTICE */}

            <View style={styles.securityNotice}>
              <MaterialCommunityIcons
                name="shield-check"
                size={17}
                color="#93C5FD"
              />

              <Text style={styles.securityText}>
                Secure Patient Account Access
              </Text>
            </View>

            <Text style={styles.footerText}>
              © MediCare+ Hospital Management System
            </Text>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* =====================================
          FEATURES MODAL
      ===================================== */}

      <Modal
        visible={showFeatures}
        animationType="slide"
        transparent
        onRequestClose={() => setShowFeatures(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>

            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <MaterialCommunityIcons
                  name="hospital-building"
                  size={27}
                  color="#FFFFFF"
                />

                <Text style={styles.modalTitle}>
                  MediCare+ Features
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setShowFeatures(false)}
              >
                <MaterialCommunityIcons
                  name="close-circle-outline"
                  size={27}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
            >
              {features.map((feature, index) => (
                <View
                  key={index}
                  style={styles.featureItem}
                >
                  <View style={styles.featureIcon}>
                    <MaterialCommunityIcons
                      name={feature.icon}
                      size={26}
                      color="#FFFFFF"
                    />
                  </View>

                  <View style={styles.featureContent}>
                    <Text style={styles.featureTitle}>
                      {feature.title}
                    </Text>

                    <Text style={styles.featureDescription}>
                      {feature.description}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowFeatures(false)}
            >
              <Text style={styles.modalCloseText}>
                Close
              </Text>
            </TouchableOpacity>

          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
};

export default LoginScreen;

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 28,
    justifyContent: 'center',
  },

  brandContainer: {
    alignItems: 'center',
    marginBottom: 28,
  },

  logoContainer: {
    width: 76,
    height: 76,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 13,
    elevation: 8,
  },

  brandTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.5,
  },

  brandSubtitle: {
    fontSize: 13,
    color: '#BFDBFE',
    marginTop: 5,
  },

  featuresButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },

  featuresButtonText: {
    color: '#BFDBFE',
    fontSize: 13,
    textDecorationLine: 'underline',
  },

  loginCard: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 8,
  },

  cardHeader: {
    alignItems: 'center',
    marginBottom: 28,
  },

  welcomeTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: 8,
  },

  welcomeSubtitle: {
    fontSize: 13,
    color: '#BFDBFE',
    textAlign: 'center',
  },

  inputGroup: {
    marginBottom: 19,
  },

  inputLabel: {
    color: '#DBEAFE',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 9,
  },

  inputContainer: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 13,
    paddingHorizontal: 14,
  },

  inputError: {
    borderColor: '#F87171',
  },

  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 13,
    paddingHorizontal: 11,
  },

  eyeButton: {
    padding: 5,
  },

  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    marginTop: 6,
  },

  passwordSection: {
    marginBottom: 12,
  },

  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: 1,
    marginBottom: 5,
  },

  forgotText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '600',
  },

  loginButton: {
    minHeight: 54,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    elevation: 5,
  },

  disabledButton: {
    opacity: 0.6,
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 11,
  },

  loginButtonText: {
    fontSize: 15,
    color: '#FFFFFF',
    fontWeight: '700',
  },

  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 25,
    gap: 5,
  },

  registerText: {
    fontSize: 13,
    color: '#BFDBFE',
  },

  registerLink: {
    fontSize: 13,
    color: '#60A5FA',
    fontWeight: '800',
  },

  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    gap: 7,
  },

  securityText: {
    color: '#93C5FD',
    fontSize: 11,
  },

  footerText: {
    textAlign: 'center',
    color: '#64748B',
    fontSize: 10,
    marginTop: 18,
  },

  // MODAL

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },

  modalContainer: {
    backgroundColor: '#1E40AF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 24,
    maxHeight: '80%',
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 25,
  },

  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  modalTitle: {
    fontSize: 19,
    color: '#FFFFFF',
    fontWeight: '800',
  },

  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 15,
    marginBottom: 13,
  },

  featureIcon: {
    width: 48,
    height: 48,
    backgroundColor: 'rgba(255,255,255,0.17)',
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },

  featureContent: {
    flex: 1,
  },

  featureTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 5,
  },

  featureDescription: {
    color: '#DBEAFE',
    fontSize: 12,
    lineHeight: 18,
  },

  modalCloseButton: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 13,
    alignItems: 'center',
    marginTop: 15,
  },

  modalCloseText: {
    color: '#1D4ED8',
    fontWeight: '800',
    fontSize: 14,
  },
});
