
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Share,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { healthCardsAPI } from '../services/api';

const COLORS = {
  primary: '#286DF6',
  primaryDark: '#174FC2',
  background: '#F3F7FD',
  surface: '#FFFFFF',
  text: '#16346B',
  secondary: '#5F7FB3',
  muted: '#8A9BB8',
  border: '#E3EBF7',
  green: '#16A36A',
  greenLight: '#E8F8F0',
  red: '#DC4545',
  redLight: '#FFF0F0',
  yellow: '#D89518',
  yellowLight: '#FFF7E5',
  purple: '#7655C8',
  purpleLight: '#F2EDFF',
};

const INITIAL_FORM = {
  bloodType: '',
  allergies: '',
  emergencyContact: {
    name: '',
    phone: '',
    relationship: '',
  },
};

const BLOOD_TYPES = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

const getResponseData = (response) => {
  return response?.data?.data || response?.data || {};
};

const getStatusColor = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'active':
    case 'approved':
      return COLORS.green;
    case 'expired':
    case 'rejected':
      return COLORS.red;
    case 'blocked':
    case 'pending':
      return COLORS.yellow;
    default:
      return COLORS.muted;
  }
};

const getStatusBackground = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'active':
    case 'approved':
      return COLORS.greenLight;
    case 'expired':
    case 'rejected':
      return COLORS.redLight;
    case 'blocked':
    case 'pending':
      return COLORS.yellowLight;
    default:
      return '#F0F3F8';
  }
};

