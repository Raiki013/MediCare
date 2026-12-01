
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  RefreshControl,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { useAuth } from '../contexts/AuthContext';
import {
  appointmentsAPI,
  doctorsAPI,
  healthCardsAPI,
} from '../services/api';

const COLORS = {
  primary: '#2563EB',
  secondary: '#4F46E5',
  background: '#F8FAFC',
  white: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  border: '#E5E7EB',
  blueLight: '#EFF6FF',
  green: '#16A34A',
  greenLight: '#F0FDF4',
  red: '#DC2626',
  redLight: '#FEF2F2',
  yellow: '#CA8A04',
  yellowLight: '#FEFCE8',
  purple: '#9333EA',
  purpleLight: '#FAF5FF',
  orange: '#D97706',
  orangeLight: '#FFF7ED',
};

const getDoctorName = (appointment) => {
  const doctor =
    appointment?.doctor ||
    appointment?.doctorId ||
    appointment?.doctor_id ||
    appointment?.assignedDoctor ||
    appointment?.assignedDoctorId ||
    null;

  let name = '';

  if (doctor && typeof doctor === 'object') {
    name =
      doctor.fullName ||
      doctor.full_name ||
      doctor.name ||
      [
        doctor.firstName || doctor.first_name,
        doctor.middleName || doctor.middle_name,
        doctor.lastName || doctor.last_name,
      ]
        .filter(Boolean)
        .join(' ');
  }

  if (!name) {
    name =
      appointment?.doctorName ||
      appointment?.doctor_name ||
      appointment?.assignedDoctorName ||
      '';
  }

  name = String(name || '').trim();

  if (
    !name ||
    /^(unassigned|unknown doctor|doctor not assigned|n\/a)$/i.test(name)
  ) {
    return 'Doctor not assigned';
  }

  return /^Dr\.?\s*/i.test(name) ? name : `Dr. ${name}`;
};

