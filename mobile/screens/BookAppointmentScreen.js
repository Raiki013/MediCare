
import React, {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { doctorsAPI, appointmentsAPI } from '../services/api';

// ======================================================
// THEME
// ======================================================

const COLORS = {
  primary: '#286DF6',
  primaryDark: '#174FC5',
  navy: '#15315B',
  background: '#F3F6FC',
  white: '#FFFFFF',
  text: '#172B4D',
  secondary: '#71809A',
  muted: '#9AA8BC',
  border: '#E5EAF3',
  lightBlue: '#EEF4FF',
  green: '#159B62',
  lightGreen: '#EAF8F0',
  red: '#D94848',
  lightRed: '#FFF0F0',
  orange: '#E58B32',
  lightOrange: '#FFF6E9',
};

// ======================================================
// HELPERS
// ======================================================

const getLocalDateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDateOptions = (numberOfDays = 21) => {
  const dates = [];
  const today = new Date();

  for (let i = 0; i < numberOfDays; i += 1) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);

    dates.push({
      value: getLocalDateString(date),
      day: date.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNumber: date.getDate(),
      month: date.toLocaleDateString('en-US', { month: 'short' }),
      isToday: i === 0,
    });
  }

  return dates;
};

const formatDisplayDate = (dateString) => {
  if (!dateString) return '';

  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const formatTime = (time) => {
  if (!time) return '';

  const [hourString, minuteString] = time.split(':');
  const hour = Number(hourString);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${minuteString || '00'} ${suffix}`;
};

const formatCurrency = (amount) => {
  if (amount === null || amount === undefined || amount === '') {
    return 'Not specified';
  }

  const number = Number(amount);

  if (!Number.isFinite(number)) return 'Not specified';

  return `₱${number.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getInitials = (firstName, lastName) =>
  `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();

const extractDoctor = (response) =>
  response?.data?.data?.doctor || null;

const extractSlots = (response) => {
  const data = response?.data?.data;
  if (!data) return [];

  const normalizeSlot = (slot, forcedStatus) => {
    if (!slot?.startTime || !slot?.endTime) return null;

    const status = String(
      forcedStatus || slot.status || ''
    ).toLowerCase();

    const booked =
      slot.isBooked === true ||
      slot.booked === true ||
      ['booked', 'unavailable', 'reserved'].includes(status);

    return {
      ...slot,
      status: booked ? 'booked' : 'available',
      isBooked: booked,
    };
  };

  const combined = Array.isArray(data.slots)
    ? data.slots.map((slot) => normalizeSlot(slot))
    : [];

  const available = Array.isArray(data.availableSlots)
    ? data.availableSlots.map((slot) => normalizeSlot(slot, 'available'))
    : [];

  const booked = Array.isArray(data.bookedSlots)
    ? data.bookedSlots.map((slot) => normalizeSlot(slot, 'booked'))
    : [];

  const uniqueSlots = new Map();

  [...combined, ...available, ...booked]
    .filter(Boolean)
    .forEach((slot) => {
      const key = `${slot.startTime}-${slot.endTime}`;
      const existing = uniqueSlots.get(key);

      if (!existing || slot.isBooked) {
        uniqueSlots.set(key, slot);
      }
    });

  return Array.from(uniqueSlots.values()).sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );
};

const isSlotBooked = (slot) => {
  if (!slot) return false;

  const status = String(slot.status || '').toLowerCase();

  return (
    slot.isBooked === true ||
    slot.booked === true ||
    ['booked', 'unavailable', 'reserved'].includes(status)
  );
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  fallback;

const getSpecializationOptions = (doctor) => {
  const values = [];

  if (Array.isArray(doctor?.specializations)) {
    doctor.specializations.forEach((item) => {
      const value =
        typeof item === 'string'
          ? item
          : item?.name || item?.specialization || '';

      if (value && !values.includes(value)) {
        values.push(value);
      }
    });
  }

  if (
    doctor?.specialization &&
    !values.includes(doctor.specialization)
  ) {
    values.unshift(doctor.specialization);
  }

  return values;
};

// ======================================================
// REUSABLE COMPONENTS
// ======================================================

const SectionHeading = ({ title, subtitle, right }) => (
  <View style={styles.sectionHeading}>
    <View style={{ flex: 1 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!subtitle && (
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      )}
    </View>
    {right}
  </View>
);

const PrimaryButton = ({
  title,
  onPress,
  disabled = false,
  loading = false,
}) => (
  <Pressable
    onPress={onPress}
    disabled={disabled || loading}
    style={({ pressed }) => [
      styles.primaryButton,
      (disabled || loading) && styles.disabledButton,
      pressed && !disabled && styles.pressedButton,
    ]}
  >
    {loading ? (
      <ActivityIndicator color="#FFFFFF" />
    ) : (
      <Text style={styles.primaryButtonText}>{title}</Text>
    )}
  </Pressable>
);

const SecondaryButton = ({ title, onPress }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.secondaryButton,
      pressed && { opacity: 0.75 },
    ]}
  >
    <Text style={styles.secondaryButtonText}>{title}</Text>
  </Pressable>
);

const ProgressSteps = ({ currentStep }) => {
  const steps = ['Schedule', 'Details', 'Review'];

  return (
    <View style={styles.progressContainer}>
      {steps.map((step, index) => {
        const number = index + 1;
        const active = currentStep === number;
        const completed = currentStep > number;

        return (
          <Fragment key={step}>
            <View style={styles.progressItem}>
              <View
                style={[
                  styles.progressCircle,
                  (active || completed) && styles.progressCircleActive,
                ]}
              >
                <Text
                  style={[
                    styles.progressNumber,
                    (active || completed) && styles.progressNumberActive,
                  ]}
                >
                  {completed ? '✓' : number}
                </Text>
              </View>

              <Text
                style={[
                  styles.progressLabel,
                  active && styles.progressLabelActive,
                ]}
              >
                {step}
              </Text>
            </View>

            {index < steps.length - 1 && (
              <View
                style={[
                  styles.progressLine,
                  currentStep > number && styles.progressLineActive,
                ]}
              />
            )}
          </Fragment>
        );
      })}
    </View>
  );
};

const DateButton = ({ item, selected, onPress }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [
      styles.dateButton,
      selected && styles.selectedDateButton,
      pressed && { opacity: 0.8 },
    ]}
  >
    <Text style={[styles.dateDay, selected && styles.selectedDateText]}>
      {item.isToday ? 'Today' : item.day}
    </Text>

    <Text style={[styles.dateNumber, selected && styles.selectedDateText]}>
      {item.dayNumber}
    </Text>

    <Text
      style={[
        styles.dateMonth,
        selected && styles.selectedDateSubText,
      ]}
    >
      {item.month}
    </Text>

    {selected && <View style={styles.dateIndicator} />}
  </Pressable>
);

const TimeSlotButton = ({ slot, selected, onPress }) => {
  const booked = isSlotBooked(slot);

  return (
    <Pressable
      onPress={booked ? undefined : onPress}
      disabled={booked}
      style={({ pressed }) => [
        styles.timeSlot,
        booked && styles.bookedTimeSlot,
        selected && !booked && styles.selectedTimeSlot,
        pressed && !booked && !selected && { opacity: 0.75 },
      ]}
    >
      <View style={styles.timeSlotTop}>
        <Text
          style={[
            styles.timeSlotStart,
            booked && styles.bookedTimeText,
            selected && styles.selectedTimeText,
          ]}
        >
          {formatTime(slot.startTime)}
        </Text>

        <View
          style={[
            styles.slotStatusDot,
            booked
              ? styles.bookedDot
              : selected
                ? styles.selectedDot
                : styles.availableDot,
          ]}
        />
      </View>

      <Text
        style={[
          styles.timeSlotEnd,
          booked && styles.bookedTimeSubText,
          selected && styles.selectedTimeSubText,
        ]}
      >
        to {formatTime(slot.endTime)}
      </Text>

      <View
        style={[
          styles.slotStatusBadge,
          booked
            ? styles.bookedStatusBadge
            : selected
              ? styles.selectedStatusBadge
              : styles.availableStatusBadge,
        ]}
      >
        <Text
          style={[
            styles.slotStatusText,
            booked
              ? styles.bookedStatusText
              : selected
                ? styles.selectedStatusText
                : styles.availableStatusText,
          ]}
        >
          {booked ? 'BOOKED' : selected ? 'SELECTED' : 'AVAILABLE'}
        </Text>
      </View>
    </Pressable>
  );
};

// ======================================================
// MAIN SCREEN
// ======================================================

const BookAppointmentScreen = ({ navigation, route }) => {
  const doctorId =
    route?.params?.doctorId ||
    route?.params?.doctor?._id ||
    route?.params?.doctor?.id;

  const [doctor, setDoctor] = useState(null);
  const [doctorLoading, setDoctorLoading] = useState(true);
  const [doctorError, setDoctorError] = useState('');

  const [selectedDate, setSelectedDate] = useState(
    getLocalDateString(new Date())
  );

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');

  const [currentStep, setCurrentStep] = useState(1);
  const [timeFilter, setTimeFilter] = useState('all');

  const [specializationOpen, setSpecializationOpen] = useState(false);
  const [selectedSpecialization, setSelectedSpecialization] = useState('');

  const [bookingForm, setBookingForm] = useState({
    appointmentType: 'consultation',
    reason: '',
    symptoms: '',
  });

  const [submitting, setSubmitting] = useState(false);

  const dateOptions = useMemo(() => getDateOptions(21), []);
  const availabilityRequestId = useRef(0);

  const specializationOptions = useMemo(
    () => getSpecializationOptions(doctor),
    [doctor]
  );

  useEffect(() => {
    if (specializationOptions.length) {
      setSelectedSpecialization((previous) =>
        specializationOptions.includes(previous)
          ? previous
          : specializationOptions[0]
      );
    } else {
      setSelectedSpecialization('');
    }
  }, [specializationOptions]);

  // ----------------------------------------------------
  // LOAD DOCTOR
  // ----------------------------------------------------

  const loadDoctor = useCallback(async () => {
    if (!doctorId) {
      setDoctorError('No doctor was selected.');
      setDoctorLoading(false);
      return;
    }

    try {
      setDoctorLoading(true);
      setDoctorError('');

      const response = await doctorsAPI.getById(doctorId);
      const doctorInfo = extractDoctor(response);

      if (!doctorInfo) {
        throw new Error('Doctor information was not found.');
      }

      if (doctorInfo.role && doctorInfo.role !== 'doctor') {
        throw new Error('The selected account is not a doctor.');
      }

      if (doctorInfo.isActive === false) {
        throw new Error('This doctor account is currently inactive.');
      }

      setDoctor(doctorInfo);
    } catch (error) {
      setDoctor(null);
      setDoctorError(
        getErrorMessage(error, 'Unable to load doctor information.')
      );
    } finally {
      setDoctorLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    loadDoctor();
  }, [loadDoctor]);

  // ----------------------------------------------------
  // LOAD AVAILABILITY
  // ----------------------------------------------------

  const loadAvailability = useCallback(async () => {
    if (!doctorId || !selectedDate) {
      setAvailableSlots([]);
      return;
    }

    const requestId = ++availabilityRequestId.current;

    try {
      setSlotsLoading(true);
      setSlotsError('');
      setSelectedSlot(null);

      const response = await appointmentsAPI.getAvailability(
        doctorId,
        selectedDate
      );

      if (requestId !== availabilityRequestId.current) return;

      setAvailableSlots(extractSlots(response));
    } catch (error) {
      if (requestId !== availabilityRequestId.current) return;

      setAvailableSlots([]);
      setSlotsError(
        getErrorMessage(
          error,
          'Unable to load appointment availability.'
        )
      );
    } finally {
      if (requestId === availabilityRequestId.current) {
        setSlotsLoading(false);
      }
    }
  }, [doctorId, selectedDate]);

  useEffect(() => {
    loadAvailability();

    return () => {
      availabilityRequestId.current += 1;
    };
  }, [loadAvailability]);

  // ----------------------------------------------------
  // FILTER SLOTS
  // ----------------------------------------------------

  const filteredSlots = useMemo(() => {
    return availableSlots.filter((slot) => {
      if (!slot?.startTime || !slot?.endTime) return false;

      const hour = Number(slot.startTime.split(':')[0]);

      if (timeFilter === 'morning') return hour < 12;
      if (timeFilter === 'afternoon') return hour >= 12;

      return true;
    });
  }, [availableSlots, timeFilter]);

  const morningSlots = filteredSlots.filter(
    (slot) => Number(slot.startTime.split(':')[0]) < 12
  );

  const afternoonSlots = filteredSlots.filter(
    (slot) => Number(slot.startTime.split(':')[0]) >= 12
  );

  const availableCount = filteredSlots.filter(
    (slot) => !isSlotBooked(slot)
  ).length;

  const bookedCount = filteredSlots.filter(isSlotBooked).length;

  // ----------------------------------------------------
  // HANDLERS
  // ----------------------------------------------------

  const updateForm = (name, value) => {
    setBookingForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleDateChange = (date) => {
    if (date === selectedDate) return;

    setSelectedDate(date);
    setSelectedSlot(null);
  };

  const handleSlotSelection = (slot) => {
    if (isSlotBooked(slot)) return;
    setSelectedSlot(slot);
  };

  const handleNextStep = () => {
    if (currentStep === 1) {
      if (!selectedDate || !selectedSlot) {
        Alert.alert(
          'Select an Appointment',
          'Please select an available date and time.'
        );
        return;
      }

      if (isSlotBooked(selectedSlot)) {
        Alert.alert(
          'Time Already Booked',
          'Please select another appointment time.'
        );
        setSelectedSlot(null);
        loadAvailability();
        return;
      }
    }

    if (currentStep === 2 && !bookingForm.reason.trim()) {
      Alert.alert(
        'Missing Information',
        'Please provide a reason for your visit.'
      );
      return;
    }

    setCurrentStep((previous) => Math.min(previous + 1, 3));
  };

  const handlePreviousStep = () => {
    setCurrentStep((previous) => Math.max(previous - 1, 1));
  };

  // ----------------------------------------------------
  // SUBMIT BOOKING
  // ----------------------------------------------------

  const handleSubmitBooking = async () => {
    if (submitting) return;

    if (!doctorId || !selectedDate || !selectedSlot) {
      Alert.alert(
        'Incomplete Appointment',
        'Please select a doctor, date, and time.'
      );
      return;
    }

    if (isSlotBooked(selectedSlot)) {
      Alert.alert(
        'Time Already Booked',
        'Please select another appointment time.'
      );
      setSelectedSlot(null);
      setCurrentStep(1);
      loadAvailability();
      return;
    }

    if (!bookingForm.reason.trim()) {
      Alert.alert(
        'Missing Information',
        'Please provide a reason for your visit.'
      );
      setCurrentStep(2);
      return;
    }

    const symptoms = bookingForm.symptoms
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const appointmentData = {
      doctorId,
      appointmentDate: selectedDate,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
      appointmentType: bookingForm.appointmentType,
      reason: bookingForm.reason.trim(),
      symptoms,
      ...(doctor?.department
        ? { department: doctor.department }
        : {}),
    };

    try {
      setSubmitting(true);

      const response = await appointmentsAPI.create(appointmentData);
      const createdAppointment = response?.data?.data?.appointment;

      if (!response?.data?.success || !createdAppointment) {
        throw new Error(
          response?.data?.message ||
          'The server did not confirm the appointment.'
        );
      }

      Alert.alert(
        'Appointment Submitted',
        'Your appointment has been successfully submitted.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Unable to book your appointment.'
      );

      Alert.alert('Booking Failed', message);

      const lowerMessage = message.toLowerCase();

      if (
        lowerMessage.includes('booked') ||
        lowerMessage.includes('available') ||
        lowerMessage.includes('slot') ||
        error?.response?.status === 409
      ) {
        setSelectedSlot(null);
        setCurrentStep(1);
        loadAvailability();
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ====================================================
  // LOADING
  // ====================================================

  if (doctorLoading) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <StatusBar
          backgroundColor={COLORS.background}
          barStyle="dark-content"
        />

        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>
            Loading doctor information...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ====================================================
  // ERROR
  // ====================================================

  if (doctorError || !doctor) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <StatusBar
          backgroundColor={COLORS.background}
          barStyle="dark-content"
        />

        <View style={styles.errorCard}>
          <View style={styles.errorIconCircle}>
            <Text style={styles.errorIcon}>!</Text>
          </View>

          <Text style={styles.errorTitle}>Doctor Not Found</Text>

          <Text style={styles.errorMessage}>
            {doctorError || 'Unable to load doctor details.'}
          </Text>

          <PrimaryButton
            title="Try Again"
            onPress={loadDoctor}
          />

          <SecondaryButton
            title="Go Back"
            onPress={() => navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  // ====================================================
  // MAIN UI
  // ====================================================

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="dark-content"
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* HEADER */}

        <View style={styles.header}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>‹</Text>
          </Pressable>

          <View style={{ flex: 1 }}>
            <Text style={styles.headerEyebrow}>PATIENT SERVICES</Text>
            <Text style={styles.headerTitle}>Book Appointment</Text>
            <Text style={styles.headerSubtitle}>
              Schedule your healthcare visit
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>✚</Text>
          </View>
        </View>

        {/* DOCTOR CARD */}

        <View style={styles.doctorCard}>
          <View style={styles.doctorTop}>
            <View style={styles.doctorAvatar}>
              <Text style={styles.doctorAvatarText}>
                {getInitials(doctor.firstName, doctor.lastName)}
              </Text>
            </View>

            <View style={styles.doctorInformation}>
              <View style={styles.doctorBadge}>
                <Text style={styles.doctorBadgeText}>YOUR DOCTOR</Text>
              </View>

              <Text style={styles.doctorName}>
                Dr. {doctor.firstName} {doctor.lastName}
              </Text>

              <View style={styles.specializationContainer}>
                <Pressable
                  onPress={() =>
                    specializationOptions.length > 1 &&
                    setSpecializationOpen((previous) => !previous)
                  }
                  style={styles.specializationDropdown}
                >
                  <Text style={styles.doctorSpecialization}>
                    {selectedSpecialization ||
                      doctor.specialization ||
                      'General Practice'}
                  </Text>

                  {specializationOptions.length > 1 && (
                    <Text style={styles.dropdownArrow}>
                      {specializationOpen ? '▲' : '▼'}
                    </Text>
                  )}
                </Pressable>

                {specializationOpen &&
                  specializationOptions.length > 1 && (
                    <View style={styles.specializationOptions}>
                      {specializationOptions.map((specialization) => {
                        const selected =
                          selectedSpecialization === specialization;

                        return (
                          <Pressable
                            key={specialization}
                            onPress={() => {
                              setSelectedSpecialization(specialization);
                              setSpecializationOpen(false);
                            }}
                            style={[
                              styles.specializationOption,
                              selected &&
                                styles.selectedSpecializationOption,
                            ]}
                          >
                            <Text
                              style={[
                                styles.specializationOptionText,
                                selected &&
                                  styles.selectedSpecializationOptionText,
                              ]}
                            >
                              {specialization}
                            </Text>

                            {selected && (
                              <Text style={styles.specializationCheck}>
                                ✓
                              </Text>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
              </View>
            </View>
          </View>

          <View style={styles.doctorDivider} />

          <View style={styles.doctorDetailsRow}>
            <View style={styles.doctorDetail}>
              <Text style={styles.detailLabel}>EXPERIENCE</Text>
              <Text style={styles.detailValue}>
                {doctor.experience
                  ? `${doctor.experience} years`
                  : 'Not specified'}
              </Text>
            </View>

            <View style={styles.doctorDetailDivider} />

            <View style={styles.doctorDetail}>
              <Text style={styles.detailLabel}>CONSULTATION FEE</Text>
              <Text style={styles.feeValue}>
                {formatCurrency(doctor.consultationFee)}
              </Text>
            </View>
          </View>

          {!!doctor.department && (
            <View style={styles.doctorExtraInfo}>
              <Text style={styles.detailLabel}>DEPARTMENT</Text>
              <Text style={styles.detailValue}>{doctor.department}</Text>
            </View>
          )}
        </View>

        {/* PROGRESS */}

        <View style={styles.progressCard}>
          <ProgressSteps currentStep={currentStep} />
        </View>

        {/* ==============================================
            STEP 1: DATE AND TIME
        ============================================== */}

        {currentStep === 1 && (
          <View style={styles.card}>
            <SectionHeading
              title="Choose your schedule"
              subtitle="Select your preferred date and available time."
            />

            <View style={styles.sectionLabelRow}>
              <Text style={styles.inputLabel}>Appointment Date</Text>
              <Text style={styles.smallHint}>Next 21 days</Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dateList}
            >
              {dateOptions.map((item) => (
                <DateButton
                  key={item.value}
                  item={item}
                  selected={selectedDate === item.value}
                  onPress={() => handleDateChange(item.value)}
                />
              ))}
            </ScrollView>

            <View style={styles.selectedDateBanner}>
              <View style={styles.calendarIcon}>
                <Text style={styles.calendarIconText}>▦</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectedDateCaption}>
                  SELECTED DATE
                </Text>
                <Text style={styles.selectedDateTextLabel}>
                  {formatDisplayDate(selectedDate)}
                </Text>
              </View>
            </View>

            <View style={styles.slotHeader}>
              <View>
                <Text style={styles.inputLabel}>Available Times</Text>
                <Text style={styles.slotHeaderSubtitle}>
                  Tap an available time to select it
                </Text>
              </View>

              <Pressable
                onPress={loadAvailability}
                style={styles.refreshButton}
              >
                <Text style={styles.refreshText}>↻ Refresh</Text>
              </Pressable>
            </View>

            {/* FILTERS */}

            <View style={styles.filterContainer}>
              {[
                { label: 'All Times', value: 'all' },
                { label: 'Morning', value: 'morning' },
                { label: 'Afternoon', value: 'afternoon' },
              ].map((filter) => (
                <Pressable
                  key={filter.value}
                  onPress={() => setTimeFilter(filter.value)}
                  style={[
                    styles.filterButton,
                    timeFilter === filter.value &&
                      styles.activeFilterButton,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterText,
                      timeFilter === filter.value &&
                        styles.activeFilterText,
                    ]}
                  >
                    {filter.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* SLOT LEGEND */}

            <View style={styles.slotLegend}>
              <View style={styles.legendItem}>
                <View style={styles.availableLegendDot} />
                <Text style={styles.legendText}>Available</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={styles.bookedLegendDot} />
                <Text style={styles.legendText}>Booked</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={styles.selectedLegendDot} />
                <Text style={styles.legendText}>Selected</Text>
              </View>
            </View>

            {/* COUNTS */}

            {!slotsLoading && !slotsError && (
              <View style={styles.slotCountContainer}>
                <View style={styles.slotCountItem}>
                  <Text style={styles.availableCount}>
                    {availableCount}
                  </Text>
                  <Text style={styles.slotCountLabel}>Available</Text>
                </View>

                <View style={styles.slotCountDivider} />

                <View style={styles.slotCountItem}>
                  <Text style={styles.bookedCount}>{bookedCount}</Text>
                  <Text style={styles.slotCountLabel}>Booked</Text>
                </View>

                <View style={styles.slotCountDivider} />

                <View style={styles.slotCountItem}>
                  <Text style={styles.totalCount}>
                    {filteredSlots.length}
                  </Text>
                  <Text style={styles.slotCountLabel}>Total</Text>
                </View>
              </View>
            )}

            {/* SLOT RESULTS */}

            {slotsLoading ? (
              <View style={styles.slotsMessage}>
                <ActivityIndicator
                  size="large"
                  color={COLORS.primary}
                />
                <Text style={styles.loadingText}>
                  Checking appointment availability...
                </Text>
              </View>
            ) : slotsError ? (
              <View style={styles.emptySlots}>
                <Text style={styles.emptySlotsIcon}>!</Text>
                <Text style={styles.emptySlotsTitle}>
                  Unable to Load Availability
                </Text>
                <Text style={styles.emptySlotsText}>{slotsError}</Text>
                <SecondaryButton
                  title="Try Again"
                  onPress={loadAvailability}
                />
              </View>
            ) : filteredSlots.length === 0 ? (
              <View style={styles.emptySlots}>
                <Text style={styles.emptySlotsIcon}>◷</Text>
                <Text style={styles.emptySlotsTitle}>
                  No Appointment Slots
                </Text>
                <Text style={styles.emptySlotsText}>
                  No appointment times were returned for this date.
                  Please choose another date or time period.
                </Text>
              </View>
            ) : (
              <View>
                {morningSlots.length > 0 && (
                  <View style={styles.slotSection}>
                    <View style={styles.slotSectionHeading}>
                      <Text style={styles.slotSectionIcon}>☀</Text>
                      <Text style={styles.slotSectionTitle}>
                        Morning Sessions
                      </Text>
                      <Text style={styles.slotSectionTime}>
                        Before 12 PM
                      </Text>
                    </View>

                    <View style={styles.slotGrid}>
                      {morningSlots.map((slot, index) => (
                        <TimeSlotButton
                          key={`${slot.startTime}-${slot.endTime}-${index}`}
                          slot={slot}
                          selected={
                            !isSlotBooked(slot) &&
                            selectedSlot?.startTime === slot.startTime &&
                            selectedSlot?.endTime === slot.endTime
                          }
                          onPress={() => handleSlotSelection(slot)}
                        />
                      ))}
                    </View>
                  </View>
                )}

                {afternoonSlots.length > 0 && (
                  <View style={styles.slotSection}>
                    <View style={styles.slotSectionHeading}>
                      <Text style={styles.slotSectionIcon}>◐</Text>
                      <Text style={styles.slotSectionTitle}>
                        Afternoon Sessions
                      </Text>
                      <Text style={styles.slotSectionTime}>
                        12 PM onwards
                      </Text>
                    </View>

                    <View style={styles.slotGrid}>
                      {afternoonSlots.map((slot, index) => (
                        <TimeSlotButton
                          key={`${slot.startTime}-${slot.endTime}-${index}`}
                          slot={slot}
                          selected={
                            !isSlotBooked(slot) &&
                            selectedSlot?.startTime === slot.startTime &&
                            selectedSlot?.endTime === slot.endTime
                          }
                          onPress={() => handleSlotSelection(slot)}
                        />
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* SELECTED APPOINTMENT */}

            {selectedSlot && (
              <View style={styles.selectedSummary}>
                <View style={styles.selectedSummaryIcon}>
                  <Text style={styles.selectedSummaryCheck}>✓</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.selectedSummaryTitle}>
                    Appointment Selected
                  </Text>
                  <Text style={styles.selectedSummaryText}>
                    {formatDisplayDate(selectedDate)}
                  </Text>
                  <Text style={styles.selectedSummaryTime}>
                    {formatTime(selectedSlot.startTime)} –{' '}
                    {formatTime(selectedSlot.endTime)}
                  </Text>
                </View>
              </View>
            )}

            <PrimaryButton
              title="Continue to Details  →"
              onPress={handleNextStep}
              disabled={
                !selectedSlot ||
                isSlotBooked(selectedSlot) ||
                slotsLoading
              }
            />
          </View>
        )}

        {/* ==============================================
            STEP 2: APPOINTMENT DETAILS
        ============================================== */}

        {currentStep === 2 && (
          <View style={styles.card}>
            <SectionHeading
              title="Visit Information"
              subtitle="Tell us a little about your appointment."
            />

            <Text style={styles.inputLabel}>Appointment Type</Text>

            <View style={styles.appointmentTypes}>
              {[
                {
                  label: 'Consultation',
                  description: 'First-time visit',
                  value: 'consultation',
                  icon: '✚',
                },
                {
                  label: 'Follow-up',
                  description: 'Return visit',
                  value: 'follow_up',
                  icon: '↻',
                },
                {
                  label: 'Checkup',
                  description: 'Routine care',
                  value: 'checkup',
                  icon: '♡',
                },
                {
                  label: 'Emergency',
                  description: 'Urgent care',
                  value: 'emergency',
                  icon: '!',
                },
              ].map((option) => {
                const selected =
                  bookingForm.appointmentType === option.value;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() =>
                      updateForm('appointmentType', option.value)
                    }
                    style={[
                      styles.appointmentTypeCard,
                      selected && styles.selectedAppointmentTypeCard,
                    ]}
                  >
                    <View
                      style={[
                        styles.appointmentTypeIcon,
                        selected && styles.selectedAppointmentTypeIcon,
                      ]}
                    >
                      <Text
                        style={[
                          styles.appointmentTypeIconText,
                          selected &&
                            styles.selectedAppointmentTypeIconText,
                        ]}
                      >
                        {option.icon}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.appointmentTypeLabel,
                          selected &&
                            styles.selectedAppointmentTypeLabel,
                        ]}
                      >
                        {option.label}
                      </Text>
                      <Text style={styles.appointmentTypeDescription}>
                        {option.description}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.radioCircle,
                        selected && styles.radioCircleActive,
                      ]}
                    >
                      {selected && <View style={styles.radioInner} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.inputLabel}>Reason for Visit *</Text>

            <TextInput
              value={bookingForm.reason}
              onChangeText={(value) => updateForm('reason', value)}
              placeholder="Describe the reason for your appointment..."
              placeholderTextColor={COLORS.muted}
              multiline
              textAlignVertical="top"
              style={[styles.textInput, styles.reasonInput]}
              maxLength={1000}
            />

            <Text style={styles.characterCount}>
              {bookingForm.reason.length}/1000
            </Text>

            <Text style={styles.inputLabel}>
              Symptoms <Text style={styles.optionalLabel}>(Optional)</Text>
            </Text>

            <TextInput
              value={bookingForm.symptoms}
              onChangeText={(value) => updateForm('symptoms', value)}
              placeholder="e.g. Fever, headache, cough..."
              placeholderTextColor={COLORS.muted}
              style={styles.textInput}
              maxLength={500}
            />

            <Text style={styles.helperText}>
              Separate multiple symptoms with commas.
            </Text>

            <View style={styles.buttonRow}>
              <View style={styles.buttonHalf}>
                <SecondaryButton
                  title="← Back"
                  onPress={handlePreviousStep}
                />
              </View>

              <View style={styles.buttonHalf}>
                <PrimaryButton
                  title="Continue  →"
                  onPress={handleNextStep}
                  disabled={!bookingForm.reason.trim()}
                />
              </View>
            </View>
          </View>
        )}

        {/* ==============================================
            STEP 3: REVIEW
        ============================================== */}

        {currentStep === 3 && (
          <View style={styles.card}>
            <SectionHeading
              title="Review Your Appointment"
              subtitle="Make sure everything is correct before submitting."
            />

            <View style={styles.reviewDoctor}>
              <View style={styles.reviewDoctorAvatar}>
                <Text style={styles.reviewDoctorInitials}>
                  {getInitials(doctor.firstName, doctor.lastName)}
                </Text>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.reviewDoctorName}>
                  Dr. {doctor.firstName} {doctor.lastName}
                </Text>
                <Text style={styles.reviewDoctorSpecialty}>
                  {selectedSpecialization ||
                    doctor.specialization ||
                    'General Practice'}
                </Text>
              </View>

              <View style={styles.reviewVerified}>
                <Text style={styles.reviewVerifiedText}>✓</Text>
              </View>
            </View>

            <Text style={styles.reviewSectionLabel}>
              APPOINTMENT SCHEDULE
            </Text>

            <View style={styles.reviewSchedule}>
              <View style={styles.reviewScheduleItem}>
                <Text style={styles.reviewScheduleIcon}>▦</Text>
                <View>
                  <Text style={styles.reviewLabel}>Date</Text>
                  <Text style={styles.reviewValue}>
                    {formatDisplayDate(selectedDate)}
                  </Text>
                </View>
              </View>

              <View style={styles.reviewScheduleItem}>
                <Text style={styles.reviewScheduleIcon}>◷</Text>
                <View>
                  <Text style={styles.reviewLabel}>Time</Text>
                  <Text style={styles.reviewValue}>
                    {formatTime(selectedSlot?.startTime)} –{' '}
                    {formatTime(selectedSlot?.endTime)}
                  </Text>
                </View>
              </View>

              <View style={styles.reviewScheduleItem}>
                <Text style={styles.reviewScheduleIcon}>✚</Text>
                <View>
                  <Text style={styles.reviewLabel}>Appointment Type</Text>
                  <Text style={styles.reviewValue}>
                    {bookingForm.appointmentType.replace('_', ' ')}
                  </Text>
                </View>
              </View>

              <View style={styles.reviewScheduleItem}>
                <Text style={styles.reviewScheduleIcon}>₱</Text>
                <View>
                  <Text style={styles.reviewLabel}>
                    Consultation Fee
                  </Text>
                  <Text style={styles.reviewFee}>
                    {formatCurrency(doctor.consultationFee)}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.reviewSectionLabel}>
              VISIT INFORMATION
            </Text>

            <View style={styles.reviewInformation}>
              <Text style={styles.reviewLabel}>Reason for Visit</Text>
              <Text style={styles.reviewReason}>
                {bookingForm.reason}
              </Text>

              {!!bookingForm.symptoms.trim() && (
                <View style={styles.symptomsContainer}>
                  <Text style={styles.reviewLabel}>Symptoms</Text>
                  <View style={styles.symptomList}>
                    {bookingForm.symptoms
                      .split(',')
                      .map((symptom) => symptom.trim())
                      .filter(Boolean)
                      .map((symptom, index) => (
                        <View
                          key={`${symptom}-${index}`}
                          style={styles.symptomChip}
                        >
                          <Text style={styles.symptomText}>
                            {symptom}
                          </Text>
                        </View>
                      ))}
                  </View>
                </View>
              )}
            </View>

            <View style={styles.noticeBox}>
              <Text style={styles.noticeIcon}>ⓘ</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.noticeTitle}>
                  Before You Confirm
                </Text>
                <Text style={styles.noticeText}>
                  Your appointment will be submitted to the hospital.
                  Please verify your selected doctor, date, time, and
                  visit information.
                </Text>
              </View>
            </View>

            <View style={styles.buttonRow}>
              <View style={styles.buttonHalf}>
                <SecondaryButton
                  title="← Back"
                  onPress={handlePreviousStep}
                />
              </View>

              <View style={styles.buttonHalf}>
                <PrimaryButton
                  title="Confirm Booking"
                  onPress={handleSubmitBooking}
                  loading={submitting}
                  disabled={submitting}
                />
              </View>
            </View>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerIcon}>✚</Text>
          <Text style={styles.footerText}>
            Hospital Patient Application
          </Text>
          <Text style={styles.footerSubtext}>
            Your health, our priority.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ======================================================
// STYLES
// ======================================================

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 17,
    paddingTop: 12,
    paddingBottom: 35,
  },

  centeredContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  loadingCard: {
    backgroundColor: COLORS.white,
    width: '100%',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
  },

  loadingText: {
    fontSize: 13,
    color: COLORS.secondary,
    marginTop: 13,
    textAlign: 'center',
  },

  errorCard: {
    width: '100%',
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 25,
    alignItems: 'center',
  },

  errorIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.lightRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  errorIcon: {
    color: COLORS.red,
    fontSize: 28,
    fontWeight: '800',
  },

  errorTitle: {
    fontSize: 21,
    color: COLORS.text,
    fontWeight: '800',
    marginBottom: 8,
  },

  errorMessage: {
    color: COLORS.secondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 15,
  },

  // HEADER

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },

  backButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },

  backButtonText: {
    color: COLORS.navy,
    fontSize: 32,
    lineHeight: 36,
    marginTop: -4,
  },

  headerEyebrow: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 3,
  },

  headerTitle: {
    color: COLORS.text,
    fontSize: 21,
    fontWeight: '800',
  },

  headerSubtitle: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 3,
  },

  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.lightBlue,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },

  headerIconText: {
    color: COLORS.primary,
    fontSize: 23,
    fontWeight: '800',
  },

  // DOCTOR CARD

  doctorCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 17,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E9EEF7',
  },

  doctorTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  doctorAvatar: {
    width: 65,
    height: 65,
    borderRadius: 19,
    backgroundColor: COLORS.lightBlue,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 13,
  },

  doctorAvatarText: {
    color: COLORS.primary,
    fontSize: 22,
    fontWeight: '800',
  },

  doctorInformation: {
    flex: 1,
  },

  doctorBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.lightGreen,
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    marginBottom: 5,
  },

  doctorBadgeText: {
    color: COLORS.green,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.7,
  },

  doctorName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },

  specializationContainer: {
    marginTop: 6,
    zIndex: 5,
  },

  specializationDropdown: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.lightBlue,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  doctorSpecialization: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },

  dropdownArrow: {
    color: COLORS.primary,
    fontSize: 9,
    marginLeft: 8,
  },

  specializationOptions: {
    marginTop: 5,
    backgroundColor: COLORS.white,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },

  specializationOption: {
    minHeight: 39,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F4F9',
  },

  selectedSpecializationOption: {
    backgroundColor: COLORS.lightBlue,
  },

  specializationOptionText: {
    color: COLORS.text,
    fontSize: 12,
  },

  selectedSpecializationOptionText: {
    color: COLORS.primary,
    fontWeight: '800',
  },

  specializationCheck: {
    color: COLORS.primary,
    fontWeight: '800',
  },

  doctorDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 15,
  },

  doctorDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  doctorDetail: {
    flex: 1,
  },

  doctorDetailDivider: {
    width: 1,
    height: 33,
    backgroundColor: COLORS.border,
    marginHorizontal: 13,
  },

  detailLabel: {
    fontSize: 9,
    color: COLORS.secondary,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 5,
  },

  detailValue: {
    fontSize: 12,
    color: COLORS.text,
    fontWeight: '700',
  },

  feeValue: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '800',
  },

  doctorExtraInfo: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 13,
    paddingTop: 12,
  },

  // PROGRESS

  progressCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    paddingVertical: 17,
    paddingHorizontal: 13,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E9EEF7',
  },

  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  progressItem: {
    alignItems: 'center',
    flex: 1,
  },

  progressCircle: {
    width: 31,
    height: 31,
    borderRadius: 16,
    backgroundColor: '#EDF1F7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  progressCircleActive: {
    backgroundColor: COLORS.primary,
  },

  progressNumber: {
    color: COLORS.secondary,
    fontSize: 12,
    fontWeight: '800',
  },

  progressNumberActive: {
    color: COLORS.white,
  },

  progressLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 6,
    fontWeight: '600',
  },

  progressLabelActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },

  progressLine: {
    height: 2,
    flex: 0.55,
    backgroundColor: COLORS.border,
    marginBottom: 19,
  },

  progressLineActive: {
    backgroundColor: COLORS.primary,
  },

  // GENERAL CARDS

  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 17,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E9EEF7',
  },

  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 21,
  },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },

  sectionSubtitle: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 17,
  },

  sectionLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  inputLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 10,
    marginTop: 8,
  },

  smallHint: {
    color: COLORS.muted,
    fontSize: 10,
    marginBottom: 10,
  },

  // DATE SELECTOR

  dateList: {
    paddingTop: 3,
    paddingBottom: 9,
    paddingRight: 5,
  },

  dateButton: {
    width: 58,
    height: 83,
    borderRadius: 13,
    backgroundColor: '#F8FAFD',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    overflow: 'hidden',
  },

  selectedDateButton: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  dateDay: {
    fontSize: 10,
    color: COLORS.secondary,
    fontWeight: '700',
  },

  dateNumber: {
    fontSize: 21,
    color: COLORS.text,
    fontWeight: '800',
    marginVertical: 3,
  },

  dateMonth: {
    fontSize: 10,
    color: COLORS.secondary,
  },

  selectedDateText: {
    color: COLORS.white,
  },

  selectedDateSubText: {
    color: '#DBEAFE',
  },

  dateIndicator: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.white,
    position: 'absolute',
    bottom: 5,
  },

  selectedDateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lightBlue,
    borderRadius: 12,
    padding: 12,
    marginTop: 5,
    marginBottom: 17,
  },

  calendarIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  calendarIconText: {
    color: COLORS.primary,
    fontSize: 19,
    fontWeight: '800',
  },

  selectedDateCaption: {
    color: COLORS.primary,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 4,
  },

  selectedDateTextLabel: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '800',
  },

  // TIME FILTER

  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  slotHeaderSubtitle: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: -5,
    marginBottom: 8,
  },

  refreshButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: COLORS.lightBlue,
    borderRadius: 9,
  },

  refreshText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
  },

  filterContainer: {
    flexDirection: 'row',
    marginBottom: 13,
  },

  filterButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginRight: 7,
    backgroundColor: COLORS.white,
  },

  activeFilterButton: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  filterText: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: '700',
  },

  activeFilterText: {
    color: COLORS.white,
  },

  // SLOT LEGEND AND COUNTS

  slotLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: 13,
  },

  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
    marginBottom: 4,
  },

  availableLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.green,
    marginRight: 5,
  },

  bookedLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.red,
    marginRight: 5,
  },

  selectedLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginRight: 5,
  },

  legendText: {
    color: COLORS.secondary,
    fontSize: 10,
  },

  slotCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFD',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 17,
  },

  slotCountItem: {
    flex: 1,
    alignItems: 'center',
  },

  availableCount: {
    color: COLORS.green,
    fontSize: 19,
    fontWeight: '800',
  },

  bookedCount: {
    color: COLORS.red,
    fontSize: 19,
    fontWeight: '800',
  },

  totalCount: {
    color: COLORS.primary,
    fontSize: 19,
    fontWeight: '800',
  },

  slotCountLabel: {
    color: COLORS.secondary,
    fontSize: 9,
    marginTop: 3,
    fontWeight: '600',
  },

  slotCountDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.border,
  },

  // TIME SLOTS

  slotSection: {
    marginBottom: 17,
  },

  slotSectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  slotSectionIcon: {
    color: COLORS.primary,
    fontSize: 16,
    marginRight: 7,
  },

  slotSectionTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
  },

  slotSectionTime: {
    color: COLORS.muted,
    fontSize: 9,
  },

  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  timeSlot: {
    width: '48.5%',
    minHeight: 95,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CBEBD8',
    backgroundColor: '#F3FBF6',
    padding: 11,
    marginBottom: 9,
  },

  selectedTimeSlot: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  bookedTimeSlot: {
    backgroundColor: COLORS.lightRed,
    borderColor: '#F3D0D0',
  },

  timeSlotTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  timeSlotStart: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },

  timeSlotEnd: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 5,
  },

  bookedTimeText: {
    color: '#A72D2D',
  },

  bookedTimeSubText: {
    color: '#BA5555',
  },

  selectedTimeText: {
    color: COLORS.white,
  },

  selectedTimeSubText: {
    color: '#DCE8FF',
  },

  slotStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },

  availableDot: {
    backgroundColor: COLORS.green,
  },

  bookedDot: {
    backgroundColor: COLORS.red,
  },

  selectedDot: {
    backgroundColor: COLORS.white,
  },

  slotStatusBadge: {
    alignSelf: 'flex-start',
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    marginTop: 9,
  },

  availableStatusBadge: {
    backgroundColor: '#DDF5E7',
  },

  bookedStatusBadge: {
    backgroundColor: '#F9DADA',
  },

  selectedStatusBadge: {
    backgroundColor: COLORS.primaryDark,
  },

  slotStatusText: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },

  availableStatusText: {
    color: '#147747',
  },

  bookedStatusText: {
    color: '#A72D2D',
  },

  selectedStatusText: {
    color: COLORS.white,
  },

  // SLOT EMPTY AND LOADING

  slotsMessage: {
    paddingVertical: 35,
    alignItems: 'center',
  },

  emptySlots: {
    padding: 20,
    borderRadius: 14,
    backgroundColor: '#F8FAFD',
    alignItems: 'center',
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  emptySlotsIcon: {
    color: COLORS.orange,
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 8,
  },

  emptySlotsTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },

  emptySlotsText: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 7,
    marginBottom: 10,
  },

  // SELECTED SUMMARY

  selectedSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lightGreen,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#CBEBD8',
    padding: 13,
    marginBottom: 15,
  },

  selectedSummaryIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  selectedSummaryCheck: {
    color: COLORS.green,
    fontSize: 18,
    fontWeight: '900',
  },

  selectedSummaryTitle: {
    color: '#147747',
    fontSize: 12,
    fontWeight: '800',
  },

  selectedSummaryText: {
    color: '#4A8065',
    fontSize: 10,
    marginTop: 3,
  },

  selectedSummaryTime: {
    color: '#147747',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 3,
  },

  // BUTTONS

  primaryButton: {
    minHeight: 49,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginTop: 12,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },

  disabledButton: {
    backgroundColor: '#A9B8D0',
  },

  pressedButton: {
    backgroundColor: COLORS.primaryDark,
  },

  secondaryButton: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginTop: 10,
  },

  secondaryButtonText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },

  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },

  buttonHalf: {
    width: '48%',
  },

  // APPOINTMENT TYPE

  appointmentTypes: {
    marginBottom: 10,
  },

  appointmentTypeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFD',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 11,
    marginBottom: 8,
  },

  selectedAppointmentTypeCard: {
    backgroundColor: COLORS.lightBlue,
    borderColor: COLORS.primary,
  },

  appointmentTypeIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EEF1F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  selectedAppointmentTypeIcon: {
    backgroundColor: '#DCE8FF',
  },

  appointmentTypeIconText: {
    color: COLORS.secondary,
    fontSize: 17,
    fontWeight: '800',
  },

  selectedAppointmentTypeIconText: {
    color: COLORS.primary,
  },

  appointmentTypeLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },

  selectedAppointmentTypeLabel: {
    color: COLORS.primary,
  },

  appointmentTypeDescription: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 3,
  },

  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#B6C1D0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  radioCircleActive: {
    borderColor: COLORS.primary,
  },

  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },

  // INPUTS

  textInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 12,
    backgroundColor: '#FAFBFD',
  },

  reasonInput: {
    minHeight: 115,
  },

  characterCount: {
    textAlign: 'right',
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 5,
  },

  optionalLabel: {
    color: COLORS.muted,
    fontWeight: '400',
  },

  helperText: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 6,
    marginBottom: 10,
  },

  // REVIEW

  reviewDoctor: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lightBlue,
    borderRadius: 13,
    padding: 13,
    marginBottom: 20,
  },

  reviewDoctorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },

  reviewDoctorInitials: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '800',
  },

  reviewDoctorName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },

  reviewDoctorSpecialty: {
    color: COLORS.primary,
    fontSize: 10,
    marginTop: 4,
    fontWeight: '600',
  },

  reviewVerified: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: COLORS.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },

  reviewVerifiedText: {
    color: COLORS.green,
    fontSize: 14,
    fontWeight: '900',
  },

  reviewSectionLabel: {
    color: COLORS.secondary,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 10,
  },

  reviewSchedule: {
    backgroundColor: '#F8FAFD',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    padding: 13,
    marginBottom: 19,
  },

  reviewScheduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
  },

  reviewScheduleIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.lightBlue,
    color: COLORS.primary,
    fontSize: 16,
    textAlign: 'center',
    textAlignVertical: 'center',
    overflow: 'hidden',
    marginRight: 11,
  },

  reviewLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    marginBottom: 4,
  },

  reviewValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },

  reviewFee: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
  },

  reviewInformation: {
    backgroundColor: '#F8FAFD',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    padding: 13,
    marginBottom: 15,
  },

  reviewReason: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 6,
  },

  symptomsContainer: {
    marginTop: 16,
  },

  symptomList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 7,
  },

  symptomChip: {
    backgroundColor: COLORS.lightBlue,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginRight: 6,
    marginBottom: 6,
  },

  symptomText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '700',
  },

  noticeBox: {
    flexDirection: 'row',
    backgroundColor: COLORS.lightOrange,
    borderRadius: 12,
    padding: 13,
    marginTop: 3,
  },

  noticeIcon: {
    color: COLORS.orange,
    fontSize: 20,
    fontWeight: '800',
    marginRight: 10,
  },

  noticeTitle: {
    color: '#A65C13',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 5,
  },

  noticeText: {
    color: '#8A693F',
    fontSize: 10,
    lineHeight: 17,
  },

  // FOOTER

  footer: {
    alignItems: 'center',
    paddingVertical: 15,
  },

  footerIcon: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 5,
  },

  footerText: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: '700',
  },

  footerSubtext: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 3,
  },
});

export default BookAppointmentScreen;