const formatDate = (dateString) => {
  if (!dateString) return 'Not available';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Not available';
  }

  return date.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const getDaysUntilExpiry = (expiryDate) => {
  if (!expiryDate) return null;

  const expiry = new Date(expiryDate);
  if (Number.isNaN(expiry.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  expiry.setHours(0, 0, 0, 0);

  return Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
};

const PatientHealthCard = () => {
  const { user } = useAuth();

  const [healthCard, setHealthCard] = useState(null);
  const [request, setRequest] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [screenError, setScreenError] = useState('');

  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [selectedBloodType, setSelectedBloodType] = useState('');

  const loadHealthCardData = useCallback(async (isRefresh = false) => {
    if (!user?._id) {
      setLoading(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setScreenError('');

    const [cardResult, requestResult] = await Promise.allSettled([
      healthCardsAPI.getByPatient(user._id),
      healthCardsAPI.getMyRequest(),
    ]);

    if (cardResult.status === 'fulfilled') {
      const data = getResponseData(cardResult.value);
      setHealthCard(data.healthCard || null);
    } else {
      const status = cardResult.reason?.response?.status;

      if (status === 404) {
        setHealthCard(null);
      } else {
        setHealthCard(null);
        setScreenError(
          cardResult.reason?.response?.data?.message ||
          'Unable to load your health card.'
        );
      }
    }

    if (requestResult.status === 'fulfilled') {
      const data = getResponseData(requestResult.value);
      setRequest(data.request || null);
    } else {
      const status = requestResult.reason?.response?.status;

      if (status === 404) {
        setRequest(null);
      } else {
        setRequest(null);
      }
    }

    setLoading(false);
    setRefreshing(false);
  }, [user?._id]);

  useEffect(() => {
    loadHealthCardData();
  }, [loadHealthCardData]);

  const resetForm = () => {
    setFormData({
      ...INITIAL_FORM,
      emergencyContact: { ...INITIAL_FORM.emergencyContact },
    });
    setSelectedBloodType('');
  };

  const closeRequestModal = () => {
    if (submitting) return;

    setShowRequestModal(false);
    resetForm();
  };

  const updateFormField = (field, value) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateEmergencyContact = (field, value) => {
    setFormData((previous) => ({
      ...previous,
      emergencyContact: {
        ...previous.emergencyContact,
        [field]: value,
      },
    }));
  };

  const handleSubmitRequest = async () => {
    if (!selectedBloodType) {
      Alert.alert('Blood Type Required', 'Please select your blood type.');
      return;
    }

    if (
      formData.emergencyContact.phone.trim() &&
      !/^[+0-9()\-\s]{7,20}$/.test(formData.emergencyContact.phone.trim())
    ) {
      Alert.alert(
        'Invalid Phone Number',
        'Please enter a valid emergency contact phone number.'
      );
      return;
    }

    const submitData = {
      bloodType: selectedBloodType,
      allergies: formData.allergies
        ? formData.allergies
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : [],
      emergencyContact: {
        name: formData.emergencyContact.name.trim(),
        phone: formData.emergencyContact.phone.trim(),
        relationship: formData.emergencyContact.relationship.trim(),
      },
    };

    try {
      setSubmitting(true);

      await healthCardsAPI.createRequest(submitData);

      setShowRequestModal(false);
      resetForm();

      await loadHealthCardData(true);

      Alert.alert(
        'Request Submitted',
        'Your health card request has been submitted successfully.'
      );
    } catch (error) {
      Alert.alert(
        'Submission Failed',
        error?.response?.data?.message ||
          'Unable to submit your health card request. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareCard = async () => {
    if (!healthCard) return;

    const cardNumber =
      healthCard.cardNumber ||
      (healthCard._id ? `HC-${healthCard._id.slice(-8).toUpperCase()}` : 'Not available');

    const shareMessage = [
      'MY DIGITAL HEALTH CARD',
      '',
      `Patient: ${healthCard.patientName || user?.fullName || 'Patient'}`,
      `Card Number: ${cardNumber}`,
      `Status: ${(healthCard.status || 'Unknown').toUpperCase()}`,
      `Blood Type: ${healthCard.bloodType || 'Not specified'}`,
      `Issue Date: ${formatDate(healthCard.issueDate)}`,
      `Expiry Date: ${formatDate(healthCard.expiryDate)}`,
      '',
      'Please verify this information with the issuing healthcare facility.',
    ].join('\n');

    try {
      await Share.share({
        message: shareMessage,
        title: 'My Digital Health Card',
      });
    } catch (error) {
      Alert.alert('Sharing Error', 'Unable to open the sharing options.');
    }
  };

  const getCardNumber = () => {
    if (healthCard?.cardNumber) return healthCard.cardNumber;

    if (healthCard?._id) {
      return `HC-${healthCard._id.slice(-8).toUpperCase()}`;
    }

    return 'Not available';
  };

  const renderStatusBadge = (status) => {
    const normalizedStatus = String(status || 'unknown').toUpperCase();

    return (
      <View
        style={[
          styles.statusBadge,
          { backgroundColor: getStatusBackground(status) },
        ]}
      >
        <View
          style={[
            styles.statusDot,
            { backgroundColor: getStatusColor(status) },
          ]}
        />
        <Text
          style={[
            styles.statusText,
            { color: getStatusColor(status) },
          ]}
        >
          {normalizedStatus}
        </Text>
      </View>
    );
  };

  const renderSectionHeader = (icon, title, color = COLORS.primary) => (
    <View style={styles.sectionHeader}>
      <View
        style={[
          styles.sectionIcon,
          { backgroundColor: `${color}15` },
        ]}
      >
        <Ionicons name={icon} size={19} color={color} />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );

  const renderInformationRow = (label, value, icon) => (
    <View style={styles.informationRow}>
      <View style={styles.informationLabelContainer}>
        {icon ? (
          <Ionicons
            name={icon}
            size={16}
            color={COLORS.secondary}
            style={styles.informationIcon}
          />
        ) : null}
        <Text style={styles.informationLabel}>{label}</Text>
      </View>

      <Text style={styles.informationValue}>
        {value || 'Not provided'}
      </Text>
    </View>
  );

  const renderHealthCard = () => {
    const daysUntilExpiry = getDaysUntilExpiry(healthCard?.expiryDate);

    return (
      <>
        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={handleShareCard}
            activeOpacity={0.8}
          >
            <Ionicons name="share-social-outline" size={19} color={COLORS.primary} />
            <Text style={styles.actionButtonText}>Share Card</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionButton, styles.detailsAction]}
            onPress={() => setShowDetailsModal(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="eye-outline" size={19} color="#FFFFFF" />
            <Text style={styles.detailsActionText}>View Details</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          activeOpacity={0.95}
          onPress={() => setShowDetailsModal(true)}
          style={styles.digitalCard}
        >
          <View style={styles.cardDecorationOne} />
          <View style={styles.cardDecorationTwo} />

          <View style={styles.cardTop}>
            <View style={styles.cardBrand}>
              <View style={styles.cardLogo}>
                <Ionicons name="medical" size={24} color="#FFFFFF" />
              </View>

              <View>
                <Text style={styles.cardBrandTitle}>HEALTH CARD</Text>
                <Text style={styles.cardBrandSubtitle}>DIGITAL MEDICAL ID</Text>
              </View>
            </View>

            <View style={styles.cardStatus}>
              <View
                style={[
                  styles.cardStatusDot,
                  {
                    backgroundColor:
                      healthCard.status === 'active'
                        ? '#75F0B0'
                        : '#FFD27A',
                  },
                ]}
              />
              <Text style={styles.cardStatusText}>
                {(healthCard.status || 'UNKNOWN').toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={styles.cardNumberContainer}>
            <Text style={styles.cardLabel}>CARD NUMBER</Text>
            <Text style={styles.cardNumber}>{getCardNumber()}</Text>
          </View>

          <View style={styles.cardBottom}>
            <View style={styles.cardPatient}>
              <Text style={styles.cardLabel}>CARD HOLDER</Text>
              <Text style={styles.cardPatientName} numberOfLines={1}>
                {healthCard.patientName || user?.fullName || 'Patient'}
              </Text>
            </View>

            <View style={styles.cardExpiry}>
              <Text style={styles.cardLabel}>VALID UNTIL</Text>
              <Text style={styles.cardExpiryValue}>
                {healthCard.expiryDate
                  ? new Date(healthCard.expiryDate).toLocaleDateString('en-PH', {
                      month: '2-digit',
                      year: '2-digit',
                    })
                  : 'N/A'}
              </Text>
            </View>
          </View>

          <View style={styles.cardFooter}>
            <Ionicons name="shield-checkmark-outline" size={15} color="#C8DDFE" />
            <Text style={styles.cardFooterText}>
              Official Digital Medical Identification
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#C8DDFE" />
          </View>
        </TouchableOpacity>

        {healthCard.status === 'expired' && (
          <View style={styles.warningBanner}>
            <Ionicons name="alert-circle" size={21} color={COLORS.red} />
            <View style={styles.warningContent}>
              <Text style={styles.warningTitle}>Health Card Expired</Text>
              <Text style={styles.warningText}>
                Your health card has expired. Please contact the administration
                for assistance.
              </Text>
            </View>
          </View>
        )}

        {healthCard.status === 'blocked' && (
          <View style={styles.warningBanner}>
            <Ionicons name="lock-closed" size={21} color={COLORS.yellow} />
            <View style={styles.warningContent}>
              <Text style={styles.warningTitle}>Health Card Blocked</Text>
              <Text style={styles.warningText}>
                Your health card is currently blocked. Please contact the
                administration.
              </Text>
            </View>
          </View>
        )}

        {daysUntilExpiry !== null &&
          daysUntilExpiry > 0 &&
          daysUntilExpiry <= 30 &&
          healthCard.status === 'active' && (
            <View style={styles.expiryBanner}>
              <Ionicons name="time-outline" size={21} color={COLORS.yellow} />
              <Text style={styles.expiryText}>
                Your health card expires in {daysUntilExpiry} day
                {daysUntilExpiry === 1 ? '' : 's'}.
              </Text>
            </View>
          )}

        <View style={styles.detailsGrid}>
          <View style={styles.informationCard}>
            {renderSectionHeader('person-outline', 'Patient Information')}

            {renderInformationRow(
              'Full Name',
              healthCard.patientName || user?.fullName,
              'person-outline'
            )}

            {renderInformationRow(
              'Email Address',
              healthCard.patientEmail || user?.email,
              'mail-outline'
            )}

            {renderInformationRow(
              'Phone Number',
              healthCard.patientPhone || user?.phone || user?.phoneNumber,
              'call-outline'
            )}
          </View>

          <View style={styles.informationCard}>
            {renderSectionHeader('heart-outline', 'Medical Information', COLORS.red)}

            {renderInformationRow(
              'Blood Type',
              healthCard.bloodType,
              'water-outline'
            )}

            <View style={styles.allergiesContainer}>
              <Text style={styles.informationLabel}>Known Allergies</Text>

              {Array.isArray(healthCard.allergies) &&
              healthCard.allergies.length > 0 ? (
                <View style={styles.allergyList}>
                  {healthCard.allergies.map((allergy, index) => (
                    <View key={`${allergy}-${index}`} style={styles.allergyBadge}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={13}
                        color={COLORS.red}
                      />
                      <Text style={styles.allergyText}>{allergy}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.emptyInformation}>
                  No allergies recorded
                </Text>
              )}
            </View>
          </View>

          <View style={styles.informationCard}>
            {renderSectionHeader('calendar-outline', 'Card Validity')}

            {renderInformationRow(
              'Issue Date',
              formatDate(healthCard.issueDate),
              'calendar-outline'
            )}

            {renderInformationRow(
              'Expiry Date',
              formatDate(healthCard.expiryDate),
              'time-outline'
            )}

            {renderInformationRow(
              'Card Status',
              healthCard.status?.toUpperCase(),
              'shield-checkmark-outline'
            )}
          </View>

          {healthCard.emergencyContact?.name ? (
            <View style={styles.informationCard}>
              {renderSectionHeader(
                'call-outline',
                'Emergency Contact',
                COLORS.purple
              )}

              {renderInformationRow(
                'Contact Name',
                healthCard.emergencyContact.name,
                'person-outline'
              )}

              {renderInformationRow(
                'Phone Number',
                healthCard.emergencyContact.phone,
                'call-outline'
              )}

              {renderInformationRow(
                'Relationship',
                healthCard.emergencyContact.relationship,
                'people-outline'
              )}
            </View>
          ) : null}
        </View>
      </>
    );
  };

  const renderRequestStatus = () => {
    if (!request) return null;

    const status = request.status || 'pending';

    return (
      <View style={styles.requestStatusCard}>
        <View style={styles.requestStatusHeader}>
          <View style={styles.requestStatusTitleContainer}>
            <View
              style={[
                styles.requestStatusIcon,
                { backgroundColor: getStatusBackground(status) },
              ]}
            >
              <Ionicons
                name={
                  status === 'approved'
                    ? 'checkmark-circle'
                    : status === 'rejected'
                    ? 'close-circle'
                    : 'time'
                }
                size={25}
                color={getStatusColor(status)}
              />
            </View>

            <View>
              <Text style={styles.requestStatusTitle}>Request Status</Text>
              <Text style={styles.requestStatusSubtitle}>
                Submitted {formatDate(request.createdAt)}
              </Text>
            </View>
          </View>

          {renderStatusBadge(status)}
        </View>

        {status === 'pending' && (
          <View style={styles.requestMessagePending}>
            <Ionicons name="time-outline" size={19} color={COLORS.yellow} />
            <Text style={styles.requestMessagePendingText}>
              Your request is being reviewed by the administration team. You
              will be notified once it has been processed.
            </Text>
          </View>
        )}

        {status === 'approved' && (
          <View style={styles.requestMessageApproved}>
            <Ionicons
              name="checkmark-circle-outline"
              size={19}
              color={COLORS.green}
            />
            <Text style={styles.requestMessageApprovedText}>
              Your request has been approved. Your health card is ready to use.
            </Text>
          </View>
        )}

        {status === 'rejected' && (
          <View style={styles.requestMessageRejected}>
            <Ionicons name="alert-circle-outline" size={19} color={COLORS.red} />
            <View style={{ flex: 1 }}>
              <Text style={styles.requestMessageRejectedTitle}>
                Your request was not approved.
              </Text>

              {request.rejectionReason ? (
                <Text style={styles.requestMessageRejectedText}>
                  Reason: {request.rejectionReason}
                </Text>
              ) : (
                <Text style={styles.requestMessageRejectedText}>
                  You may submit a new request.
                </Text>
              )}
            </View>
          </View>
        )}

        {status === 'rejected' && (
          <TouchableOpacity
            style={styles.newRequestButton}
            onPress={() => setShowRequestModal(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="add-circle-outline" size={19} color="#FFFFFF" />
            <Text style={styles.newRequestButtonText}>
              Submit New Request
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderNoCard = () => {
    const hasPendingRequest = request?.status === 'pending';
    const hasApprovedRequest = request?.status === 'approved';

    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconContainer}>
          <Ionicons name="card-outline" size={48} color={COLORS.primary} />
        </View>

        <Text style={styles.emptyTitle}>No Health Card Found</Text>

        <Text style={styles.emptyDescription}>
          You don't have a health card yet. Submit a request to receive your
          digital medical identification.
        </Text>

        {!hasPendingRequest && !hasApprovedRequest && (
          <TouchableOpacity
            style={styles.requestButton}
            onPress={() => setShowRequestModal(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="add-circle-outline" size={21} color="#FFFFFF" />
            <Text style={styles.requestButtonText}>Request Health Card</Text>
          </TouchableOpacity>
        )}

        {hasPendingRequest && (
          <View style={styles.pendingNotice}>
            <Ionicons name="hourglass-outline" size={19} color={COLORS.yellow} />
            <Text style={styles.pendingNoticeText}>
              Your health card request is awaiting approval.
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderRequestModal = () => (
    <Modal
      visible={showRequestModal}
      transparent
      animationType="slide"
      onRequestClose={closeRequestModal}
      statusBarTranslucent
    >
      <View style={styles.modalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalKeyboardContainer}
        >
          <View style={styles.requestModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <View style={styles.modalTitleIcon}>
                  <Ionicons
                    name="card-outline"
                    size={23}
                    color={COLORS.primary}
                  />
                </View>

                <View>
                  <Text style={styles.modalTitle}>Request Health Card</Text>
                  <Text style={styles.modalSubtitle}>
                    Complete your medical information
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={closeRequestModal}
                disabled={submitting}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={COLORS.secondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.modalContent}
            >
              <View style={styles.formSection}>
                <View style={styles.formSectionHeader}>
                  <Ionicons name="heart-outline" size={20} color={COLORS.red} />
                  <Text style={styles.formSectionTitle}>Blood Type</Text>
                </View>

                <Text style={styles.inputLabel}>Select your blood type *</Text>

                <View style={styles.bloodTypeGrid}>
                  {BLOOD_TYPES.map((bloodType) => {
                    const selected = selectedBloodType === bloodType;

                    return (
                      <TouchableOpacity
                        key={bloodType}
                        onPress={() => setSelectedBloodType(bloodType)}
                        style={[
                          styles.bloodTypeButton,
                          selected && styles.bloodTypeButtonSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.bloodTypeText,
                            selected && styles.bloodTypeTextSelected,
                          ]}
                        >
                          {bloodType}
                        </Text>

                        {selected && (
                          <Ionicons
                            name="checkmark-circle"
                            size={16}
                            color="#FFFFFF"
                            style={styles.bloodTypeCheck}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.formSection}>
                <View style={styles.formSectionHeader}>
                  <Ionicons
                    name="warning-outline"
                    size={20}
                    color={COLORS.yellow}
                  />
                  <Text style={styles.formSectionTitle}>Known Allergies</Text>
                </View>

                <Text style={styles.inputLabel}>Allergies</Text>

                <TextInput
                  style={[styles.textInput, styles.multilineInput]}
                  value={formData.allergies}
                  onChangeText={(value) => updateFormField('allergies', value)}
                  placeholder="e.g. Penicillin, Peanuts, Latex"
                  placeholderTextColor={COLORS.muted}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />

                <Text style={styles.inputHint}>
                  Separate multiple allergies with commas. Leave blank if you
                  have no known allergies.
                </Text>
              </View>

              <View style={styles.formSection}>
                <View style={styles.formSectionHeader}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={20}
                    color={COLORS.primary}
                  />
                  <Text style={styles.formSectionTitle}>Emergency Contact</Text>
                </View>

                <Text style={styles.inputLabel}>Contact Name</Text>
                <View style={styles.inputWithIcon}>
                  <Ionicons
                    name="person-outline"
                    size={19}
                    color={COLORS.muted}
                  />
                  <TextInput
                    style={styles.iconTextInput}
                    value={formData.emergencyContact.name}
                    onChangeText={(value) =>
                      updateEmergencyContact('name', value)
                    }
                    placeholder="Full name"
                    placeholderTextColor={COLORS.muted}
                  />
                </View>

                <Text style={styles.inputLabel}>Phone Number</Text>
                <View style={styles.inputWithIcon}>
                  <Ionicons
                    name="call-outline"
                    size={19}
                    color={COLORS.muted}
                  />
                  <TextInput
                    style={styles.iconTextInput}
                    value={formData.emergencyContact.phone}
                    onChangeText={(value) =>
                      updateEmergencyContact('phone', value)
                    }
                    placeholder="Emergency contact phone number"
                    placeholderTextColor={COLORS.muted}
                    keyboardType="phone-pad"
                  />
                </View>

                <Text style={styles.inputLabel}>Relationship</Text>
                <View style={styles.inputWithIcon}>
                  <Ionicons
                    name="people-outline"
                    size={19}
                    color={COLORS.muted}
                  />
                  <TextInput
                    style={styles.iconTextInput}
                    value={formData.emergencyContact.relationship}
                    onChangeText={(value) =>
                      updateEmergencyContact('relationship', value)
                    }
                    placeholder="e.g. Parent, Spouse, Sibling"
                    placeholderTextColor={COLORS.muted}
                  />
                </View>
              </View>

              <View style={styles.importantNotice}>
                <Ionicons
                  name="information-circle-outline"
                  size={22}
                  color={COLORS.primary}
                />

                <View style={{ flex: 1 }}>
                  <Text style={styles.importantNoticeTitle}>
                    Important Information
                  </Text>
                  <Text style={styles.importantNoticeText}>
                    Your information will be submitted to the administration
                    team for review. Make sure your medical information is
                    accurate.
                  </Text>
                </View>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={closeRequestModal}
                  disabled={submitting}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.submitButton,
                    submitting && styles.disabledButton,
                  ]}
                  onPress={handleSubmitRequest}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons
                        name="send-outline"
                        size={18}
                        color="#FFFFFF"
                      />
                      <Text style={styles.submitButtonText}>
                        Submit Request
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );

  const renderDetailsModal = () => {
    if (!healthCard) return null;

    return (
      <Modal
        visible={showDetailsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDetailsModal(false)}
        statusBarTranslucent
      >
        <View style={styles.modalOverlay}>
          <View style={styles.detailsModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <View style={styles.modalTitleIcon}>
                  <Ionicons
                    name="medical-outline"
                    size={23}
                    color={COLORS.primary}
                  />
                </View>

                <View>
                  <Text style={styles.modalTitle}>Health Card Details</Text>
                  <Text style={styles.modalSubtitle}>
                    Your digital medical identity
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setShowDetailsModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={COLORS.secondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.detailsModalContent}
            >
              <View style={styles.detailNumberCard}>
                <Ionicons name="card-outline" size={30} color="#FFFFFF" />
                <Text style={styles.detailNumberLabel}>CARD NUMBER</Text>
                <Text style={styles.detailNumberValue}>{getCardNumber()}</Text>
                {renderStatusBadge(healthCard.status)}
              </View>

              <View style={styles.informationCard}>
                {renderSectionHeader('person-outline', 'Patient Information')}

                {renderInformationRow(
                  'Full Name',
                  healthCard.patientName || user?.fullName
                )}

                {renderInformationRow(
                  'Email',
                  healthCard.patientEmail || user?.email
                )}

                {renderInformationRow(
                  'Phone',
                  healthCard.patientPhone || user?.phone || user?.phoneNumber
                )}
              </View>

              <View style={styles.informationCard}>
                {renderSectionHeader('heart-outline', 'Medical Information', COLORS.red)}

                {renderInformationRow('Blood Type', healthCard.bloodType)}

                <View style={styles.allergiesContainer}>
                  <Text style={styles.informationLabel}>Known Allergies</Text>

                  {Array.isArray(healthCard.allergies) &&
                  healthCard.allergies.length > 0 ? (
                    <View style={styles.allergyList}>
                      {healthCard.allergies.map((allergy, index) => (
                        <View
                          key={`${allergy}-${index}`}
                          style={styles.allergyBadge}
                        >
                          <Text style={styles.allergyText}>{allergy}</Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.emptyInformation}>
                      No allergies recorded
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.informationCard}>
                {renderSectionHeader('calendar-outline', 'Card Validity')}

                {renderInformationRow(
                  'Issue Date',
                  formatDate(healthCard.issueDate)
                )}

                {renderInformationRow(
                  'Expiry Date',
                  formatDate(healthCard.expiryDate)
                )}
              </View>

              {healthCard.emergencyContact?.name ? (
                <View style={styles.informationCard}>
                  {renderSectionHeader(
                    'call-outline',
                    'Emergency Contact',
                    COLORS.purple
                  )}

                  {renderInformationRow(
                    'Name',
                    healthCard.emergencyContact.name
                  )}

                  {renderInformationRow(
                    'Phone',
                    healthCard.emergencyContact.phone
                  )}

                  {renderInformationRow(
                    'Relationship',
                    healthCard.emergencyContact.relationship
                  )}
                </View>
              ) : null}

              <TouchableOpacity
                style={styles.shareDetailsButton}
                onPress={handleShareCard}
              >
                <Ionicons
                  name="share-social-outline"
                  size={19}
                  color="#FFFFFF"
                />
                <Text style={styles.shareDetailsButtonText}>
                  Share Card Information
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading your health card...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadHealthCardData(true)}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <View style={styles.pageHeader}>
          <View style={styles.pageIcon}>
            <Ionicons name="medkit-outline" size={27} color={COLORS.primary} />
          </View>

          <Text style={styles.pageTitle}>My Health Card</Text>

          <Text style={styles.pageDescription}>
            Your digital medical identity and essential health information.
          </Text>
        </View>

        {screenError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={21} color={COLORS.red} />
            <View style={{ flex: 1 }}>
              <Text style={styles.errorTitle}>Unable to load health card</Text>
              <Text style={styles.errorText}>{screenError}</Text>
              <TouchableOpacity
                onPress={() => loadHealthCardData()}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {healthCard ? renderHealthCard() : renderNoCard()}

        {renderRequestStatus()}

        <View style={styles.privacyNotice}>
          <Ionicons
            name="lock-closed-outline"
            size={17}
            color={COLORS.secondary}
          />
          <Text style={styles.privacyNoticeText}>
            Your health information is private. Only share it with trusted
            healthcare providers.
          </Text>
        </View>
      </ScrollView>

      {renderRequestModal()}
      {renderDetailsModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 35,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 14,
    color: COLORS.secondary,
    fontSize: 14,
    fontWeight: '500',
  },
  pageHeader: {
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 25,
  },
  pageIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: '#E7F0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: COLORS.text,
  },
  pageDescription: {
    fontSize: 14,
    color: COLORS.secondary,
    textAlign: 'center',
    marginTop: 7,
    lineHeight: 21,
    maxWidth: 320,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 15,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E7F0FF',
    borderRadius: 13,
    paddingVertical: 13,
    gap: 8,
  },
  actionButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  detailsAction: {
    backgroundColor: COLORS.primary,
  },
  detailsActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  digitalCard: {
    minHeight: 245,
    backgroundColor: '#1855C8',
    borderRadius: 23,
    padding: 21,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#174FC2',
    shadowOpacity: 0.2,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 7 },
  },
  cardDecorationOne: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255,255,255,0.055)',
    right: -75,
    top: -80,
  },
  cardDecorationTwo: {
    position: 'absolute',
    width: 145,
    height: 145,
    borderRadius: 73,
    backgroundColor: 'rgba(255,255,255,0.055)',
    left: -75,
    bottom: -65,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardLogo: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBrandTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 1,
  },
  cardBrandSubtitle: {
    color: '#C9DBFF',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginTop: 3,
  },
  cardStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
  },
  cardStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  cardStatusText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  cardNumberContainer: {
    marginTop: 28,
    marginBottom: 23,
  },
  cardLabel: {
    color: '#C9DBFF',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.3,
    marginBottom: 8,
  },
  cardNumber: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  cardPatient: {
    flex: 1,
    marginRight: 12,
  },
  cardPatientName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cardExpiry: {
    alignItems: 'flex-end',
  },
  cardExpiryValue: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.17)',
    paddingTop: 12,
    marginTop: 17,
    gap: 7,
  },
  cardFooterText: {
    color: '#D7E5FF',
    fontSize: 10,
    flex: 1,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.redLight,
    padding: 14,
    borderRadius: 14,
    marginTop: 14,
    gap: 10,
  },
  warningContent: {
    flex: 1,
  },
  warningTitle: {
    color: COLORS.red,
    fontWeight: '800',
    fontSize: 14,
    marginBottom: 3,
  },
  warningText: {
    color: '#8D4545',
    fontSize: 12,
    lineHeight: 18,
  },
  expiryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.yellowLight,
    padding: 13,
    borderRadius: 13,
    marginTop: 12,
    gap: 9,
  },
  expiryText: {
    color: '#90600C',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  detailsGrid: {
    marginTop: 19,
    gap: 15,
  },
  informationCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: '#34547D',
    shadowOpacity: 0.04,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    gap: 10,
  },
  sectionIcon: {
    width: 37,
    height: 37,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '800',
  },
  informationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F3F8',
    gap: 12,
  },
  informationLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  informationIcon: {
    marginRight: 7,
  },
  informationLabel: {
    fontSize: 12,
    color: COLORS.secondary,
    fontWeight: '600',
  },
  informationValue: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '700',
    textAlign: 'right',
    flex: 1,
  },
  allergiesContainer: {
    borderTopWidth: 1,
    borderTopColor: '#F0F3F8',
    paddingTop: 12,
  },
  allergyList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 10,
  },
  allergyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.redLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 5,
  },
  allergyText: {
    fontSize: 11,
    color: COLORS.red,
    fontWeight: '700',
  },
  emptyInformation: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
    alignSelf: 'flex-start',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  requestStatusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 19,
    padding: 18,
    marginTop: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: '#34547D',
    shadowOpacity: 0.04,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  requestStatusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  requestStatusTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  requestStatusIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestStatusTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  requestStatusSubtitle: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 4,
  },
  requestMessagePending: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.yellowLight,
    borderRadius: 12,
    padding: 13,
    marginTop: 17,
    gap: 9,
  },
  requestMessagePendingText: {
    color: '#86600E',
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
  requestMessageApproved: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.greenLight,
    borderRadius: 12,
    padding: 13,
    marginTop: 17,
    gap: 9,
  },
  requestMessageApprovedText: {
    color: '#18794E',
    fontSize: 12,
    lineHeight: 18,
    flex: 1,
  },
  requestMessageRejected: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.redLight,
    borderRadius: 12,
    padding: 13,
    marginTop: 17,
    gap: 9,
  },
  requestMessageRejectedTitle: {
    color: COLORS.red,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 5,
  },
  requestMessageRejectedText: {
    color: '#934848',
    fontSize: 12,
    lineHeight: 18,
  },
  newRequestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    padding: 13,
    borderRadius: 12,
    marginTop: 15,
    gap: 8,
  },
  newRequestButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 23,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 8,
  },
  emptyIconContainer: {
    width: 90,
    height: 90,
    borderRadius: 27,
    backgroundColor: '#E7F0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 19,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyDescription: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 22,
  },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 23,
    paddingVertical: 15,
    borderRadius: 13,
    gap: 9,
  },
  requestButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  pendingNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.yellowLight,
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  pendingNoticeText: {
    flex: 1,
    color: '#86600E',
    fontSize: 12,
    fontWeight: '600',
  },
  privacyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
    paddingHorizontal: 10,
    gap: 8,
  },
  privacyNoticeText: {
    color: COLORS.secondary,
    fontSize: 10,
    lineHeight: 16,
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    backgroundColor: COLORS.redLight,
    padding: 15,
    borderRadius: 14,
    gap: 10,
    marginBottom: 15,
  },
  errorTitle: {
    color: COLORS.red,
    fontSize: 13,
    fontWeight: '800',
  },
  errorText: {
    color: '#934848',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  retryButtonText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 12,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(9, 25, 52, 0.62)',
    justifyContent: 'center',
    padding: 13,
  },
  modalKeyboardContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  requestModal: {
    backgroundColor: COLORS.background,
    borderRadius: 23,
    maxHeight: '94%',
    overflow: 'hidden',
  },
  detailsModal: {
    backgroundColor: COLORS.background,
    borderRadius: 23,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 18,
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  modalTitleIcon: {
    width: 43,
    height: 43,
    backgroundColor: '#E7F0FF',
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 3,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F0F3F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  modalContent: {
    padding: 18,
    paddingBottom: 25,
  },
  detailsModalContent: {
    padding: 16,
    paddingBottom: 25,
    gap: 14,
  },
  formSection: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  formSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 16,
  },
  formSectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  inputLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 9,
    marginTop: 5,
  },
  inputHint: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
  },
  textInput: {
    backgroundColor: '#F8FAFE',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: COLORS.text,
    fontSize: 13,
  },
  multilineInput: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  bloodTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  bloodTypeButton: {
    width: '22%',
    minWidth: 58,
    backgroundColor: '#F5F8FD',
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 13,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloodTypeButtonSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  bloodTypeText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  bloodTypeTextSelected: {
    color: '#FFFFFF',
  },
  bloodTypeCheck: {
    position: 'absolute',
    right: 4,
    top: 4,
  },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFE',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    marginBottom: 13,
    minHeight: 48,
    gap: 10,
  },
  iconTextInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    paddingVertical: 11,
  },
  importantNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EAF2FF',
    borderRadius: 14,
    padding: 15,
    gap: 10,
    marginBottom: 18,
  },
  importantNoticeTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 5,
  },
  importantNoticeText: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 18,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 3,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E9EEF6',
    borderRadius: 12,
    paddingVertical: 14,
  },
  cancelButtonText: {
    color: COLORS.secondary,
    fontSize: 13,
    fontWeight: '800',
  },
  submitButton: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  disabledButton: {
    opacity: 0.65,
  },
  detailNumberCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 17,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  detailNumberLabel: {
    color: '#C9DBFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  detailNumberValue: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 5,
  },
  shareDetailsButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    paddingVertical: 15,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 9,
  },
  shareDetailsButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

export default PatientHealthCard;
