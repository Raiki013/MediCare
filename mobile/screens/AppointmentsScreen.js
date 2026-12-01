
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
  StatusBar,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { appointmentsAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

// ==========================================
// STATUS OPTIONS
// ==========================================

const STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Scheduled', value: 'scheduled' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
  { label: 'No Show', value: 'no_show' },
];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const getPersonName = (person, fallback = 'Not available') => {
  if (!person) return fallback;

  if (typeof person === 'string') {
    return person.trim() || fallback;
  }

  if (typeof person !== 'object') {
    return fallback;
  }

  const firstName =
    person.firstName ||
    person.first_name ||
    '';

  const middleName =
    person.middleName ||
    person.middle_name ||
    '';

  const lastName =
    person.lastName ||
    person.last_name ||
    '';

  const fullName = [
    firstName,
    middleName,
    lastName,
  ].filter(Boolean).join(' ').trim();

  return (
    person.fullName ||
    person.full_name ||
    person.name ||
    person.doctorName ||
    person.doctor_name ||
    fullName ||
    person.email ||
    fallback
  );
};

// Correct doctor name formatting.
// Prevents Dr. Doctor and duplicate Dr. prefixes.

const formatDoctorName = (appointment) => {
  const doctor =
    appointment?.doctor ||
    appointment?.doctorId ||
    appointment?.doctor_id ||
    null;

  const name = getPersonName(
    doctor,
    appointment?.doctorName ||
    appointment?.doctor_name ||
    ''
  );

  if (!name || name.toLowerCase() === 'doctor') {
    return 'Doctor not assigned';
  }

  if (/^dr\.?\s*/i.test(name)) {
    return name.replace(/^dr\.?\s*/i, 'Dr. ');
  }

  return `Dr. ${name}`;
};

