
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';

// ==========================================
// COLORS
// ==========================================

const COLORS = {
  primary: '#286DF6',
  primaryDark: '#1D55C7',
  primaryLight: '#EAF1FF',
  background: '#F3F7FF',
  surface: '#FFFFFF',
  surfaceAlt: '#F7F9FE',
  border: '#E4EBF6',
  text: '#17345F',
  textSecondary: '#526987',
  muted: '#8293AD',
  placeholder: '#A0AEC0',
  success: '#16A36A',
  successLight: '#E5F8EF',
  danger: '#DC2626',
  dangerLight: '#FEECEC',
};

// ==========================================
// HELPERS
// ==========================================

const getString = (...values) => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return '';
};

const capitalize = (value) => {
  if (!value) return '';

  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
};

// ==========================================
// PROFILE SCREEN
// ==========================================

const ProfileScreen = ({ navigation }) => {
  const {
    user,
    updateProfile,
    changePassword,
    refreshUser,
    logout,
  } = useAuth();

  const [activeTab, setActiveTab] = useState('profile');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Profile fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');

  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zipCode, setZipCode] = useState('');

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // ==========================================
  // POPULATE PROFILE
  // ==========================================

  useEffect(() => {
    if (!user) return;

    setFirstName(
      getString(user.firstName, user.first_name)
    );

    setLastName(
      getString(user.lastName, user.last_name)
    );

    setPhone(
      getString(user.phone, user.phoneNumber, user.phone_number)
    );

    const address = user.address || {};

    if (typeof address === 'string') {
      setStreet(address);
      setCity('');
      setState('');
      setZipCode('');
    } else {
      setStreet(
        getString(address.street, address.addressLine, address.address_line)
      );

      setCity(getString(address.city));

      setState(
        getString(address.state, address.province)
      );

      setZipCode(
        getString(address.zipCode, address.zip_code, address.postalCode)
      );
    }
  }, [user]);

  // ==========================================
  // HELPERS
  // ==========================================

  const showMessage = (title, message) => {
    Alert.alert(title, message);
  };

  const getInitials = () => {
    const first = firstName.trim().charAt(0);
    const last = lastName.trim().charAt(0);

    return (first + last).toUpperCase() || 'P';
  };

  const getFullName = () => {
    const name = `${firstName} ${lastName}`.trim();

    return name || 'Patient Account';
  };

  const formatDate = (date) => {
    if (!date) return 'Not provided';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Not provided';
    }

    return parsedDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getRole = () => {
    return capitalize(user?.role || 'Patient');
  };

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = () => {
    if (isLoggingOut) return;

    Alert.alert(
      'Confirm Logout',
      'Are you sure you want to log out of your MediCare account?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            setIsLoggingOut(true);

            try {
              const result = await logout();

              if (result?.success === false) {
                showMessage(
                  'Logout Failed',
                  result?.message || 'Unable to log out. Please try again.'
                );
              }
            } catch (error) {
              console.error('Logout error:', error);

              showMessage(
                'Logout Failed',
                error?.message || 'Something went wrong while logging out.'
              );
            } finally {
              setIsLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  // ==========================================
  // UPDATE PROFILE
  // ==========================================

  const handleProfileUpdate = async () => {
    if (isLoading) return;

    if (!firstName.trim()) {
      showMessage('Required Field', 'Please enter your first name.');
      return;
    }

    if (!lastName.trim()) {
      showMessage('Required Field', 'Please enter your last name.');
      return;
    }

    if (!phone.trim()) {
      showMessage('Required Field', 'Please enter your phone number.');
      return;
    }

    setIsLoading(true);

    try {
      const profileData = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        address: {
          street: street.trim(),
          city: city.trim(),
          state: state.trim(),
          zipCode: zipCode.trim(),
        },
      };

      const result = await updateProfile(profileData);

      if (result?.success) {
        if (typeof refreshUser === 'function') {
          await refreshUser();
        }

        showMessage(
          'Profile Updated',
          'Your profile information has been updated successfully.'
        );
      } else {
        showMessage(
          'Update Failed',
          result?.message || 'Unable to update your profile.'
        );
      }
    } catch (error) {
      console.error('Profile update error:', error);

      showMessage(
        'Update Failed',
        error?.response?.data?.message ||
          error?.message ||
          'Something went wrong while updating your profile.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // ==========================================
  // CHANGE PASSWORD
  // ==========================================

  const handlePasswordChange = async () => {
    if (isLoading) return;

    if (!currentPassword) {
      showMessage('Required Field', 'Please enter your current password.');
      return;
    }

    if (!newPassword) {
      showMessage('Required Field', 'Please enter your new password.');
      return;
    }

    if (newPassword.length < 6) {
      showMessage(
        'Invalid Password',
        'Your new password must contain at least 6 characters.'
      );
      return;
    }

    if (!confirmPassword) {
      showMessage(
        'Required Field',
        'Please confirm your new password.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      showMessage(
        'Password Mismatch',
        'Your new password and confirmation do not match.'
      );
      return;
    }

    if (currentPassword === newPassword) {
      showMessage(
        'Invalid Password',
        'Your new password must be different from your current password.'
      );
      return;
    }

    setIsLoading(true);

    try {
      const result = await changePassword(
        currentPassword,
        newPassword
      );

      if (result?.success) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');

        setShowCurrentPassword(false);
        setShowNewPassword(false);
        setShowConfirmPassword(false);

        showMessage(
          'Password Changed',
          'Your password has been changed successfully.'
        );
      } else {
        showMessage(
          'Password Change Failed',
          result?.message || 'Unable to change your password.'
        );
      }
    } catch (error) {
      console.error('Password change error:', error);

      showMessage(
        'Password Change Failed',
        error?.response?.data?.message ||
          error?.message ||
          'Something went wrong while changing your password.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // ==========================================
  // REUSABLE INPUT
  // ==========================================

  const renderInput = ({
    label,
    value,
    onChangeText,
    placeholder,
    icon,
    keyboardType = 'default',
    autoCapitalize = 'sentences',
    editable = true,
    helper,
  }) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>
        {label}
      </Text>

      <View
        style={[
          styles.inputContainer,
          !editable && styles.readOnlyInput,
        ]}
      >
        {icon && (
          <View style={styles.inputIconContainer}>
            <Ionicons
              name={icon}
              size={18}
              color={editable ? COLORS.primary : COLORS.muted}
            />
          </View>
        )}

        <TextInput
          style={[
            styles.input,
            !editable && styles.readOnlyInputText,
          ]}
          value={value || ''}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.placeholder}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          editable={editable}
          selectionColor={COLORS.primary}
        />

        {!editable && (
          <Ionicons
            name="lock-closed-outline"
            size={15}
            color="#AAB7C9"
          />
        )}
      </View>

      {helper ? (
        <Text style={styles.inputHelper}>
          {helper}
        </Text>
      ) : null}
    </View>
  );

  // ==========================================
  // PASSWORD INPUT
  // ==========================================

  const renderPasswordInput = ({
    label,
    value,
    onChangeText,
    placeholder,
    visible,
    onToggleVisibility,
  }) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>
        {label}
      </Text>

      <View style={styles.inputContainer}>
        <View style={styles.inputIconContainer}>
          <Ionicons
            name="lock-closed-outline"
            size={18}
            color={COLORS.primary}
          />
        </View>

        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.placeholder}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          selectionColor={COLORS.primary}
        />

        <TouchableOpacity
          onPress={onToggleVisibility}
          style={styles.passwordVisibility}
          activeOpacity={0.7}
        >
          <Ionicons
            name={visible ? 'eye-off-outline' : 'eye-outline'}
            size={21}
            color={COLORS.muted}
          />
        </TouchableOpacity>
      </View>
    </View>
  );

  // ==========================================
  // SECTION HEADER
  // ==========================================

  const renderSectionHeader = (icon, title, description) => (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderIcon}>
        <Ionicons
          name={icon}
          size={20}
          color={COLORS.primary}
        />
      </View>

      <View style={styles.sectionHeaderText}>
        <Text style={styles.formSectionTitle}>
          {title}
        </Text>

        {description ? (
          <Text style={styles.formSectionDescription}>
            {description}
          </Text>
        ) : null}
      </View>
    </View>
  );

  // ==========================================
  // PROFILE TAB
  // ==========================================

  const renderProfileTab = () => (
    <View>
      <View style={styles.contentHeading}>
        <Text style={styles.contentTitle}>
          Personal Information
        </Text>

        <Text style={styles.contentSubtitle}>
          Manage your personal details and contact information.
        </Text>
      </View>

      <View style={styles.formSection}>
        {renderSectionHeader(
          'person-outline',
          'Basic Information',
          'Your name and contact details'
        )}

        {renderInput({
          label: 'First Name',
          value: firstName,
          onChangeText: setFirstName,
          placeholder: 'Enter your first name',
          icon: 'person-outline',
        })}

        {renderInput({
          label: 'Last Name',
          value: lastName,
          onChangeText: setLastName,
          placeholder: 'Enter your last name',
          icon: 'person-outline',
        })}

        {renderInput({
          label: 'Email Address',
          value: user?.email || '',
          editable: false,
          placeholder: 'Email address',
          icon: 'mail-outline',
          keyboardType: 'email-address',
          autoCapitalize: 'none',
          helper: 'Your email address cannot be changed here.',
        })}

        {renderInput({
          label: 'Phone Number',
          value: phone,
          onChangeText: setPhone,
          placeholder: 'Enter your phone number',
          icon: 'call-outline',
          keyboardType: 'phone-pad',
        })}
      </View>

      <View style={styles.formSection}>
        {renderSectionHeader(
          'person-circle-outline',
          'Personal Details',
          'Additional information about you'
        )}

        {renderInput({
          label: 'Date of Birth',
          value: formatDate(user?.dateOfBirth || user?.date_of_birth),
          editable: false,
          placeholder: 'Date of birth',
          icon: 'calendar-outline',
        })}

        {renderInput({
          label: 'Gender',
          value: user?.gender
            ? capitalize(user.gender)
            : 'Not provided',
          editable: false,
          placeholder: 'Gender',
          icon: 'transgender-outline',
        })}

        <View style={styles.readOnlyNotice}>
          <Ionicons
            name="information-circle-outline"
            size={17}
            color="#6D88AE"
          />

          <Text style={styles.readOnlyNoticeText}>
            Date of birth and gender are read-only. Contact the
            hospital if these details need correction.
          </Text>
        </View>
      </View>

      <View style={styles.formSection}>
        {renderSectionHeader(
          'location-outline',
          'Address Information',
          'Your residential address'
        )}

        {renderInput({
          label: 'Street Address',
          value: street,
          onChangeText: setStreet,
          placeholder: 'Enter your street address',
          icon: 'home-outline',
        })}

        {renderInput({
          label: 'City',
          value: city,
          onChangeText: setCity,
          placeholder: 'Enter your city',
          icon: 'business-outline',
        })}

        {renderInput({
          label: 'State / Province',
          value: state,
          onChangeText: setState,
          placeholder: 'Enter your state or province',
          icon: 'map-outline',
        })}

        {renderInput({
          label: 'ZIP Code',
          value: zipCode,
          onChangeText: setZipCode,
          placeholder: 'Enter your ZIP code',
          icon: 'mail-outline',
          keyboardType: 'numeric',
        })}
      </View>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          isLoading && styles.disabledButton,
        ]}
        onPress={handleProfileUpdate}
        disabled={isLoading}
        activeOpacity={0.85}
      >
        {isLoading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons
              name="save-outline"
              size={20}
              color="#FFFFFF"
            />

            <Text style={styles.primaryButtonText}>
              Save Profile Changes
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  // ==========================================
  // SECURITY TAB
  // ==========================================

  const renderPasswordTab = () => (
    <View>
      <View style={styles.contentHeading}>
        <Text style={styles.contentTitle}>
          Account Security
        </Text>

        <Text style={styles.contentSubtitle}>
          Protect your account by keeping your password updated.
        </Text>
      </View>

      <View style={styles.securityBanner}>
        <View style={styles.securityBannerIcon}>
          <Ionicons
            name="shield-checkmark"
            size={27}
            color="#159957"
          />
        </View>

        <View style={styles.securityBannerContent}>
          <Text style={styles.securityBannerTitle}>
            Keep Your Account Secure
          </Text>

          <Text style={styles.securityBannerSubtitle}>
            Use a strong password that you do not use on other websites.
          </Text>
        </View>
      </View>

      <View style={styles.formSection}>
        {renderSectionHeader(
          'lock-closed-outline',
          'Change Password',
          'Enter your current and new password'
        )}

        {renderPasswordInput({
          label: 'Current Password',
          value: currentPassword,
          onChangeText: setCurrentPassword,
          placeholder: 'Enter your current password',
          visible: showCurrentPassword,
          onToggleVisibility: () =>
            setShowCurrentPassword(previous => !previous),
        })}

        {renderPasswordInput({
          label: 'New Password',
          value: newPassword,
          onChangeText: setNewPassword,
          placeholder: 'Enter your new password',
          visible: showNewPassword,
          onToggleVisibility: () =>
            setShowNewPassword(previous => !previous),
        })}

        <View style={styles.passwordRequirements}>
          <View style={styles.passwordRequirementRow}>
            <Ionicons
              name={
                newPassword.length >= 6
                  ? 'checkmark-circle'
                  : 'ellipse-outline'
              }
              size={16}
              color={
                newPassword.length >= 6
                  ? COLORS.success
                  : COLORS.muted
              }
            />

            <Text style={styles.passwordRequirementText}>
              At least 6 characters
            </Text>
          </View>

          <View style={styles.passwordRequirementRow}>
            <Ionicons
              name={
                newPassword.length > 0 &&
                newPassword !== currentPassword
                  ? 'checkmark-circle'
                  : 'ellipse-outline'
              }
              size={16}
              color={
                newPassword.length > 0 &&
                newPassword !== currentPassword
                  ? COLORS.success
                  : COLORS.muted
              }
            />

            <Text style={styles.passwordRequirementText}>
              Different from your current password
            </Text>
          </View>
        </View>

        {renderPasswordInput({
          label: 'Confirm New Password',
          value: confirmPassword,
          onChangeText: setConfirmPassword,
          placeholder: 'Confirm your new password',
          visible: showConfirmPassword,
          onToggleVisibility: () =>
            setShowConfirmPassword(previous => !previous),
        })}

        {confirmPassword.length > 0 && (
          <View style={styles.passwordMatch}>
            <Ionicons
              name={
                newPassword === confirmPassword
                  ? 'checkmark-circle'
                  : 'close-circle'
              }
              size={16}
              color={
                newPassword === confirmPassword
                  ? COLORS.success
                  : COLORS.danger
              }
            />

            <Text
              style={[
                styles.passwordMatchText,
                {
                  color:
                    newPassword === confirmPassword
                      ? COLORS.success
                      : COLORS.danger,
                },
              ]}
            >
              {newPassword === confirmPassword
                ? 'Passwords match'
                : 'Passwords do not match'}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.securityNotice}>
        <Ionicons
          name="information-circle-outline"
          size={20}
          color={COLORS.primary}
        />

        <Text style={styles.securityNoticeText}>
          Never share your password with anyone, including people
          claiming to represent the hospital.
        </Text>
      </View>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          isLoading && styles.disabledButton,
        ]}
        onPress={handlePasswordChange}
        disabled={isLoading}
        activeOpacity={0.85}
      >
        {isLoading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons
              name="key-outline"
              size={20}
              color="#FFFFFF"
            />

            <Text style={styles.primaryButtonText}>
              Update Password
            </Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  // ==========================================
  // LOADING
  // ==========================================

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text style={styles.loadingText}>
          Loading your profile...
        </Text>
      </View>
    );
  }

  // ==========================================
  // MAIN SCREEN
  // ==========================================

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="dark-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.pageHeading}>
          <View>
            <Text style={styles.pageTitle}>
              My Profile
            </Text>

            <Text style={styles.pageSubtitle}>
              Manage your account and personal information.
            </Text>
          </View>

          <View style={styles.pageHeadingIcon}>
            <Ionicons
              name="person-circle-outline"
              size={25}
              color={COLORS.primary}
            />
          </View>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.profileCardTop}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarText}>
                {getInitials()}
              </Text>

              <View style={styles.avatarBadge}>
                <Ionicons
                  name="checkmark"
                  size={12}
                  color="#FFFFFF"
                />
              </View>
            </View>

            <View style={styles.profileHeaderInfo}>
              <Text
                style={styles.profileName}
                numberOfLines={2}
              >
                {getFullName()}
              </Text>

              <View style={styles.patientBadge}>
                <Ionicons
                  name="person-outline"
                  size={12}
                  color={COLORS.primary}
                />

                <Text style={styles.patientBadgeText}>
                  {getRole()}
                </Text>
              </View>

              <Text
                style={styles.profileEmail}
                numberOfLines={1}
              >
                {user.email || 'No email provided'}
              </Text>
            </View>
          </View>

          <View style={styles.profileCardDivider} />

          <View style={styles.profileCardFooter}>
            <View style={styles.accountInfo}>
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color={COLORS.success}
              />

              <Text style={styles.accountInfoText}>
                Account Information
              </Text>
            </View>

            <View style={styles.accountStatus}>
              <View style={styles.statusDot} />

              <Text style={styles.accountStatusText}>
                Active
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === 'profile' && styles.activeTabButton,
            ]}
            onPress={() => setActiveTab('profile')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="person-outline"
              size={19}
              color={
                activeTab === 'profile'
                  ? COLORS.primary
                  : COLORS.muted
              }
            />

            <Text
              style={[
                styles.tabText,
                activeTab === 'profile' && styles.activeTabText,
              ]}
            >
              Personal Profile
            </Text>

            {activeTab === 'profile' && (
              <View style={styles.activeTabIndicator} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === 'password' && styles.activeTabButton,
            ]}
            onPress={() => setActiveTab('password')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="lock-closed-outline"
              size={19}
              color={
                activeTab === 'password'
                  ? COLORS.primary
                  : COLORS.muted
              }
            />

            <Text
              style={[
                styles.tabText,
                activeTab === 'password' && styles.activeTabText,
              ]}
            >
              Security
            </Text>

            {activeTab === 'password' && (
              <View style={styles.activeTabIndicator} />
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.contentCard}>
          {activeTab === 'profile'
            ? renderProfileTab()
            : renderPasswordTab()}
        </View>

        {/* LOGOUT BUTTON */}

        <TouchableOpacity
          style={[
            styles.logoutButton,
            isLoggingOut && styles.disabledButton,
          ]}
          onPress={handleLogout}
          disabled={isLoggingOut}
          activeOpacity={0.85}
        >
          {isLoggingOut ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons
                name="log-out-outline"
                size={20}
                color="#FFFFFF"
              />

              <Text style={styles.logoutButtonText}>
                Log Out
              </Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.footer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={15}
            color="#91A1B8"
          />

          <Text style={styles.footerText}>
            Your personal information is handled securely.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    padding: 18,
    paddingBottom: 40,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    marginTop: 12,
    color: COLORS.muted,
    fontSize: 14,
  },

  pageHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 19,
  },

  pageTitle: {
    color: COLORS.text,
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.6,
  },

  pageSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 5,
    lineHeight: 18,
  },

  pageHeadingIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 21,
    padding: 19,
    marginBottom: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: '#91A9CD',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 9,
  },

  profileCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  avatarContainer: {
    width: 76,
    height: 76,
    borderRadius: 23,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    position: 'relative',
  },

  avatarText: {
    fontSize: 27,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1,
  },

  avatarBadge: {
    position: 'absolute',
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: COLORS.success,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    right: -4,
    bottom: -3,
    justifyContent: 'center',
    alignItems: 'center',
  },

  profileHeaderInfo: {
    flex: 1,
  },

  profileName: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 7,
  },

  patientBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 5,
    marginBottom: 7,
  },

  patientBadgeText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
  },

  profileEmail: {
    color: COLORS.muted,
    fontSize: 11,
  },

  profileCardDivider: {
    height: 1,
    backgroundColor: '#EDF1F8',
    marginVertical: 17,
  },

  profileCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  accountInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  accountInfoText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },

  accountStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },

  accountStatusText: {
    color: COLORS.success,
    fontSize: 10,
    fontWeight: '800',
  },

  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E8EFFA',
    borderRadius: 15,
    padding: 5,
    marginBottom: 17,
  },

  tabButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 11,
    gap: 7,
    position: 'relative',
  },

  activeTabButton: {
    backgroundColor: '#FFFFFF',
    elevation: 2,
    shadowColor: '#91A9CD',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 4,
  },

  tabText: {
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: '600',
  },

  activeTabText: {
    color: COLORS.primary,
    fontWeight: '800',
  },

  activeTabIndicator: {
    position: 'absolute',
    bottom: 3,
    width: 20,
    height: 3,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },

  contentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: '#91A9CD',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
  },

  contentHeading: {
    marginBottom: 21,
  },

  contentTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
  },

  contentSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
  },

  formSection: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 16,
    padding: 15,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: '#EAF0F9',
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },

  sectionHeaderIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
  },

  sectionHeaderText: {
    flex: 1,
  },

  formSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#21436F',
  },

  formSectionDescription: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 3,
  },

  inputGroup: {
    marginBottom: 16,
  },

  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },

  inputContainer: {
    minHeight: 51,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE6F5',
    borderRadius: 12,
    paddingHorizontal: 11,
  },

  inputIconContainer: {
    width: 31,
    height: 31,
    borderRadius: 9,
    backgroundColor: '#F0F5FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },

  input: {
    flex: 1,
    minHeight: 49,
    color: COLORS.text,
    fontSize: 13,
    paddingVertical: 9,
  },

  readOnlyInput: {
    backgroundColor: '#EDF2FA',
    borderColor: '#E2E8F0',
  },

  readOnlyInputText: {
    color: '#8293AD',
  },

  inputHelper: {
    color: '#91A1B8',
    fontSize: 10,
    marginTop: 6,
    lineHeight: 15,
  },

  passwordVisibility: {
    padding: 8,
    marginLeft: 5,
  },

  readOnlyNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EDF4FF',
    borderRadius: 11,
    padding: 11,
    gap: 8,
  },

  readOnlyNoticeText: {
    flex: 1,
    color: '#627C9F',
    fontSize: 10,
    lineHeight: 16,
  },

  primaryButton: {
    minHeight: 53,
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 9,
    marginTop: 2,
    elevation: 3,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.20,
    shadowRadius: 5,
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  disabledButton: {
    opacity: 0.65,
  },

  securityBanner: {
    backgroundColor: '#EAF8F0',
    borderRadius: 15,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#D7F0E1',
  },

  securityBannerIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: '#D8F3E3',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  securityBannerContent: {
    flex: 1,
  },

  securityBannerTitle: {
    color: '#176B48',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 4,
  },

  securityBannerSubtitle: {
    color: '#5C8B76',
    fontSize: 10,
    lineHeight: 16,
  },

  passwordRequirements: {
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    padding: 12,
    marginTop: -5,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 9,
  },

  passwordRequirementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  passwordRequirementText: {
    color: COLORS.textSecondary,
    fontSize: 10,
  },

  passwordMatch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: -7,
    marginBottom: 13,
  },

  passwordMatchText: {
    fontSize: 11,
    fontWeight: '700',
  },

  securityNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 13,
    marginBottom: 17,
    gap: 9,
  },

  securityNoticeText: {
    flex: 1,
    color: '#58749B',
    fontSize: 11,
    lineHeight: 18,
  },

  // Logout

  logoutButton: {
    minHeight: 53,
    backgroundColor: COLORS.danger,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 9,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#C81E1E',
  },

  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    marginTop: 21,
  },

  footerText: {
    color: '#91A1B8',
    fontSize: 10,
  },
});

export default ProfileScreen;