export default function PatientHome() {
  const navigation = useNavigation();
  const { user } = useAuth();

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [healthCard, setHealthCard] = useState(null);
  const [request, setRequest] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // -----------------------------------------
  // FETCH PATIENT DATA
  // -----------------------------------------

  const fetchPatientData = useCallback(async () => {
    if (!user?._id) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const results = await Promise.allSettled([
        appointmentsAPI.getAll(),
        doctorsAPI.getAll(),
        healthCardsAPI.getByPatient(user._id),
        healthCardsAPI.getMyRequest(),
      ]);

      // Appointments
      if (results[0].status === 'fulfilled') {
        const response = results[0].value;

        const data =
          response?.data?.data?.appointments ||
          response?.data?.appointments ||
          [];

        setAppointments(Array.isArray(data) ? data : []);
      } else {
        console.log(
          'Appointments error:',
          results[0].reason?.response?.data ||
          results[0].reason?.message
        );

        setAppointments([]);
      }

      // Doctors
      if (results[1].status === 'fulfilled') {
        const response = results[1].value;

        const data =
          response?.data?.data?.doctors ||
          response?.data?.doctors ||
          [];

        setDoctors(Array.isArray(data) ? data : []);
      } else {
        console.log(
          'Doctors error:',
          results[1].reason?.response?.data ||
          results[1].reason?.message
        );

        setDoctors([]);
      }

      // Health Card
      if (results[2].status === 'fulfilled') {
        const response = results[2].value;

        const card =
          response?.data?.data?.healthCard ||
          response?.data?.healthCard ||
          null;

        setHealthCard(card);
      } else {
        const error = results[2].reason;

        if (error?.response?.status === 404) {
          // A 404 means no health card has been issued yet.
          // This is a normal state for a new patient.
          setHealthCard(null);
        } else {
          console.log(
            'Health card loading failed:',
            error?.response?.data || error?.message
          );

          setHealthCard(null);
        }
      }

      // Health Card Request
      if (results[3].status === 'fulfilled') {
        const response = results[3].value;

        const healthRequest =
          response?.data?.data?.request ||
          response?.data?.request ||
          null;

        setRequest(healthRequest);
      } else {
        const error = results[3].reason;

        console.log(
          'Health card request loading failed:',
          error?.response?.data || error?.message
        );

        setRequest(null);
      }
    } catch (error) {
      console.log(
        'Dashboard loading error:',
        error?.response?.data || error?.message
      );

      Alert.alert(
        'Error',
        'Unable to load your dashboard information.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?._id]);

  useEffect(() => {
    fetchPatientData();
  }, [fetchPatientData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPatientData();
  };

  // -----------------------------------------
  // FILTER APPOINTMENTS
  // -----------------------------------------

  const patientAppointments = appointments.filter((apt) => {
    const patientId =
      typeof apt.patientId === 'object'
        ? apt.patientId?._id
        : apt.patientId;

    return String(patientId) === String(user?._id);
  });

  const getLocalDate = (date) => {
    const d = new Date(date);

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  };

  const today = getLocalDate(new Date());

  const todayAppointments = patientAppointments.filter((apt) => {
    if (!apt.appointmentDate) return false;

    return getLocalDate(apt.appointmentDate) === today;
  });

  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);

  const upcomingAppointments = patientAppointments.filter((apt) => {
    if (!apt.appointmentDate) return false;

    const appointmentDate = new Date(apt.appointmentDate);

    return (
      appointmentDate > new Date() &&
      appointmentDate <= nextWeek
    );
  });

  // -----------------------------------------
  // DATE AND TIME FORMATTING
  // -----------------------------------------

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return 'N/A';

    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';

    const date = new Date(`2000-01-01T${timeString}`);

    if (Number.isNaN(date.getTime())) return timeString;

    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  // -----------------------------------------
  // APPOINTMENT STATUS
  // -----------------------------------------

  const getStatusStyle = (status) => {
    switch (status?.toLowerCase()) {
      case 'scheduled':
        return {
          backgroundColor: COLORS.blueLight,
          color: COLORS.primary,
          icon: 'time-outline',
        };

      case 'confirmed':
        return {
          backgroundColor: COLORS.greenLight,
          color: COLORS.green,
          icon: 'checkmark-circle-outline',
        };

      case 'completed':
        return {
          backgroundColor: '#F3F4F6',
          color: COLORS.muted,
          icon: 'checkmark-done-circle-outline',
        };

      case 'cancelled':
        return {
          backgroundColor: COLORS.redLight,
          color: COLORS.red,
          icon: 'alert-circle-outline',
        };

      default:
        return {
          backgroundColor: COLORS.yellowLight,
          color: COLORS.yellow,
          icon: 'time-outline',
        };
    }
  };

  // -----------------------------------------
  // DELETE APPOINTMENT
  // -----------------------------------------

  const handleDeleteAppointment = (appointmentId) => {
    setDeleteConfirmId(appointmentId);
  };

  const cancelDelete = () => {
    setDeleteConfirmId(null);
  };

  const confirmDelete = async () => {
    if (!deleteConfirmId || deleting) return;

    try {
      setDeleting(true);

      await appointmentsAPI.delete(deleteConfirmId);

      setAppointments((previous) =>
        previous.filter((apt) => apt._id !== deleteConfirmId)
      );

      setDeleteConfirmId(null);

      Alert.alert(
        'Success',
        'Appointment deleted successfully.'
      );
    } catch (error) {
      Alert.alert(
        'Delete Failed',
        error?.response?.data?.message ||
          'Failed to delete appointment.'
      );

      setDeleteConfirmId(null);
    } finally {
      setDeleting(false);
    }
  };

  // -----------------------------------------
  // NAVIGATION
  // -----------------------------------------

  const navigateTo = (screen) => {
    navigation.navigate(screen);
  };

  const navigateToDoctors = () => {
    navigation.navigate('Doctors');
  };

  // -----------------------------------------
  // LOADING SCREEN
  // -----------------------------------------

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar
          backgroundColor={COLORS.background}
          barStyle="dark-content"
        />

        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text style={styles.loadingText}>
          Loading your dashboard...
        </Text>
      </SafeAreaView>
    );
  }

  // -----------------------------------------
  // APPOINTMENT CARD
  // -----------------------------------------

  const AppointmentCard = ({ appointment, upcoming = false }) => {
    const statusStyle = getStatusStyle(appointment.status);

    return (
      <View style={styles.appointmentCard}>
        <View style={styles.appointmentTop}>
          <View
            style={[
              styles.appointmentIcon,
              {
                backgroundColor: upcoming
                  ? COLORS.greenLight
                  : COLORS.blueLight,
              },
            ]}
          >
            <Ionicons
              name={upcoming ? 'time-outline' : 'calendar-outline'}
              size={23}
              color={upcoming ? COLORS.green : COLORS.primary}
            />
          </View>

          <View style={styles.appointmentDetails}>
              <Text style={styles.doctorName}>
                {getDoctorName(appointment)}
              </Text>

            {upcoming ? (
              <Text style={styles.appointmentDate}>
                {formatDate(appointment.appointmentDate)}
              </Text>
            ) : null}

            <Text style={styles.appointmentTime}>
              {formatTime(appointment.startTime)}
              {' - '}
              {formatTime(appointment.endTime)}
            </Text>

            <Text style={styles.appointmentType}>
              {appointment.appointmentType || 'General Consultation'}
              {upcoming
                ? ` • Room ${appointment.room || 'TBD'}`
                : ''}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.deleteIconButton}
            onPress={() =>
              handleDeleteAppointment(appointment._id)
            }
          >
            <Ionicons
              name="trash-outline"
              size={19}
              color={COLORS.red}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.appointmentBottom}>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusStyle.backgroundColor },
            ]}
          >
            <Ionicons
              name={statusStyle.icon}
              size={13}
              color={statusStyle.color}
            />

            <Text
              style={[
                styles.statusText,
                { color: statusStyle.color },
              ]}
            >
              {appointment.status || 'Pending'}
            </Text>
          </View>

          {appointment.checkedIn && (
            <View style={styles.checkedInContainer}>
              <Ionicons
                name="checkmark-circle"
                size={17}
                color={COLORS.green}
              />

              <Text style={styles.checkedInText}>
                Checked In
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  // -----------------------------------------
  // EMPTY APPOINTMENT VIEW
  // -----------------------------------------

  const EmptyAppointments = ({ upcoming = false }) => (
    <View style={styles.emptyContainer}>
      <View
        style={[
          styles.emptyIcon,
          {
            backgroundColor: upcoming
              ? COLORS.greenLight
              : COLORS.blueLight,
          },
        ]}
      >
        <Ionicons
          name={upcoming ? 'time-outline' : 'calendar-outline'}
          size={35}
          color={upcoming ? COLORS.green : COLORS.primary}
        />
      </View>

      <Text style={styles.emptyTitle}>
        {upcoming
          ? 'No upcoming appointments'
          : 'No appointments today'}
      </Text>

      <Text style={styles.emptyDescription}>
        {upcoming
          ? 'No appointments scheduled for the next 7 days. Stay prepared for new schedules!'
          : 'All clear! No scheduled appointments for today. Enjoy your day!'}
      </Text>

      <TouchableOpacity
        style={[
          styles.emptyButton,
          {
            backgroundColor: upcoming
              ? COLORS.green
              : COLORS.primary,
          },
        ]}
        onPress={navigateToDoctors}
      >
        <Ionicons name="add" size={19} color={COLORS.white} />

        <Text style={styles.emptyButtonText}>
          {upcoming
            ? 'Schedule New Appointment'
            : 'Book Appointment'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  // -----------------------------------------
  // MAIN DASHBOARD
  // -----------------------------------------

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="dark-content"
      />

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* WELCOME BANNER */}

        <View style={styles.welcomeBanner}>
          <View style={styles.welcomeContent}>
            <Text style={styles.welcomeLabel}>
              PATIENT DASHBOARD
            </Text>

            <Text style={styles.welcomeTitle}>
              Welcome back, {user?.firstName || 'Patient'}!
            </Text>

            <Text style={styles.welcomeDescription}>
              Here's your medical dashboard overview for today.
            </Text>

            <View style={styles.welcomeButtons}>
              <TouchableOpacity
                style={styles.welcomeButton}
                onPress={navigateToDoctors}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={19}
                  color={COLORS.white}
                />

                <Text style={styles.welcomeButtonText}>
                  Book Appointment
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.welcomeButton}
                onPress={navigateToDoctors}
              >
                <Ionicons
                  name="person-outline"
                  size={19}
                  color={COLORS.white}
                />

                <Text style={styles.welcomeButtonText}>
                  Find Doctor
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.bannerDecoration}>
            <Ionicons
              name="medical"
              size={90}
              color="rgba(255,255,255,0.16)"
            />
          </View>
        </View>

        {/* TODAY'S APPOINTMENTS */}

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Ionicons
                name="calendar-outline"
                size={21}
                color={COLORS.primary}
              />

              <Text style={styles.sectionTitle}>
                Today's Appointments
              </Text>

              <View style={styles.countBadge}>
                <Text style={styles.countText}>
                  {todayAppointments.length}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => navigateTo('Appointments')}
            >
              <Ionicons
                name="eye-outline"
                size={21}
                color={COLORS.muted}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.sectionContent}>
            {todayAppointments.length > 0 ? (
              todayAppointments.map((appointment) => (
                <AppointmentCard
                  key={appointment._id}
                  appointment={appointment}
                />
              ))
            ) : (
              <EmptyAppointments />
            )}
          </View>
        </View>

        {/* UPCOMING APPOINTMENTS */}

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Ionicons
                name="time-outline"
                size={21}
                color={COLORS.green}
              />

              <Text style={styles.sectionTitle}>
                Upcoming Appointments
              </Text>

              <View style={styles.countBadge}>
                <Text style={styles.countText}>
                  {upcomingAppointments.length}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => navigateTo('Appointments')}
            >
              <Ionicons
                name="eye-outline"
                size={21}
                color={COLORS.muted}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.sectionContent}>
            {upcomingAppointments.length > 0 ? (
              upcomingAppointments.slice(0, 6).map((appointment) => (
                <AppointmentCard
                  key={appointment._id}
                  appointment={appointment}
                  upcoming
                />
              ))
            ) : (
              <EmptyAppointments upcoming />
            )}
          </View>
        </View>

        {/* MEDICINE REMINDERS */}

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Ionicons
                name="heart"
                size={21}
                color={COLORS.orange}
              />

              <Text style={styles.sectionTitle}>
                Medicine Reminders
              </Text>
            </View>
          </View>

          <View style={styles.sectionContent}>
            <View style={styles.medicineBanner}>
              <View style={styles.medicineTop}>
                <View style={styles.medicineIcon}>
                  <Ionicons
                    name="medkit-outline"
                    size={27}
                    color={COLORS.orange}
                  />
                </View>

                <View style={styles.medicineDetails}>
                  <Text style={styles.medicineTitle}>
                    Take your medications on time
                  </Text>

                  <Text style={styles.medicineDescription}>
                    Set reminders for your prescribed medicines.
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.prescriptionButton}
                onPress={() => navigateTo('MedicalRecords')}
              >
                <Ionicons
                  name="medkit-outline"
                  size={18}
                  color={COLORS.white}
                />

                <Text style={styles.prescriptionButtonText}>
                  View Prescriptions
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* HEALTH CARD */}

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleContainer}>
              <Ionicons
                name="shield-checkmark-outline"
                size={21}
                color={COLORS.purple}
              />

              <Text style={styles.sectionTitle}>
                Health Card
              </Text>
            </View>
          </View>

          <View style={styles.sectionContent}>
            {healthCard ? (
              <View>
                <View style={styles.healthCardDesign}>
                  <View style={styles.healthCardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardLabel}>
                        Card Number
                      </Text>

                      <Text style={styles.cardNumber}>
                        {healthCard.cardNumber || 'N/A'}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.cardStatus,
                        {
                          backgroundColor:
                            healthCard.status === 'active'
                              ? COLORS.green
                              : COLORS.red,
                        },
                      ]}
                    >
                      <Text style={styles.cardStatusText}>
                        {healthCard.status === 'active'
                          ? 'ACTIVE'
                          : 'INACTIVE'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardInformation}>
                    <View>
                      <Text style={styles.cardLabel}>
                        Blood Type
                      </Text>

                      <Text style={styles.cardInfoValue}>
                        {healthCard.bloodType || 'Not specified'}
                      </Text>
                    </View>

                    <View>
                      <Text style={styles.cardLabel}>
                        Expires
                      </Text>

                      <Text style={styles.cardInfoValue}>
                        {healthCard.expiryDate
                          ? formatDate(healthCard.expiryDate)
                          : 'N/A'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardDecoration}>
                    <Ionicons
                      name="medical"
                      size={70}
                      color="rgba(255,255,255,0.15)"
                    />
                  </View>
                </View>

                <View style={styles.healthCardButtons}>
                  <TouchableOpacity
                    style={styles.downloadButton}
                    onPress={() => navigateTo('HealthCard')}
                  >
                    <Ionicons
                      name="download-outline"
                      size={19}
                      color={COLORS.text}
                    />

                    <Text style={styles.downloadButtonText}>
                      Download
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.viewDetailsButton}
                    onPress={() => navigateTo('HealthCard')}
                  >
                    <Ionicons
                      name="eye-outline"
                      size={19}
                      color={COLORS.white}
                    />

                    <Text style={styles.viewDetailsButtonText}>
                      View Details
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.noHealthCard}>
                <View style={styles.noHealthIcon}>
                  <Ionicons
                    name="card-outline"
                    size={37}
                    color="#9CA3AF"
                  />
                </View>

                <Text style={styles.noHealthTitle}>
                  No Health Card
                </Text>

                {request ? (
                  <View style={styles.requestContainer}>
                    <View
                      style={[
                        styles.requestStatus,
                        {
                          backgroundColor:
                            request.status === 'pending'
                              ? COLORS.yellowLight
                              : request.status === 'approved'
                              ? COLORS.greenLight
                              : COLORS.redLight,
                        },
                      ]}
                    >
                      <Ionicons
                        name={
                          request.status === 'pending'
                            ? 'time-outline'
                            : request.status === 'approved'
                            ? 'checkmark-circle-outline'
                            : 'alert-circle-outline'
                        }
                        size={15}
                        color={
                          request.status === 'pending'
                            ? COLORS.yellow
                            : request.status === 'approved'
                            ? COLORS.green
                            : COLORS.red
                        }
                      />

                      <Text
                        style={[
                          styles.requestStatusText,
                          {
                            color:
                              request.status === 'pending'
                                ? COLORS.yellow
                                : request.status === 'approved'
                                ? COLORS.green
                                : COLORS.red,
                          },
                        ]}
                      >
                        Request {request.status}
                      </Text>
                    </View>

                    <Text style={styles.requestDescription}>
                      {request.status === 'pending' &&
                        'Your request is being reviewed by admin.'}

                      {request.status === 'approved' &&
                        'Your health card has been issued!'}

                      {request.status === 'rejected' &&
                        'Your request was rejected. You can submit a new one.'}
                    </Text>

                    <TouchableOpacity
                      style={styles.healthRequestButton}
                      onPress={() => navigateTo('HealthCard')}
                    >
                      <Text style={styles.healthRequestButtonText}>
                        {request.status === 'rejected'
                          ? 'Request Again'
                          : 'View Status'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.requestContainer}>
                    <Text style={styles.noHealthDescription}>
                      Request your digital health card to access medical services.
                    </Text>

                    <TouchableOpacity
                      style={styles.healthRequestButton}
                      onPress={() => navigateTo('HealthCard')}
                    >
                      <Ionicons
                        name="add"
                        size={19}
                        color={COLORS.white}
                      />

                      <Text style={styles.healthRequestButtonText}>
                        Request Health Card
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>

        {/* DOCTOR SUMMARY */}

        <View style={styles.doctorSummary}>
          <View style={styles.doctorSummaryIcon}>
            <Ionicons
              name="people-outline"
              size={25}
              color={COLORS.primary}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.doctorSummaryTitle}>
              Available Medical Team
            </Text>

            <Text style={styles.doctorSummaryDescription}>
              {doctors.length} doctors registered in the system
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => navigateTo('Doctors')}
          >
            <Ionicons
              name="chevron-forward"
              size={23}
              color={COLORS.primary}
            />
          </TouchableOpacity>
        </View>

        {/* FOOTER */}

        <View style={styles.footer}>
          <Text style={styles.footerTitle}>
            Patient Portal
          </Text>

          <Text style={styles.footerDescription}>
            Hospital Management System
          </Text>
        </View>
      </ScrollView>

      {/* DELETE CONFIRMATION MODAL */}

      <Modal
        visible={!!deleteConfirmId}
        transparent
        animationType="fade"
        onRequestClose={cancelDelete}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIcon}>
              <Ionicons
                name="trash-outline"
                size={27}
                color={COLORS.red}
              />
            </View>

            <Text style={styles.modalTitle}>
              Delete Appointment
            </Text>

            <Text style={styles.modalSubtitle}>
              This action cannot be undone.
            </Text>

            <Text style={styles.modalDescription}>
              Are you sure you want to permanently delete this cancelled appointment?
              The appointment will be removed from your records.
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={cancelDelete}
                disabled={deleting}
              >
                <Text style={styles.cancelButtonText}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={confirmDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator
                    size="small"
                    color={COLORS.white}
                  />
                ) : (
                  <Text style={styles.confirmButtonText}>
                    Delete Appointment
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// -----------------------------------------
// STYLES
// -----------------------------------------

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flex: 1,
    paddingHorizontal: 16,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
    fontSize: 13,
  },

  // Welcome Banner

  welcomeBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    marginTop: 16,
    marginBottom: 22,
    padding: 20,
    overflow: 'hidden',
    minHeight: 190,
    justifyContent: 'center',
  },

  welcomeContent: {
    zIndex: 2,
  },

  welcomeLabel: {
    color: '#DBEAFE',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },

  welcomeTitle: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: '800',
    marginTop: 9,
  },

  welcomeDescription: {
    color: '#DBEAFE',
    fontSize: 13,
    marginTop: 7,
    lineHeight: 20,
  },

  welcomeButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginTop: 18,
  },

  welcomeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },

  welcomeButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },

  bannerDecoration: {
    position: 'absolute',
    right: 10,
    bottom: 8,
  },

  // Section Cards

  sectionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },

  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    flexShrink: 1,
  },

  countBadge: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
  },

  countText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '700',
  },

  sectionContent: {
    padding: 14,
  },

  // Appointment Cards

  appointmentCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 13,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },

  appointmentTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  appointmentIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  appointmentDetails: {
    flex: 1,
    marginLeft: 11,
  },

  doctorName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },

  appointmentDate: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4,
  },

  appointmentTime: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4,
  },

  appointmentType: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 4,
  },

  deleteIconButton: {
    padding: 8,
  },

  appointmentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 12,
    paddingTop: 10,
  },

  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  statusText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },

  checkedInContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  checkedInText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '700',
  },

  // Empty State

  emptyContainer: {
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 13,
    paddingHorizontal: 18,
    paddingVertical: 25,
  },

  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 13,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },

  emptyDescription: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 17,
  },

  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 17,
    paddingVertical: 11,
    borderRadius: 10,
  },

  emptyButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },

  // Medicine Reminders

  medicineBanner: {
    backgroundColor: COLORS.orangeLight,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#FED7AA',
    padding: 15,
  },

  medicineTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  medicineIcon: {
    width: 49,
    height: 49,
    backgroundColor: '#FFEDD5',
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },

  medicineDetails: {
    flex: 1,
    marginLeft: 12,
  },

  medicineTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },

  medicineDescription: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 16,
  },

  prescriptionButton: {
    backgroundColor: COLORS.orange,
    paddingVertical: 11,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },

  prescriptionButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },

  // Health Card

  healthCardDesign: {
    backgroundColor: '#2563EB',
    borderRadius: 15,
    padding: 18,
    overflow: 'hidden',
  },

  healthCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  cardLabel: {
    color: '#DBEAFE',
    fontSize: 11,
  },

  cardNumber: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 6,
  },

  cardStatus: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  cardStatusText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },

  cardInformation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 25,
  },

  cardInfoValue: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 5,
  },

  cardDecoration: {
    position: 'absolute',
    right: 5,
    bottom: 15,
  },

  healthCardButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },

  downloadButton: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
  },

  downloadButtonText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
  },

  viewDetailsButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
  },

  viewDetailsButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },

  // No Health Card

  noHealthCard: {
    alignItems: 'center',
    paddingVertical: 15,
  },

  noHealthIcon: {
    width: 68,
    height: 68,
    borderRadius: 40,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },

  noHealthTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },

  requestContainer: {
    alignItems: 'center',
    width: '100%',
  },

  requestStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 13,
  },

  requestStatusText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'capitalize',
  },

  requestDescription: {
    color: COLORS.muted,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 18,
    marginTop: 10,
  },

  noHealthDescription: {
    color: COLORS.muted,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 18,
    marginTop: 10,
    marginBottom: 15,
  },

  healthRequestButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 17,
    paddingVertical: 12,
    marginTop: 15,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
  },

  healthRequestButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },

  // Doctor Summary

  doctorSummary: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    padding: 15,
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  doctorSummaryIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    backgroundColor: COLORS.blueLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  doctorSummaryTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },

  doctorSummaryDescription: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },

  // Footer

  footer: {
    alignItems: 'center',
    paddingVertical: 25,
  },

  footerTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },

  footerDescription: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },

  // Delete Modal

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },

  modalContent: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
  },

  modalIcon: {
    width: 55,
    height: 55,
    borderRadius: 30,
    backgroundColor: COLORS.redLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 13,
  },

  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },

  modalSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },

  modalDescription: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 18,
    marginBottom: 22,
  },

  modalButtons: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },

  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },

  cancelButtonText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
  },

  confirmButton: {
    flex: 1.5,
    backgroundColor: COLORS.red,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  confirmButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
});