const formatDate = (dateString) => {
  if (!dateString) return 'Date not available';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return 'Invalid date';

  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const formatShortDate = (dateString) => {
  if (!dateString) return 'Date not available';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return 'Invalid date';

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatTime = (timeString) => {
  if (!timeString) return 'Time not available';

  const value = String(timeString);
  const match = value.match(/^(\d{1,2}):(\d{2})/);

  if (!match) return value;

  let hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? 'PM' : 'AM';

  hours = hours % 12 || 12;

  return `${hours}:${minutes} ${period}`;
};

const formatStatus = (status) => {
  if (!status) return 'Unknown';

  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
};

const formatAppointmentType = (type) => {
  if (!type) return 'Consultation';

  return String(type)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
};

const formatFee = (fee) => {
  if (fee === null || fee === undefined || fee === '') {
    return 'Not specified';
  }

  const amount = Number(fee);

  if (Number.isNaN(amount)) return String(fee);

  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getStatusStyle = (status) => {
  switch (String(status || '').toLowerCase()) {
    case 'scheduled':
      return {
        backgroundColor: '#E7F0FF',
        color: '#2563EB',
        icon: 'calendar-outline',
      };

    case 'confirmed':
      return {
        backgroundColor: '#E5F8EF',
        color: '#159957',
        icon: 'checkmark-circle-outline',
      };

    case 'completed':
      return {
        backgroundColor: '#EDF0F5',
        color: '#64748B',
        icon: 'checkmark-done-outline',
      };

    case 'cancelled':
      return {
        backgroundColor: '#FEECEC',
        color: '#DC2626',
        icon: 'close-circle-outline',
      };

    case 'no_show':
      return {
        backgroundColor: '#FFF5DF',
        color: '#B7791F',
        icon: 'alert-circle-outline',
      };

    default:
      return {
        backgroundColor: '#EDF0F5',
        color: '#64748B',
        icon: 'help-circle-outline',
      };
  }
};

const canCancelAppointment = (appointment) => {
  const status = String(
    appointment?.status || ''
  ).toLowerCase();

  return ['scheduled', 'confirmed'].includes(status);
};

// ==========================================
// MAIN SCREEN
// ==========================================

const AppointmentsScreen = ({ navigation }) => {
  const { isPatient, isDoctor } = useAuth();

  const [appointments, setAppointments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Details modal
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [detailsVisible, setDetailsVisible] = useState(false);

  // Cancellation
  const [cancellingId, setCancellingId] = useState(null);

  // SweetAlert state
  const [sweetAlert, setSweetAlert] = useState({
    visible: false,
    type: 'info',
    title: '',
    message: '',
    confirmText: 'OK',
    cancelText: 'Cancel',
    showCancel: false,
    onConfirm: null,
  });

  // ==========================================
  // SWEET ALERT FUNCTIONS
  // ==========================================

  const showSweetAlert = useCallback((config) => {
    setSweetAlert({
      visible: true,
      type: config.type || 'info',
      title: config.title || '',
      message: config.message || '',
      confirmText: config.confirmText || 'OK',
      cancelText: config.cancelText || 'Cancel',
      showCancel: config.showCancel || false,
      onConfirm: config.onConfirm || null,
    });
  }, []);

  const closeSweetAlert = useCallback(() => {
    setSweetAlert(previous => ({
      ...previous,
      visible: false,
      onConfirm: null,
    }));
  }, []);

  const handleSweetAlertConfirm = useCallback(() => {
    const callback = sweetAlert.onConfirm;

    closeSweetAlert();

    if (callback) {
      setTimeout(() => {
        callback();
      }, 150);
    }
  }, [sweetAlert.onConfirm, closeSweetAlert]);

  // ==========================================
  // FETCH APPOINTMENTS
  // ==========================================

  const fetchAppointments = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    setErrorMessage('');

    try {
      const response = await appointmentsAPI.getAll();
      const data = response?.data;

      const appointmentList =
        data?.data?.appointments ||
        data?.appointments ||
        [];

      setAppointments(
        Array.isArray(appointmentList)
          ? appointmentList
          : []
      );
    } catch (error) {
      console.error('Appointments loading error:', error);

      setErrorMessage(
        error?.response?.data?.message ||
        'Failed to load appointments. Please try again.'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  // ==========================================
  // SEARCH AND FILTER
  // ==========================================

  const filteredAppointments = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return appointments.filter((appointment) => {
      const patientName = getPersonName(
        appointment.patient,
        appointment.patientName || ''
      );

      const doctorName = formatDoctorName(appointment);

      const searchableValues = [
        patientName,
        doctorName,
        appointment.reason,
        appointment.appointmentType,
        appointment.location,
        appointment.room,
        appointment.status,
      ];

      const matchesSearch =
        !search ||
        searchableValues.some(value =>
          String(value || '').toLowerCase().includes(search)
        );

      const matchesStatus =
        !statusFilter ||
        String(appointment.status || '').toLowerCase() === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [appointments, searchTerm, statusFilter]);

  // ==========================================
  // APPOINTMENT ACTIONS
  // ==========================================

  const handleBookAppointment = () => {
    navigation.navigate('Doctors');
  };

  const handleViewDetails = (appointment) => {
    setSelectedAppointment(appointment);
    setDetailsVisible(true);
  };

  const closeDetailsModal = () => {
    setDetailsVisible(false);
    setSelectedAppointment(null);
  };

  // ==========================================
  // CANCEL APPOINTMENT
  // ==========================================

  const handleCancelAppointment = (appointment) => {
    const appointmentId = appointment?._id;

    if (!appointmentId) {
      showSweetAlert({
        type: 'error',
        title: 'Missing Appointment',
        message: 'Appointment ID is missing.',
      });
      return;
    }

    if (!canCancelAppointment(appointment)) {
      showSweetAlert({
        type: 'warning',
        title: 'Cannot Cancel',
        message: 'Only scheduled or confirmed appointments can be cancelled.',
      });
      return;
    }

    if (cancellingId) return;

    const displayDoctorName = formatDoctorName(
      appointment.doctor,
      appointment.doctorName || ''
    );

    showSweetAlert({
      type: 'warning',
      title: 'Cancel Appointment?',
      message: `Are you sure you want to cancel your appointment with ${displayDoctorName}?`,
      confirmText: 'Yes, Cancel',
      cancelText: 'Keep Appointment',
      showCancel: true,

      onConfirm: async () => {
        try {
          setCancellingId(appointmentId);

          await appointmentsAPI.cancel(appointmentId);

          setAppointments(previous =>
            previous.map(item =>
              item._id === appointmentId
                ? {
                    ...item,
                    status: 'cancelled',
                  }
                : item
            )
          );

          setSelectedAppointment(previous =>
            previous?._id === appointmentId
              ? {
                  ...previous,
                  status: 'cancelled',
                }
              : previous
          );

          showSweetAlert({
            type: 'success',
            title: 'Appointment Cancelled!',
            message: 'Your appointment has been successfully cancelled.',
            confirmText: 'Done',
          });
        } catch (error) {
          console.error('Cancel appointment error:', error);

          showSweetAlert({
            type: 'error',
            title: 'Cancellation Failed',
            message:
              error?.response?.data?.message ||
              'Unable to cancel this appointment. Please try again.',
          });
        } finally {
          setCancellingId(null);
        }
      },
    });
  };

  // ==========================================
  // MODAL DETAIL ROW
  // ==========================================

  const DetailRow = ({
    icon,
    label,
    value,
    valueColor = '#415878',
  }) => {
    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {
      return null;
    }

    return (
      <View style={styles.modalDetailRow}>
        <View style={styles.modalDetailIcon}>
          <Ionicons
            name={icon}
            size={19}
            color="#286DF6"
          />
        </View>

        <View style={styles.modalDetailContent}>
          <Text style={styles.modalDetailLabel}>
            {label}
          </Text>

          <Text style={[
            styles.modalDetailValue,
            { color: valueColor },
          ]}>
            {String(value)}
          </Text>
        </View>
      </View>
    );
  };

  // ==========================================
  // APPOINTMENT DETAILS MODAL
  // ==========================================

  const renderDetailsModal = () => {
    if (!selectedAppointment) return null;

    const appointment = selectedAppointment;

    const doctorName = formatDoctorName(appointment);

    const patientName = getPersonName(
      appointment.patient,
      appointment.patientName || 'Patient'
    );

    const statusStyle = getStatusStyle(appointment.status);

    const symptoms = Array.isArray(appointment.symptoms)
      ? appointment.symptoms
      : appointment.symptoms
        ? [appointment.symptoms]
        : [];

    const appointmentDate = formatDate(
      appointment.appointmentDate
    );

    const appointmentTime = [
      formatTime(appointment.startTime),
      formatTime(appointment.endTime),
    ].join(' - ');

    return (
      <Modal
        visible={detailsVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeDetailsModal}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeDetailsModal}
          />

          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalEyebrow}>
                  APPOINTMENT INFORMATION
                </Text>

                <Text style={styles.modalTitle}>
                  Appointment Details
                </Text>
              </View>

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={closeDetailsModal}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="close"
                  size={23}
                  color="#526987"
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalScrollContent}
            >
              <View style={styles.modalStatusCard}>
                <View style={styles.modalStatusIcon}>
                  <Ionicons
                    name="calendar"
                    size={25}
                    color="#286DF6"
                  />
                </View>

                <View style={styles.modalStatusInfo}>
                  <Text style={styles.modalStatusLabel}>
                    Appointment Status
                  </Text>

                  <Text style={styles.modalStatusDate}>
                    {formatShortDate(appointment.appointmentDate)}
                  </Text>
                </View>

                <View style={[
                  styles.statusBadge,
                  { backgroundColor: statusStyle.backgroundColor },
                ]}>
                  <Ionicons
                    name={statusStyle.icon}
                    size={14}
                    color={statusStyle.color}
                  />

                  <Text style={[
                    styles.statusText,
                    { color: statusStyle.color },
                  ]}>
                    {formatStatus(appointment.status)}
                  </Text>
                </View>
              </View>

              <Text style={styles.modalSectionTitle}>
                People
              </Text>

              <View style={styles.modalSection}>
                <DetailRow
                  icon="person-outline"
                  label="Doctor"
                  value={doctorName}
                />

                <View style={styles.modalDivider} />

                <DetailRow
                  icon="person-circle-outline"
                  label="Patient"
                  value={patientName}
                />
              </View>

              <Text style={styles.modalSectionTitle}>
                Appointment Schedule
              </Text>

              <View style={styles.modalSection}>
                <DetailRow
                  icon="calendar-outline"
                  label="Date"
                  value={appointmentDate}
                />

                <View style={styles.modalDivider} />

                <DetailRow
                  icon="time-outline"
                  label="Time"
                  value={appointmentTime}
                />

                <View style={styles.modalDivider} />

                <DetailRow
                  icon="clipboard-outline"
                  label="Appointment Type"
                  value={formatAppointmentType(
                    appointment.appointmentType
                  )}
                />
              </View>

              <Text style={styles.modalSectionTitle}>
                Medical Information
              </Text>

              <View style={styles.modalSection}>
                <DetailRow
                  icon="document-text-outline"
                  label="Reason for Appointment"
                  value={appointment.reason || 'Not provided'}
                />

                {symptoms.length > 0 && (
                  <>
                    <View style={styles.modalDivider} />

                    <View style={styles.modalDetailRow}>
                      <View style={styles.modalDetailIcon}>
                        <Ionicons
                          name="pulse-outline"
                          size={19}
                          color="#286DF6"
                        />
                      </View>

                      <View style={styles.modalDetailContent}>
                        <Text style={styles.modalDetailLabel}>
                          Symptoms
                        </Text>

                        <View style={styles.symptomsContainer}>
                          {symptoms.map((symptom, index) => (
                            <View
                              key={`${symptom}-${index}`}
                              style={styles.symptomChip}
                            >
                              <Text style={styles.symptomText}>
                                {String(symptom)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>
                  </>
                )}
              </View>

              {(appointment.location || appointment.room) && (
                <>
                  <Text style={styles.modalSectionTitle}>
                    Location
                  </Text>

                  <View style={styles.modalSection}>
                    <DetailRow
                      icon="location-outline"
                      label="Clinic / Location"
                      value={appointment.location || 'Not specified'}
                    />

                    {appointment.room ? (
                      <>
                        <View style={styles.modalDivider} />

                        <DetailRow
                          icon="business-outline"
                          label="Room"
                          value={appointment.room}
                        />
                      </>
                    ) : null}
                  </View>
                </>
              )}

              {appointment.consultationFee !== undefined &&
                appointment.consultationFee !== null && (
                  <>
                    <Text style={styles.modalSectionTitle}>
                      Payment Information
                    </Text>

                    <View style={styles.feeCard}>
                      <View style={styles.feeIcon}>
                        <Ionicons
                          name="wallet-outline"
                          size={22}
                          color="#159957"
                        />
                      </View>

                      <View style={styles.feeInfo}>
                        <Text style={styles.feeLabel}>
                          Consultation Fee
                        </Text>

                        <Text style={styles.feeAmount}>
                          {formatFee(appointment.consultationFee)}
                        </Text>
                      </View>
                    </View>
                  </>
                )}

              <View style={[
                styles.checkInCard,
                appointment.checkedIn
                  ? styles.checkedInCard
                  : styles.notCheckedInCard,
              ]}>
                <Ionicons
                  name={
                    appointment.checkedIn
                      ? 'checkmark-circle'
                      : 'information-circle-outline'
                  }
                  size={21}
                  color={
                    appointment.checkedIn
                      ? '#159957'
                      : '#8A9BB5'
                  }
                />

                <Text style={[
                  styles.checkInText,
                  appointment.checkedIn
                    ? styles.checkedInText
                    : styles.notCheckedInText,
                ]}>
                  {appointment.checkedIn
                    ? 'Patient has checked in'
                    : 'Patient has not checked in'}
                </Text>
              </View>

              {appointment._id ? (
                <Text style={styles.appointmentId}>
                  Appointment ID: {appointment._id}
                </Text>
              ) : null}
            </ScrollView>

            <View style={styles.modalFooter}>
              {isPatient && canCancelAppointment(appointment) && (
                <TouchableOpacity
                  style={[
                    styles.modalCancelButton,
                    cancellingId === appointment._id &&
                      styles.cancelAppointmentButtonDisabled,
                  ]}
                  onPress={() => handleCancelAppointment(appointment)}
                  disabled={cancellingId !== null}
                  activeOpacity={0.85}
                >
                  {cancellingId === appointment._id ? (
                    <ActivityIndicator
                      size="small"
                      color="#DC2626"
                    />
                  ) : (
                    <Ionicons
                      name="close-circle-outline"
                      size={18}
                      color="#DC2626"
                    />
                  )}

                  <Text style={styles.modalCancelText}>
                    Cancel Appointment
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.modalDoneButton}
                onPress={closeDetailsModal}
                activeOpacity={0.85}
              >
                <Text style={styles.modalDoneText}>
                  Close Details
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // ==========================================
  // SWEET ALERT MODAL
  // ==========================================

  const renderSweetAlert = () => {
    const alertStyles = {
      success: {
        icon: 'checkmark-circle',
        color: '#16A36A',
        background: '#E5F8EF',
      },
      error: {
        icon: 'close-circle',
        color: '#DC2626',
        background: '#FEECEC',
      },
      warning: {
        icon: 'alert-circle',
        color: '#E5A000',
        background: '#FFF5DF',
      },
      info: {
        icon: 'information-circle',
        color: '#286DF6',
        background: '#EAF1FF',
      },
    };

    const current =
      alertStyles[sweetAlert.type] || alertStyles.info;

    return (
      <Modal
        visible={sweetAlert.visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeSweetAlert}
      >
        <View style={styles.sweetAlertOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeSweetAlert}
          />

          <View style={styles.sweetAlertContainer}>
            <View style={[
              styles.sweetAlertIcon,
              { backgroundColor: current.background },
            ]}>
              <Ionicons
                name={current.icon}
                size={48}
                color={current.color}
              />
            </View>

            <Text style={styles.sweetAlertTitle}>
              {sweetAlert.title}
            </Text>

            <Text style={styles.sweetAlertMessage}>
              {sweetAlert.message}
            </Text>

            <View style={styles.sweetAlertActions}>
              {sweetAlert.showCancel && (
                <TouchableOpacity
                  style={styles.sweetAlertCancelButton}
                  onPress={closeSweetAlert}
                  activeOpacity={0.8}
                >
                  <Text style={styles.sweetAlertCancelText}>
                    {sweetAlert.cancelText}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.sweetAlertConfirmButton,
                  { backgroundColor: current.color },
                ]}
                onPress={handleSweetAlertConfirm}
                activeOpacity={0.85}
              >
                <Text style={styles.sweetAlertConfirmText}>
                  {sweetAlert.confirmText}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // ==========================================
  // APPOINTMENT CARD
  // ==========================================

  const renderAppointment = (appointment) => {
    const statusStyle = getStatusStyle(appointment.status);

    const doctorName = formatDoctorName(appointment);

    const patientName = getPersonName(
      appointment.patient,
      appointment.patientName || 'Patient'
    );

    const displayName = isPatient
      ? doctorName
      : isDoctor
        ? patientName
        : `${patientName} - ${doctorName}`;

    const isCancelling = cancellingId === appointment._id;

    return (
      <View
        key={appointment._id}
        style={styles.appointmentCard}
      >
        <View style={styles.appointmentTop}>
          <View style={styles.appointmentIcon}>
            <Ionicons
              name="calendar-outline"
              size={23}
              color="#286DF6"
            />
          </View>

          <View style={styles.appointmentTitleContainer}>
            <Text
              style={styles.appointmentTitle}
              numberOfLines={2}
            >
              {displayName}
            </Text>

            <Text style={styles.appointmentType}>
              {formatAppointmentType(appointment.appointmentType)}
            </Text>
          </View>

          <View style={[
            styles.statusBadge,
            { backgroundColor: statusStyle.backgroundColor },
          ]}>
            <Ionicons
              name={statusStyle.icon}
              size={13}
              color={statusStyle.color}
            />

            <Text style={[
              styles.statusText,
              { color: statusStyle.color },
            ]}>
              {formatStatus(appointment.status)}
            </Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.detailRow}>
          <Ionicons
            name="calendar-outline"
            size={17}
            color="#7185A5"
          />

          <Text style={styles.detailText}>
            {formatShortDate(appointment.appointmentDate)}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Ionicons
            name="time-outline"
            size={17}
            color="#7185A5"
          />

          <Text style={styles.detailText}>
            {formatTime(appointment.startTime)} - {formatTime(appointment.endTime)}
          </Text>
        </View>

        {appointment.reason ? (
          <View style={styles.detailRow}>
            <Ionicons
              name="document-text-outline"
              size={17}
              color="#7185A5"
            />

            <Text
              style={styles.detailText}
              numberOfLines={2}
            >
              {appointment.reason}
            </Text>
          </View>
        ) : null}

        {Array.isArray(appointment.symptoms) &&
          appointment.symptoms.length > 0 ? (
            <View style={styles.detailRow}>
              <Ionicons
                name="pulse-outline"
                size={17}
                color="#7185A5"
              />

              <Text
                style={styles.detailText}
                numberOfLines={2}
              >
                Symptoms: {appointment.symptoms.join(', ')}
              </Text>
            </View>
          ) : null}

        {appointment.location ? (
          <View style={styles.detailRow}>
            <Ionicons
              name="location-outline"
              size={17}
              color="#7185A5"
            />

            <Text style={styles.detailText}>
              {appointment.location}
              {appointment.room
                ? ` - Room ${appointment.room}`
                : ''}
            </Text>
          </View>
        ) : null}

        <View style={styles.cardFooter}>
          {appointment.checkedIn ? (
            <View style={styles.checkedInContainer}>
              <Ionicons
                name="checkmark-circle"
                size={17}
                color="#16A36A"
              />

              <Text style={styles.checkedInText}>
                Checked In
              </Text>
            </View>
          ) : (
            <View style={styles.footerSpacer} />
          )}

          <View style={styles.cardActionButtons}>
            {isPatient && canCancelAppointment(appointment) && (
              <TouchableOpacity
                style={[
                  styles.cancelAppointmentButton,
                  isCancelling &&
                    styles.cancelAppointmentButtonDisabled,
                ]}
                onPress={() => handleCancelAppointment(appointment)}
                disabled={cancellingId !== null}
                activeOpacity={0.8}
              >
                {isCancelling ? (
                  <ActivityIndicator
                    size="small"
                    color="#DC2626"
                  />
                ) : (
                  <Ionicons
                    name="close-circle-outline"
                    size={16}
                    color="#DC2626"
                  />
                )}

                <Text style={styles.cancelAppointmentText}>
                  Cancel
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.detailsButton}
              onPress={() => handleViewDetails(appointment)}
              activeOpacity={0.8}
            >
              <Text style={styles.detailsButtonText}>
                View Details
              </Text>

              <Ionicons
                name="chevron-forward"
                size={15}
                color="#286DF6"
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator
          size="large"
          color="#286DF6"
        />

        <Text style={styles.loadingText}>
          Loading appointments...
        </Text>
      </View>
    );
  }

  // ==========================================
  // ERROR SCREEN
  // ==========================================

  if (errorMessage) {
    return (
      <View style={styles.errorContainer}>
        <StatusBar
          backgroundColor="#F3F7FF"
          barStyle="dark-content"
        />

        <View style={styles.errorIcon}>
          <Ionicons
            name="alert-circle-outline"
            size={36}
            color="#DC2626"
          />
        </View>

        <Text style={styles.errorTitle}>
          Error Loading Appointments
        </Text>

        <Text style={styles.errorMessage}>
          {errorMessage}
        </Text>

        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => fetchAppointments()}
          activeOpacity={0.8}
        >
          <Ionicons
            name="refresh-outline"
            size={18}
            color="#FFFFFF"
          />

          <Text style={styles.retryButtonText}>
            Try Again
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ==========================================
  // MAIN RENDER
  // ==========================================

  return (
    <View style={styles.screen}>
      <StatusBar
        backgroundColor="#F3F7FF"
        barStyle="dark-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchAppointments(true)}
            tintColor="#286DF6"
            colors={['#286DF6']}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        {/* Page Header */}

        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.pageTitle}>
              Appointments
            </Text>

            <Text style={styles.pageSubtitle}>
              Manage and track your appointments.
            </Text>
          </View>

          {isPatient && (
            <TouchableOpacity
              style={styles.bookButton}
              onPress={handleBookAppointment}
              activeOpacity={0.85}
            >
              <Ionicons
                name="add"
                size={21}
                color="#FFFFFF"
              />

              <Text style={styles.bookButtonText}>
                Book
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Summary */}

        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}>
            <Ionicons
              name="calendar"
              size={23}
              color="#286DF6"
            />
          </View>

          <View style={styles.summaryInfo}>
            <Text style={styles.summaryLabel}>
              Total Appointments
            </Text>

            <Text style={styles.summaryCount}>
              {appointments.length}
            </Text>
          </View>

          <View style={styles.summaryRight}>
            <Text style={styles.summaryRightLabel}>
              Displaying
            </Text>

            <Text style={styles.summaryRightValue}>
              {filteredAppointments.length}
            </Text>
          </View>
        </View>

        {/* Search */}

        <View style={styles.searchContainer}>
          <Ionicons
            name="search-outline"
            size={20}
            color="#91A1B8"
          />

          <TextInput
            style={styles.searchInput}
            placeholder="Search appointments..."
            placeholderTextColor="#A0AEC0"
            value={searchTerm}
            onChangeText={setSearchTerm}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />

          {searchTerm.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchTerm('')}
            >
              <Ionicons
                name="close-circle"
                size={19}
                color="#91A1B8"
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Filters */}

        <View style={styles.filterHeading}>
          <View style={styles.filterTitleContainer}>
            <Ionicons
              name="filter-outline"
              size={18}
              color="#415878"
            />

            <Text style={styles.filterTitle}>
              Filter by Status
            </Text>
          </View>

          <Text style={styles.resultsText}>
            {filteredAppointments.length} results
          </Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterContent}
        >
          {STATUS_OPTIONS.map((option) => {
            const active = statusFilter === option.value;

            return (
              <TouchableOpacity
                key={option.value || 'all'}
                style={[
                  styles.filterChip,
                  active && styles.activeFilterChip,
                ]}
                onPress={() => setStatusFilter(option.value)}
                activeOpacity={0.8}
              >
                <Text style={[
                  styles.filterChipText,
                  active && styles.activeFilterChipText,
                ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Appointment List */}

        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>
            {statusFilter
              ? `${formatStatus(statusFilter)} Appointments`
              : 'All Appointments'}
          </Text>

          <TouchableOpacity
            onPress={() => fetchAppointments(true)}
            style={styles.refreshButton}
          >
            <Ionicons
              name="refresh-outline"
              size={18}
              color="#286DF6"
            />
          </TouchableOpacity>
        </View>

        {filteredAppointments.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="calendar-outline"
                size={38}
                color="#8CA8D2"
              />
            </View>

            <Text style={styles.emptyTitle}>
              No Appointments Found
            </Text>

            <Text style={styles.emptyMessage}>
              {searchTerm || statusFilter
                ? 'Try changing your search or status filter.'
                : 'You do not have any appointments yet.'}
            </Text>

            {isPatient && !searchTerm && !statusFilter && (
              <TouchableOpacity
                style={styles.emptyBookButton}
                onPress={handleBookAppointment}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={19}
                  color="#FFFFFF"
                />

                <Text style={styles.emptyBookButtonText}>
                  Book an Appointment
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          filteredAppointments.map(renderAppointment)
        )}

        <Text style={styles.footerText}>
          Pull down to refresh your appointments.
        </Text>
      </ScrollView>

      {renderDetailsModal()}
      {renderSweetAlert()}
    </View>
  );
};

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F3F7FF',
  },

  scrollContent: {
    padding: 18,
    paddingBottom: 35,
  },

  centerContainer: {
    flex: 1,
    backgroundColor: '#F3F7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    marginTop: 12,
    color: '#7185A5',
    fontSize: 14,
  },

  // Header

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },

  headerTextContainer: {
    flex: 1,
    paddingRight: 10,
  },

  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#17345F',
  },

  pageSubtitle: {
    color: '#8293AD',
    fontSize: 13,
    marginTop: 5,
  },

  bookButton: {
    backgroundColor: '#286DF6',
    borderRadius: 12,
    paddingHorizontal: 15,
    minHeight: 43,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    elevation: 3,
  },

  bookButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },

  // Summary

  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 17,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E2EBFA',
    elevation: 2,
    shadowColor: '#9BB5DC',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 7,
  },

  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EAF1FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },

  summaryInfo: {
    flex: 1,
  },

  summaryLabel: {
    color: '#8293AD',
    fontSize: 12,
    marginBottom: 4,
  },

  summaryCount: {
    color: '#17345F',
    fontSize: 23,
    fontWeight: '800',
  },

  summaryRight: {
    alignItems: 'flex-end',
  },

  summaryRightLabel: {
    color: '#8293AD',
    fontSize: 11,
  },

  summaryRightValue: {
    color: '#286DF6',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 4,
  },

  // Search

  searchContainer: {
    minHeight: 51,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EBFA',
    borderRadius: 13,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },

  searchInput: {
    flex: 1,
    color: '#17345F',
    fontSize: 14,
    paddingVertical: 10,
    paddingHorizontal: 10,
  },

  // Filters

  filterHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 11,
  },

  filterTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  filterTitle: {
    color: '#415878',
    fontSize: 13,
    fontWeight: '800',
  },

  resultsText: {
    color: '#8293AD',
    fontSize: 11,
  },

  filterScroll: {
    marginBottom: 21,
    flexGrow: 0,
  },

  filterContent: {
    gap: 8,
    paddingRight: 5,
  },

  filterChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE6F5',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 9,
  },

  activeFilterChip: {
    backgroundColor: '#286DF6',
    borderColor: '#286DF6',
  },

  filterChipText: {
    color: '#7185A5',
    fontSize: 12,
    fontWeight: '600',
  },

  activeFilterChipText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  // List

  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },

  listTitle: {
    color: '#17345F',
    fontSize: 17,
    fontWeight: '800',
  },

  refreshButton: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: '#E7F0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Appointment Card

  appointmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2EBFA',
    elevation: 2,
    shadowColor: '#9BB5DC',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.09,
    shadowRadius: 6,
  },

  appointmentTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  appointmentIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: '#EAF1FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  appointmentTitleContainer: {
    flex: 1,
    paddingRight: 6,
  },

  appointmentTitle: {
    color: '#17345F',
    fontSize: 14,
    fontWeight: '800',
  },

  appointmentType: {
    color: '#8293AD',
    fontSize: 11,
    marginTop: 4,
  },

  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statusText: {
    fontSize: 9,
    fontWeight: '800',
  },

  cardDivider: {
    height: 1,
    backgroundColor: '#EDF1F8',
    marginVertical: 14,
  },

  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 9,
  },

  detailText: {
    flex: 1,
    color: '#647894',
    fontSize: 12,
    lineHeight: 18,
  },

  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#EDF1F8',
    paddingTop: 12,
    marginTop: 5,
  },

  checkedInContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  footerSpacer: {
    flex: 1,
  },

  cardActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  cancelAppointmentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#FEECEC',
    borderWidth: 1,
    borderColor: '#FBD0D0',
  },

  cancelAppointmentButtonDisabled: {
    opacity: 0.55,
  },

  cancelAppointmentText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '800',
  },

  detailsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingLeft: 8,
  },

  detailsButtonText: {
    color: '#286DF6',
    fontSize: 12,
    fontWeight: '800',
  },

  // Empty State

  emptyContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 25,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2EBFA',
  },

  emptyIcon: {
    width: 75,
    height: 75,
    borderRadius: 25,
    backgroundColor: '#EAF1FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  emptyTitle: {
    color: '#17345F',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 7,
  },

  emptyMessage: {
    color: '#8293AD',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 19,
  },

  emptyBookButton: {
    backgroundColor: '#286DF6',
    borderRadius: 11,
    paddingHorizontal: 17,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 19,
  },

  emptyBookButtonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12,
  },

  footerText: {
    color: '#91A1B8',
    textAlign: 'center',
    fontSize: 11,
    marginTop: 20,
  },

  // Error State

  errorContainer: {
    flex: 1,
    backgroundColor: '#F3F7FF',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },

  errorIcon: {
    width: 75,
    height: 75,
    borderRadius: 25,
    backgroundColor: '#FEECEC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#17345F',
    marginBottom: 8,
  },

  errorMessage: {
    color: '#8293AD',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },

  retryButton: {
    backgroundColor: '#286DF6',
    borderRadius: 11,
    paddingHorizontal: 20,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  // ==========================================
  // DETAILS MODAL
  // ==========================================

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(13, 31, 58, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 35,
  },

  modalContainer: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '90%',
    backgroundColor: '#F7F9FE',
    borderRadius: 23,
    overflow: 'hidden',
    elevation: 15,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 15,
  },

  modalHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 19,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EAF0F9',
  },

  modalEyebrow: {
    color: '#8293AD',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.3,
    marginBottom: 5,
  },

  modalTitle: {
    color: '#17345F',
    fontSize: 19,
    fontWeight: '800',
  },

  modalCloseButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F0F4FA',
    justifyContent: 'center',
    alignItems: 'center',
  },

  modalScrollContent: {
    padding: 17,
    paddingBottom: 22,
  },

  modalStatusCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2EBFA',
    borderRadius: 15,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 21,
  },

  modalStatusIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: '#EAF1FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  modalStatusInfo: {
    flex: 1,
  },

  modalStatusLabel: {
    color: '#8293AD',
    fontSize: 10,
    marginBottom: 4,
  },

  modalStatusDate: {
    color: '#17345F',
    fontSize: 12,
    fontWeight: '800',
  },

  modalSectionTitle: {
    color: '#17345F',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 9,
    marginTop: 3,
  },

  modalSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#E2EBFA',
    marginBottom: 17,
  },

  modalDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },

  modalDetailIcon: {
    width: 37,
    height: 37,
    borderRadius: 11,
    backgroundColor: '#EAF1FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  modalDetailContent: {
    flex: 1,
  },

  modalDetailLabel: {
    color: '#8293AD',
    fontSize: 10,
    marginBottom: 4,
    fontWeight: '600',
  },

  modalDetailValue: {
    color: '#415878',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },

  modalDivider: {
    height: 1,
    backgroundColor: '#EDF1F8',
  },

  symptomsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 4,
  },

  symptomChip: {
    backgroundColor: '#FFF0F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  symptomText: {
    color: '#C04A4A',
    fontSize: 11,
    fontWeight: '600',
  },

  feeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDEFE5',
    marginBottom: 17,
  },

  feeIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: '#E5F8EF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  feeInfo: {
    flex: 1,
  },

  feeLabel: {
    color: '#8293AD',
    fontSize: 11,
    marginBottom: 4,
  },

  feeAmount: {
    color: '#159957',
    fontSize: 19,
    fontWeight: '800',
  },

  checkInCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 13,
    gap: 9,
    marginBottom: 12,
  },

  checkedInCard: {
    backgroundColor: '#E5F8EF',
  },

  notCheckedInCard: {
    backgroundColor: '#EDF2F8',
  },

  checkInText: {
    fontSize: 12,
    fontWeight: '700',
  },

  checkedInText: {
    color: '#159957',
  },

  notCheckedInText: {
    color: '#7185A5',
  },

  appointmentId: {
    color: '#A0AEC0',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 4,
  },

  modalFooter: {
    padding: 15,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EAF0F9',
  },

  modalCancelButton: {
    backgroundColor: '#FEECEC',
    borderWidth: 1,
    borderColor: '#FBD0D0',
    borderRadius: 13,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },

  modalCancelText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '800',
  },

  modalDoneButton: {
    backgroundColor: '#286DF6',
    borderRadius: 13,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalDoneText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  // ==========================================
  // SWEET ALERT
  // ==========================================

  sweetAlertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(13, 31, 58, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 25,
  },

  sweetAlertContainer: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 23,
    paddingTop: 27,
    paddingBottom: 23,
    alignItems: 'center',
    elevation: 15,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
  },

  sweetAlertIcon: {
    width: 85,
    height: 85,
    borderRadius: 43,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 17,
  },

  sweetAlertTitle: {
    color: '#17345F',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 9,
  },

  sweetAlertMessage: {
    color: '#8293AD',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 23,
  },

  sweetAlertActions: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
  },

  sweetAlertCancelButton: {
    flex: 1,
    backgroundColor: '#EDF2F8',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sweetAlertCancelText: {
    color: '#647894',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },

  sweetAlertConfirmButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sweetAlertConfirmText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
});

export default AppointmentsScreen;
