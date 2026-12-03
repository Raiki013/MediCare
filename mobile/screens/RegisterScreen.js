import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Modal,
} from 'react-native';

import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';

const GENDER_OPTIONS = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' },
  { label: 'Other', value: 'other' },
  { label: 'Prefer not to say', value: 'prefer-not-to-say' },
];

const BENEFITS = [
  {
    icon: 'calendar-check',
    title: 'Easy Appointment Booking',
    description: 'Schedule appointments with specialists in seconds.',
  },
  {
    icon: 'clipboard-text',
    title: 'Digital Health Records',
    description: 'Access your medical history anytime, anywhere.',
  },
  {
    icon: 'cellphone',
    title: 'Telemedicine Ready',
    description: 'Virtual consultations with healthcare providers.',
  },
  {
    icon: 'shield-check',
    title: 'Secure & Private',
    description: 'HIPAA compliant data protection.',
  },
];

export default function RegisterScreen({ navigation }) {
  const { register: registerUser } = useAuth();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    gender: '',
    role: 'patient',
    password: '',
    confirmPassword: '',
  });

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const updateField = (field, value) => {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }));

    setErrors(previous => ({
      ...previous,
      [field]: '',
    }));
  };

  const getPasswordStrength = password => {
    if (!password) {
      return {
        strength: 0,
        label: '',
        color: '#64748B',
      };
    }

    if (password.length < 6) {
      return {
        strength: 25,
        label: 'Weak',
        color: '#EF4444',
      };
    }

    if (password.length < 8) {
      return {
        strength: 50,
        label: 'Fair',
        color: '#EAB308',
      };
    }

    if (password.length < 10) {
      return {
        strength: 75,
        label: 'Good',
        color: '#3B82F6',
      };
    }

    return {
      strength: 100,
      label: 'Strong',
      color: '#22C55E',
    };
  };

  const passwordStrength = getPasswordStrength(form.password);

  const validateForm = () => {
    const newErrors = {};

    if (!form.firstName.trim()) {
      newErrors.firstName = 'First name is required';
    } else if (form.firstName.trim().length < 2) {
      newErrors.firstName = 'First name must be at least 2 characters';
    }

    if (!form.lastName.trim()) {
      newErrors.lastName = 'Last name is required';
    } else if (form.lastName.trim().length < 2) {
      newErrors.lastName = 'Last name must be at least 2 characters';
    }

    if (!form.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (
      !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(form.email.trim())
    ) {
      newErrors.email = 'Invalid email address';
    }

    if (!form.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!/^\+?[1-9][\d]{0,15}$/.test(form.phone.trim())) {
      newErrors.phone = 'Enter a valid phone number';
    }


const dob = form.dateOfBirth.trim();

if (!dob) {
  newErrors.dateOfBirth = 'Date of birth is required';
} else if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
  newErrors.dateOfBirth = 'Use YYYY-MM-DD format';
} else {
  const [year, month, day] = dob.split('-').map(Number);

  // Construct using local date instead of UTC.
  const parsedDate = new Date(year, month - 1, day);

  // Validate actual calendar date.
  const isValidDate =
    parsedDate.getFullYear() === year &&
    parsedDate.getMonth() === month - 1 &&
    parsedDate.getDate() === day;

  if (!isValidDate) {
    newErrors.dateOfBirth = 'Enter a valid date';
  } else {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (parsedDate > today) {
      newErrors.dateOfBirth =
        'Date of birth cannot be in the future';
    }
  }
}


    if (!form.gender) {
      newErrors.gender = 'Gender is required';
    }

    if (!form.password) {
      newErrors.password = 'Password is required';
    } else if (form.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    if (!form.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (form.confirmPassword !== form.password) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (!acceptedTerms) {
      newErrors.terms = 'You must accept the terms and conditions';
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    if (isLoading) return;

    if (!validateForm()) {
      Alert.alert(
        'Check your information',
        'Please correct the highlighted fields before continuing.'
      );
      return;
    }

    setIsLoading(true);

    try {
      const registrationData = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth.trim(),
        gender: form.gender,
        role: 'patient',
        password: form.password,
      };

      const result = await registerUser(registrationData);

      if (result?.success) {
        Alert.alert(
          'Registration successful',
          'Your patient account has been created.',
          [{ text: 'Continue' }]
        );
      } else {
        Alert.alert(
          'Registration failed',
          result?.message || 'Unable to create your account. Please try again.'
        );
      }
    } catch (error) {
      console.error('Registration error:', error);

      Alert.alert(
        'Registration failed',
        error?.message || 'Please check your connection and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const renderInput = ({
    label,
    field,
    placeholder,
    icon,
    keyboardType = 'default',
    autoCapitalize = 'words',
    secureTextEntry = false,
    rightComponent = null,
    maxLength,
  }) => (
    <View style={styles.fieldContainer}>
      <Text style={styles.label}>{label} *</Text>

      <View
        style={[
          styles.inputWrapper,
          errors[field] ? styles.inputError : null,
        ]}
      >
        <MaterialCommunityIcons
          name={icon}
          size={20}
          color="#93B4E8"
          style={styles.inputIcon}
        />

        <TextInput
          style={styles.input}
          value={form[field]}
          onChangeText={value => updateField(field, value)}
          placeholder={placeholder}
          placeholderTextColor="#91A6C8"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          secureTextEntry={secureTextEntry}
          maxLength={maxLength}
        />

        {rightComponent}
      </View>

      {errors[field] ? (
        <Text style={styles.errorText}>{errors[field]}</Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor="#0F172A"
        barStyle="light-content"
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            {/* Branding */}
            <View style={styles.brandContainer}>
              <View style={styles.brandIcon}>
                <MaterialCommunityIcons
                  name="stethoscope"
                  size={30}
                  color="#2563EB"
                />
              </View>

              <View>
                <Text style={styles.brandTitle}>MediCare+</Text>
                <Text style={styles.brandSubtitle}>
                  Hospital Management System
                </Text>
              </View>
            </View>

            {/* Registration Card */}
            <View style={styles.card}>
              <View style={styles.headingContainer}>
                <Text style={styles.heading}>
                  Create Your Account
                </Text>

                <Text style={styles.headingDescription}>
                  Join our healthcare network and manage your health
                  conveniently.
                </Text>
              </View>

              {/* Personal Information */}
              <Text style={styles.sectionTitle}>
                Personal Information
              </Text>

              {renderInput({
                label: 'First Name',
                field: 'firstName',
                placeholder: 'John',
                icon: 'account-outline',
              })}

              {renderInput({
                label: 'Last Name',
                field: 'lastName',
                placeholder: 'Doe',
                icon: 'account-outline',
              })}

              {/* Contact Information */}
              <Text style={styles.sectionTitle}>
                Contact Information
              </Text>

              {renderInput({
                label: 'Email Address',
                field: 'email',
                placeholder: 'john.doe@example.com',
                icon: 'email-outline',
                keyboardType: 'email-address',
                autoCapitalize: 'none',
              })}

              {renderInput({
                label: 'Phone Number',
                field: 'phone',
                placeholder: '+1234567890',
                icon: 'phone-outline',
                keyboardType: 'phone-pad',
                autoCapitalize: 'none',
                maxLength: 16,
              })}

              {/* Personal Details */}
              <Text style={styles.sectionTitle}>
                Personal Details
              </Text>

              {/* Date of Birth - Native Date Picker */}
              <View style={styles.fieldContainer}>
                <Text style={styles.label}>Date of Birth *</Text>

                <TouchableOpacity
                  style={[
                    styles.inputWrapper,
                    errors.dateOfBirth ? styles.inputError : null,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => {
                    setErrors(previous => ({
                      ...previous,
                      dateOfBirth: '',
                    }));

                    setShowDatePicker(true);
                  }}
                >
                  <MaterialCommunityIcons
                    name="calendar-month-outline"
                    size={20}
                    color="#93B4E8"
                    style={styles.inputIcon}
                  />

                  <Text
                    style={[
                      styles.selectText,
                      !form.dateOfBirth && styles.placeholderText,
                    ]}
                  >
                    {form.dateOfBirth || 'Select date of birth'}
                  </Text>

                  <MaterialCommunityIcons
                    name="chevron-down"
                    size={22}
                    color="#93B4E8"
                  />
                </TouchableOpacity>

                {errors.dateOfBirth ? (
                  <Text style={styles.errorText}>
                    {errors.dateOfBirth}
                  </Text>
                ) : null}
              </View>

              {/* Gender */}
              <View style={styles.fieldContainer}>
                <Text style={styles.label}>Gender *</Text>

                <TouchableOpacity
                  style={[
                    styles.inputWrapper,
                    errors.gender ? styles.inputError : null,
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setShowGenderPicker(true)}
                >
                  <MaterialCommunityIcons
                    name="account-outline"
                    size={20}
                    color="#93B4E8"
                    style={styles.inputIcon}
                  />

                  <Text
                    style={[
                      styles.selectText,
                      !form.gender && styles.placeholderText,
                    ]}
                  >
                    {GENDER_OPTIONS.find(
                      option => option.value === form.gender
                    )?.label || 'Select gender'}
                  </Text>

                  <MaterialCommunityIcons
                    name="chevron-down"
                    size={22}
                    color="#93B4E8"
                  />
                </TouchableOpacity>

                {errors.gender ? (
                  <Text style={styles.errorText}>{errors.gender}</Text>
                ) : null}
              </View>

              {/* Account Type */}
              <Text style={styles.sectionTitle}>Account Type</Text>

              <View style={styles.patientAccount}>
                <MaterialCommunityIcons
                  name="account-check"
                  size={23}
                  color="#93C5FD"
                />

                <Text style={styles.patientAccountText}>
                  Patient Account
                </Text>

                <MaterialCommunityIcons
                  name="check-circle"
                  size={20}
                  color="#4ADE80"
                />
              </View>

              <Text style={styles.accountDescription}>
                Public registration is available for patients. Medical
                staff accounts require administrative approval.
              </Text>

              {/* Password */}
              <Text style={styles.sectionTitle}>Account Security</Text>

              {renderInput({
                label: 'Password',
                field: 'password',
                placeholder: 'Create a password',
                icon: 'lock-outline',
                autoCapitalize: 'none',
                secureTextEntry: !showPassword,
                rightComponent: (
                  <TouchableOpacity
                    style={styles.passwordToggle}
                    onPress={() => setShowPassword(previous => !previous)}
                  >
                    <MaterialCommunityIcons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={22}
                      color="#93B4E8"
                    />
                  </TouchableOpacity>
                ),
              })}

              {/* Password Strength */}
              {form.password.length > 0 ? (
                <View style={styles.strengthContainer}>
                  <View style={styles.strengthLabels}>
                    <Text style={styles.strengthTitle}>
                      Password strength
                    </Text>

                    <Text
                      style={[
                        styles.strengthValue,
                        { color: passwordStrength.color },
                      ]}
                    >
                      {passwordStrength.label}
                    </Text>
                  </View>

                  <View style={styles.strengthTrack}>
                    <View
                      style={[
                        styles.strengthFill,
                        {
                          width: `${passwordStrength.strength}%`,
                          backgroundColor: passwordStrength.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              ) : null}

              {renderInput({
                label: 'Confirm Password',
                field: 'confirmPassword',
                placeholder: 'Confirm your password',
                icon: 'lock-check-outline',
                autoCapitalize: 'none',
                secureTextEntry: true,
              })}

              {/* Terms */}
              <View style={styles.termsContainer}>
                <TouchableOpacity
                  style={styles.checkbox}
                  onPress={() => {
                    setAcceptedTerms(previous => !previous);

                    setErrors(previous => ({
                      ...previous,
                      terms: '',
                    }));
                  }}
                  activeOpacity={0.8}
                >
                  {acceptedTerms ? (
                    <MaterialCommunityIcons
                      name="checkbox-marked"
                      size={24}
                      color="#60A5FA"
                    />
                  ) : (
                    <MaterialCommunityIcons
                      name="checkbox-blank-outline"
                      size={24}
                      color="#93B4E8"
                    />
                  )}
                </TouchableOpacity>

                <Text style={styles.termsText}>
                  I agree to the{' '}
                  <Text style={styles.termsLink}>Terms of Service</Text>
                  {' '}and{' '}
                  <Text style={styles.termsLink}>Privacy Policy</Text>.
                </Text>
              </View>

              {errors.terms ? (
                <Text style={styles.errorText}>{errors.terms}</Text>
              ) : null}

              {/* Register Button */}
              <TouchableOpacity
                style={[
                  styles.registerButton,
                  isLoading && styles.disabledButton,
                ]}
                onPress={handleRegister}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <>
                    <ActivityIndicator
                      color="#FFFFFF"
                      size="small"
                    />

                    <Text style={styles.registerButtonText}>
                      Creating Account...
                    </Text>
                  </>
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="account-plus-outline"
                      size={22}
                      color="#FFFFFF"
                    />

                    <Text style={styles.registerButtonText}>
                      Create Patient Account
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {/* Login Link */}
              <View style={styles.loginContainer}>
                <Text style={styles.loginText}>
                  Already have an account?{' '}
                </Text>

                <TouchableOpacity
                  onPress={() => navigation.navigate('Login')}
                >
                  <Text style={styles.loginLink}>Sign in here</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Benefits */}
            <View style={styles.benefitsCard}>
              <Text style={styles.benefitsHeading}>
                Why Register With Us?
              </Text>

              {BENEFITS.map((benefit, index) => (
                <View style={styles.benefitRow} key={index}>
                  <View style={styles.benefitIcon}>
                    <MaterialCommunityIcons
                      name={benefit.icon}
                      size={23}
                      color="#93C5FD"
                    />
                  </View>

                  <View style={styles.benefitContent}>
                    <Text style={styles.benefitTitle}>
                      {benefit.title}
                    </Text>

                    <Text style={styles.benefitDescription}>
                      {benefit.description}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Security Notice */}
            <View style={styles.securityNotice}>
              <MaterialCommunityIcons
                name="shield-check"
                size={15}
                color="#93B4E8"
              />

              <Text style={styles.securityText}>
                HIPAA Compliant • Enterprise Security • 24/7 Monitoring
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Native Date of Birth Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={
            form.dateOfBirth
              ? (() => {
                  const [year, month, day] = form.dateOfBirth
                    .split('-')
                    .map(Number);

                  return new Date(year, month - 1, day, 12, 0, 0);
                })()
              : new Date(2000, 0, 1, 12, 0, 0)
          }
          mode="date"
          display="default"
          maximumDate={new Date()}
          onChange={(event, selectedDate) => {
            setShowDatePicker(false);

            if (event.type === 'set' && selectedDate) {
              const year = selectedDate.getFullYear();
              const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
              const day = String(selectedDate.getDate()).padStart(2, '0');

              updateField('dateOfBirth', `${year}-${month}-${day}`);
            }
          }}
        />
      )}

      {/* Gender Picker Modal */}
      <Modal
        visible={showGenderPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGenderPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Gender</Text>

            {GENDER_OPTIONS.map(option => (
              <TouchableOpacity
                key={option.value}
                style={styles.genderOption}
                onPress={() => {
                  updateField('gender', option.value);
                  setShowGenderPicker(false);
                }}
              >
                <Text style={styles.genderOptionText}>
                  {option.label}
                </Text>

                {form.gender === option.value ? (
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={22}
                    color="#2563EB"
                  />
                ) : null}
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setShowGenderPicker(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },

  scrollContent: {
    flexGrow: 1,
    paddingVertical: 24,
  },

  container: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },

  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
  },

  brandIcon: {
    width: 54,
    height: 54,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  brandTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
  },

  brandSubtitle: {
    color: '#BFDBFE',
    fontSize: 12,
    marginTop: 2,
  },

  card: {
    backgroundColor: '#172554',
    borderWidth: 1,
    borderColor: 'rgba(147,197,253,0.18)',
    borderRadius: 22,
    padding: 20,
  },

  headingContainer: {
    alignItems: 'center',
    marginBottom: 26,
  },

  heading: {
    fontSize: 23,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },

  headingDescription: {
    color: '#BFDBFE',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 8,
  },

  sectionTitle: {
    color: '#93C5FD',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 13,
  },

  fieldContainer: {
    marginBottom: 15,
  },

  label: {
    color: '#DBEAFE',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },

  inputWrapper: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(147,197,253,0.22)',
    borderRadius: 12,
    paddingHorizontal: 13,
  },

  inputError: {
    borderColor: '#F87171',
  },

  inputIcon: {
    marginRight: 10,
  },

  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 13,
  },

  selectText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 15,
  },

  placeholderText: {
    color: '#91A6C8',
  },

  passwordToggle: {
    padding: 5,
  },

  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    marginTop: 6,
  },

  patientAccount: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.20)',
    borderWidth: 1,
    borderColor: 'rgba(96,165,250,0.35)',
    borderRadius: 12,
    gap: 10,
  },

  patientAccountText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  accountDescription: {
    color: '#BFDBFE',
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 10,
  },

  strengthContainer: {
    marginTop: -3,
    marginBottom: 16,
  },

  strengthLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  strengthTitle: {
    color: '#BFDBFE',
    fontSize: 12,
  },

  strengthValue: {
    fontSize: 12,
    fontWeight: '700',
  },

  strengthTrack: {
    height: 7,
    backgroundColor: '#334155',
    borderRadius: 10,
    overflow: 'hidden',
  },

  strengthFill: {
    height: '100%',
    borderRadius: 10,
  },

  termsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 10,
  },

  checkbox: {
    marginRight: 8,
    marginTop: -3,
  },

  termsText: {
    flex: 1,
    color: '#DBEAFE',
    fontSize: 12,
    lineHeight: 20,
  },

  termsLink: {
    color: '#93C5FD',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },

  registerButton: {
    minHeight: 54,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 25,
    paddingHorizontal: 15,
  },

  disabledButton: {
    opacity: 0.65,
  },

  registerButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 22,
  },

  loginText: {
    color: '#BFDBFE',
    fontSize: 13,
  },

  loginLink: {
    color: '#93C5FD',
    fontSize: 13,
    fontWeight: '700',
  },

  benefitsCard: {
    marginTop: 22,
    padding: 18,
    backgroundColor: 'rgba(30,64,175,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(147,197,253,0.15)',
    borderRadius: 18,
  },

  benefitsHeading: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 16,
  },

  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
  },

  benefitIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },

  benefitContent: {
    flex: 1,
  },

  benefitTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },

  benefitDescription: {
    color: '#BFDBFE',
    fontSize: 12,
    lineHeight: 18,
  },

  securityNotice: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 20,
    marginBottom: 10,
    gap: 6,
  },

  securityText: {
    color: '#93B4E8',
    fontSize: 10,
    textAlign: 'center',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2,6,23,0.75)',
    justifyContent: 'center',
    padding: 25,
  },

  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },

  modalTitle: {
    color: '#172554',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 12,
  },

  genderOption: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },

  genderOptionText: {
    color: '#1E293B',
    fontSize: 15,
  },

  modalCancel: {
    alignItems: 'center',
    paddingTop: 18,
  },

  modalCancelText: {
    color: '#2563EB',
    fontWeight: '700',
    fontSize: 14,
  },
});