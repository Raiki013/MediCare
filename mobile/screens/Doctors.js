
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  Alert,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { doctorsAPI } from '../services/api';

const COLORS = {
  primary: '#2863E9',
  primaryDark: '#164A9A',
  primaryLight: '#EAF1FF',
  background: '#F4F7FC',
  white: '#FFFFFF',
  text: '#183153',
  secondary: '#65758B',
  muted: '#91A0B5',
  border: '#E5EAF2',
  green: '#16A36A',
  greenLight: '#E8F8F0',
  red: '#DC5454',
  redLight: '#FFF0F0',
};

const getDoctorName = (doctor) => {
  if (!doctor) return 'Doctor';

  const firstName = doctor.firstName || '';
  const lastName = doctor.lastName || '';

  return `${firstName} ${lastName}`.trim() || doctor.name || 'Doctor';
};

// Split comma-separated specializations into individual values.
const getDoctorSpecializations = (specialization) => {
  if (!specialization) return [];

  return String(specialization)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const getInitials = (doctor) => {
  return getDoctorName(doctor)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
};

const getExperience = (experience) => {
  const years = Number(experience);

  if (!Number.isFinite(years) || years < 0) {
    return 'Experience not specified';
  }

  return `${years} year${years === 1 ? '' : 's'} experience`;
};

const Doctors = ({ navigation }) => {
  const [doctors, setDoctors] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedSpecialization, setSelectedSpecialization] = useState('');

  const [departmentDropdownOpen, setDepartmentDropdownOpen] = useState(false);
  const [specializationDropdownOpen, setSpecializationDropdownOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // ==========================================
  // FETCH DOCTORS
  // ==========================================

  const fetchDoctors = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) {
        setLoading(true);
      }

      setError('');

      const response = await doctorsAPI.getAll();

      const result =
        response?.data?.data?.doctors ||
        response?.data?.doctors ||
        [];

      setDoctors(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error('Error loading doctors:', err);

      setError(
        err?.response?.data?.message ||
        'Unable to load doctors. Please try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchDoctors();
    }, [fetchDoctors])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchDoctors(false);
  }, [fetchDoctors]);

  // ==========================================
  // FILTER OPTIONS
  // ==========================================

  const departments = useMemo(() => {
    return [
      ...new Set(
        doctors
          .map((doctor) => doctor.department)
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  }, [doctors]);

  // Specializations depend on the selected department.
  // Each comma-separated specialization becomes its own option.
  const specializations = useMemo(() => {
    const filteredByDepartment = selectedDepartment
      ? doctors.filter(
          (doctor) => doctor.department === selectedDepartment
        )
      : doctors;

    const allSpecializations = filteredByDepartment.flatMap((doctor) =>
      getDoctorSpecializations(doctor.specialization)
    );

    return [
      ...new Set(allSpecializations),
    ].sort((a, b) => a.localeCompare(b));
  }, [doctors, selectedDepartment]);

  // Clear the selected specialization if it is not
  // available in the newly selected department.
  useEffect(() => {
    if (
      selectedSpecialization &&
      !specializations.some(
        (item) =>
          item.toLowerCase() ===
          selectedSpecialization.toLowerCase()
      )
    ) {
      setSelectedSpecialization('');
    }
  }, [specializations, selectedSpecialization]);

  // ==========================================
  // FILTER DOCTORS
  // ==========================================

  const filteredDoctors = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return doctors.filter((doctor) => {
      const name = getDoctorName(doctor).toLowerCase();

      const doctorSpecializations = getDoctorSpecializations(
        doctor.specialization
      );

      const specializationText = doctorSpecializations
        .join(', ')
        .toLowerCase();

      const department = (doctor.department || '').toLowerCase();
      const email = (doctor.email || '').toLowerCase();

      const matchesSearch =
        !search ||
        name.includes(search) ||
        specializationText.includes(search) ||
        department.includes(search) ||
        email.includes(search);

      const matchesDepartment =
        !selectedDepartment ||
        doctor.department === selectedDepartment;

      // Match one specialization independently.
      const matchesSpecialization =
        !selectedSpecialization ||
        doctorSpecializations.some(
          (specialization) =>
            specialization.toLowerCase() ===
            selectedSpecialization.toLowerCase()
        );

      return (
        matchesSearch &&
        matchesDepartment &&
        matchesSpecialization
      );
    });
  }, [
    doctors,
    searchTerm,
    selectedDepartment,
    selectedSpecialization,
  ]);

  // ==========================================
  // AVAILABLE DOCTORS COUNT
  // ==========================================

  const availableCount = useMemo(() => {
    return doctors.filter(
      (doctor) =>
        doctor.isAvailable !== false &&
        doctor.isActive !== false
    ).length;
  }, [doctors]);

  // ==========================================
  // RESET FILTERS
  // ==========================================

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedDepartment('');
    setSelectedSpecialization('');
    setDepartmentDropdownOpen(false);
    setSpecializationDropdownOpen(false);
  };

  // ==========================================
  // BOOK APPOINTMENT
  // ==========================================

  const openBooking = (doctor) => {
    if (!doctor?._id) {
      Alert.alert(
        'Unable to continue',
        'Doctor information is incomplete.'
      );
      return;
    }

    if (doctor.isActive === false) {
      Alert.alert(
        'Doctor unavailable',
        'This doctor is currently inactive.'
      );
      return;
    }

    if (doctor.isAvailable === false) {
      Alert.alert(
        'Currently unavailable',
        'This doctor is not currently accepting appointments.'
      );
      return;
    }

    navigation.navigate('BookAppointment', {
      doctorId: doctor._id,
      doctor,
    });
  };

  // ==========================================
  // DOCTOR CARD
  // ==========================================

  const renderDoctor = (doctor) => {
    const isAvailable =
      doctor.isAvailable !== false &&
      doctor.isActive !== false;

    return (
      <View key={doctor._id} style={styles.doctorCard}>
        <View style={styles.cardTop}>
          <View style={styles.doctorHeader}>
            <View style={styles.avatarWrapper}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {getInitials(doctor)}
                </Text>
              </View>

              <View
                style={[
                  styles.avatarStatus,
                  {
                    backgroundColor: isAvailable
                      ? COLORS.green
                      : COLORS.muted,
                  },
                ]}
              />
            </View>

            <View style={styles.doctorMainInfo}>
              <Text style={styles.doctorName} numberOfLines={1}>
                Dr. {getDoctorName(doctor)}
              </Text>

              <Text style={styles.specialization} numberOfLines={2}>
                {doctor.specialization || 'General Practice'}
              </Text>

              <View
                style={[
                  styles.statusBadge,
                  isAvailable
                    ? styles.availableBadge
                    : styles.unavailableBadge,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor: isAvailable
                        ? COLORS.green
                        : COLORS.red,
                    },
                  ]}
                />

                <Text
                  style={[
                    styles.statusText,
                    {
                      color: isAvailable
                        ? COLORS.green
                        : COLORS.red,
                    },
                  ]}
                >
                  {isAvailable ? 'Accepting patients' : 'Unavailable'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.detailsContainer}>
          <View style={styles.infoRow}>
            <View style={styles.infoIcon}>
              <Ionicons
                name="briefcase-outline"
                size={16}
                color={COLORS.primary}
              />
            </View>

            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Experience</Text>
              <Text style={styles.infoText}>
                {getExperience(doctor.experience)}
              </Text>
            </View>
          </View>

          {!!doctor.department && (
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="business-outline"
                  size={16}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Department</Text>
                <Text style={styles.infoText}>
                  {doctor.department}
                </Text>
              </View>
            </View>
          )}

          {!!doctor.phone && (
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="call-outline"
                  size={16}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Contact number</Text>
                <Text style={styles.infoText}>
                  {doctor.phone}
                </Text>
              </View>
            </View>
          )}

          {!!doctor.email && (
            <View style={styles.infoRow}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="mail-outline"
                  size={16}
                  color={COLORS.primary}
                />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Email address</Text>
                <Text style={styles.infoText} numberOfLines={1}>
                  {doctor.email}
                </Text>
              </View>
            </View>
          )}
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.bookButton,
            !isAvailable && styles.disabledButton,
          ]}
          onPress={() => openBooking(doctor)}
          disabled={!isAvailable}
        >
          <Ionicons
            name="calendar-outline"
            size={19}
            color={COLORS.white}
          />

          <Text style={styles.bookButtonText}>
            {isAvailable ? 'Book Appointment' : 'Currently Unavailable'}
          </Text>

          {isAvailable && (
            <Ionicons
              name="arrow-forward"
              size={18}
              color={COLORS.white}
            />
          )}
        </TouchableOpacity>
      </View>
    );
  };

  // ==========================================
  // LOADING SCREEN
  // ==========================================

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar
          backgroundColor={COLORS.background}
          barStyle="dark-content"
        />

        <View style={styles.loadingIcon}>
          <Ionicons
            name="medkit-outline"
            size={32}
            color={COLORS.primary}
          />
        </View>

        <ActivityIndicator
          size="large"
          color={COLORS.primary}
          style={{ marginTop: 18 }}
        />

        <Text style={styles.loadingText}>
          Finding your healthcare team...
        </Text>
      </View>
    );
  }

  // ==========================================
  // MAIN SCREEN
  // ==========================================

  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor={COLORS.primaryDark}
        barStyle="light-content"
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        contentContainerStyle={styles.scrollContent}
      >
        {/* HERO HEADER */}

        <View style={styles.hero}>
          <View style={styles.heroDecorationOne} />
          <View style={styles.heroDecorationTwo} />

          <View style={styles.heroTop}>
            <View style={styles.heroTextContainer}>
              <Text style={styles.heroEyebrow}>
                YOUR HEALTHCARE TEAM
              </Text>

              <Text style={styles.heroTitle}>
                Find a Doctor
              </Text>

              <Text style={styles.heroDescription}>
                Quality care starts with the right specialist.
                Find your doctor today.
              </Text>
            </View>

            <View style={styles.heroIcon}>
              <Ionicons
                name="medical"
                size={30}
                color={COLORS.white}
              />
            </View>
          </View>

          <View style={styles.heroBottom}>
            <View style={styles.heroTrust}>
              <Ionicons
                name="shield-checkmark"
                size={15}
                color="#D8E7FF"
              />

              <Text style={styles.heroTrustText}>
                Trusted healthcare professionals
              </Text>
            </View>

            <View style={styles.heroBadge}>
              <View style={styles.heroBadgeDot} />
              <Text style={styles.heroBadgeText}>
                {availableCount} available
              </Text>
            </View>
          </View>
        </View>

        {/* SUMMARY */}

        <View style={styles.summaryCard}>
          <View style={styles.summaryItem}>
            <View style={styles.summaryIcon}>
              <Ionicons
                name="people-outline"
                size={18}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.summaryNumber}>
              {doctors.length}
            </Text>

            <Text style={styles.summaryLabel}>
              Total Doctors
            </Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryItem}>
            <View style={[styles.summaryIcon, styles.greenSummaryIcon]}>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={COLORS.green}
              />
            </View>

            <Text style={[styles.summaryNumber, { color: COLORS.green }]}>
              {availableCount}
            </Text>

            <Text style={styles.summaryLabel}>
              Available
            </Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryItem}>
            <View style={styles.summaryIcon}>
              <Ionicons
                name="grid-outline"
                size={18}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.summaryNumber}>
              {specializations.length}
            </Text>

            <Text style={styles.summaryLabel}>
              Specialties
            </Text>
          </View>
        </View>

        {/* SEARCH */}

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>
            Search doctors
          </Text>

          <Text style={styles.sectionSubtitle}>
            Search by name, department, specialty, or email
          </Text>
        </View>

        <View style={styles.searchContainer}>
          <Ionicons
            name="search-outline"
            size={21}
            color={COLORS.primary}
          />

          <TextInput
            style={styles.searchInput}
            placeholder="Who are you looking for?"
            placeholderTextColor={COLORS.muted}
            value={searchTerm}
            onChangeText={setSearchTerm}
            returnKeyType="search"
            autoCapitalize="none"
          />

          {searchTerm.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchTerm('')}
              activeOpacity={0.7}
            >
              <Ionicons
                name="close-circle"
                size={21}
                color={COLORS.muted}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* DEPARTMENT FILTER */}

        <View style={styles.filterHeader}>
          <Text style={styles.sectionTitle}>
            Department
          </Text>

          {selectedDepartment !== '' && (
            <TouchableOpacity
              onPress={() => {
                setSelectedDepartment('');
                setDepartmentDropdownOpen(false);
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.dropdownContainer}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.dropdownButton,
              departmentDropdownOpen && styles.dropdownButtonActive,
            ]}
            onPress={() => {
              setDepartmentDropdownOpen((previous) => !previous);
              setSpecializationDropdownOpen(false);
            }}
          >
            <Text
              style={[
                styles.dropdownValue,
                !selectedDepartment && styles.dropdownPlaceholder,
              ]}
              numberOfLines={1}
            >
              {selectedDepartment || 'All Departments'}
            </Text>

            <Ionicons
              name={departmentDropdownOpen ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={COLORS.primary}
            />
          </TouchableOpacity>

          {departmentDropdownOpen && (
            <View style={styles.dropdownOptions}>
              <TouchableOpacity
                activeOpacity={0.7}
                style={[
                  styles.dropdownOption,
                  selectedDepartment === '' && styles.dropdownOptionActive,
                ]}
                onPress={() => {
                  setSelectedDepartment('');
                  setDepartmentDropdownOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownOptionText,
                    selectedDepartment === '' &&
                      styles.dropdownOptionTextActive,
                  ]}
                >
                  All Departments
                </Text>

                {selectedDepartment === '' && (
                  <Ionicons
                    name="checkmark-circle"
                    size={19}
                    color={COLORS.primary}
                  />
                )}
              </TouchableOpacity>

              {departments.map((department) => {
                const active = selectedDepartment === department;

                return (
                  <TouchableOpacity
                    key={department}
                    activeOpacity={0.7}
                    style={[
                      styles.dropdownOption,
                      active && styles.dropdownOptionActive,
                    ]}
                    onPress={() => {
                      setSelectedDepartment(department);
                      setDepartmentDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        active && styles.dropdownOptionTextActive,
                      ]}
                    >
                      {department}
                    </Text>

                    {active && (
                      <Ionicons
                        name="checkmark-circle"
                        size={19}
                        color={COLORS.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}

              {departments.length === 0 && (
                <Text style={styles.dropdownEmpty}>
                  No departments available.
                </Text>
              )}
            </View>
          )}
        </View>

        {/* SPECIALIZATION FILTER */}

        <View style={styles.filterHeader}>
          <Text style={styles.sectionTitle}>
            Specialization
          </Text>

          {selectedSpecialization !== '' && (
            <TouchableOpacity
              onPress={() => {
                setSelectedSpecialization('');
                setSpecializationDropdownOpen(false);
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.dropdownContainer}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[
              styles.dropdownButton,
              specializationDropdownOpen && styles.dropdownButtonActive,
            ]}
            onPress={() => {
              setSpecializationDropdownOpen((previous) => !previous);
              setDepartmentDropdownOpen(false);
            }}
          >
            <Text
              style={[
                styles.dropdownValue,
                !selectedSpecialization && styles.dropdownPlaceholder,
              ]}
              numberOfLines={1}
            >
              {selectedSpecialization || 'All Specializations'}
            </Text>

            <Ionicons
              name={
                specializationDropdownOpen ? 'chevron-up' : 'chevron-down'
              }
              size={20}
              color={COLORS.primary}
            />
          </TouchableOpacity>

          {specializationDropdownOpen && (
            <View style={styles.dropdownOptions}>
              <TouchableOpacity
                activeOpacity={0.7}
                style={[
                  styles.dropdownOption,
                  selectedSpecialization === '' &&
                    styles.dropdownOptionActive,
                ]}
                onPress={() => {
                  setSelectedSpecialization('');
                  setSpecializationDropdownOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownOptionText,
                    selectedSpecialization === '' &&
                      styles.dropdownOptionTextActive,
                  ]}
                >
                  All Specializations
                </Text>

                {selectedSpecialization === '' && (
                  <Ionicons
                    name="checkmark-circle"
                    size={19}
                    color={COLORS.primary}
                  />
                )}
              </TouchableOpacity>

              {specializations.map((specialization) => {
                const active =
                  selectedSpecialization === specialization;

                return (
                  <TouchableOpacity
                    key={specialization}
                    activeOpacity={0.7}
                    style={[
                      styles.dropdownOption,
                      active && styles.dropdownOptionActive,
                    ]}
                    onPress={() => {
                      setSelectedSpecialization(specialization);
                      setSpecializationDropdownOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        active && styles.dropdownOptionTextActive,
                      ]}
                    >
                      {specialization}
                    </Text>

                    {active && (
                      <Ionicons
                        name="checkmark-circle"
                        size={19}
                        color={COLORS.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}

              {specializations.length === 0 && (
                <Text style={styles.dropdownEmpty}>
                  No specializations available.
                </Text>
              )}
            </View>
          )}
        </View>

        {/* DOCTOR LIST HEADING */}

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Our Doctors
            </Text>

            <Text style={styles.resultText}>
              Showing {filteredDoctors.length} doctor
              {filteredDoctors.length === 1 ? '' : 's'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={onRefresh}
            activeOpacity={0.7}
          >
            <Ionicons
              name="refresh-outline"
              size={20}
              color={COLORS.primary}
            />
          </TouchableOpacity>
        </View>

        {/* ERROR */}

        {!!error && (
          <View style={styles.errorCard}>
            <View style={styles.errorIcon}>
              <Ionicons
                name="alert-circle-outline"
                size={24}
                color={COLORS.red}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.errorTitle}>
                Unable to load doctors
              </Text>

              <Text style={styles.errorMessage}>
                {error}
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => fetchDoctors()}
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* DOCTOR CARDS */}

        {!error && filteredDoctors.length > 0 && (
          <View style={styles.doctorList}>
            {filteredDoctors.map(renderDoctor)}
          </View>
        )}

        {/* EMPTY STATE */}

        {!error && filteredDoctors.length === 0 && (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="search-outline"
                size={38}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.emptyTitle}>
              No doctors found
            </Text>

            <Text style={styles.emptyDescription}>
              {searchTerm ||
              selectedDepartment ||
              selectedSpecialization
                ? 'We could not find a doctor matching your search and filters. Try changing your selection.'
                : 'There are currently no doctors registered in the system.'}
            </Text>

            {(searchTerm ||
              selectedDepartment ||
              selectedSpecialization) && (
              <TouchableOpacity
                style={styles.resetButton}
                onPress={resetFilters}
                activeOpacity={0.85}
              >
                <Ionicons
                  name="refresh-outline"
                  size={16}
                  color={COLORS.white}
                />

                <Text style={styles.resetButtonText}>
                  Reset Filters
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* FOOTER */}

        <View style={styles.footer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={17}
            color={COLORS.secondary}
          />

          <Text style={styles.footerText}>
            Your healthcare information is handled securely.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

export default Doctors;

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    paddingBottom: 35,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingIcon: {
    width: 75,
    height: 75,
    borderRadius: 25,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingText: {
    marginTop: 13,
    fontSize: 13,
    color: COLORS.secondary,
    fontWeight: '600',
  },

  // HERO

  hero: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingTop: 25,
    paddingBottom: 22,
    borderBottomLeftRadius: 27,
    borderBottomRightRadius: 27,
    overflow: 'hidden',
  },

  heroDecorationOne: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.07)',
    right: -65,
    top: -75,
  },

  heroDecorationTwo: {
    position: 'absolute',
    width: 115,
    height: 115,
    borderRadius: 58,
    backgroundColor: 'rgba(255,255,255,0.06)',
    right: 70,
    bottom: -75,
  },

  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  heroTextContainer: {
    flex: 1,
    paddingRight: 12,
  },

  heroEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.7,
    color: '#D8E7FF',
    marginBottom: 9,
  },

  heroTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: -0.6,
  },

  heroDescription: {
    fontSize: 12,
    lineHeight: 19,
    color: '#E5EEFF',
    marginTop: 8,
    maxWidth: 255,
  },

  heroIcon: {
    width: 59,
    height: 59,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.17)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 23,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },

  heroTrust: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  heroTrustText: {
    fontSize: 10,
    color: '#E5EEFF',
    marginLeft: 7,
    fontWeight: '600',
  },

  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.17)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },

  heroBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#8AF0BD',
    marginRight: 6,
  },

  heroBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },

  // SUMMARY

  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    marginHorizontal: 20,
    marginTop: -1,
    marginBottom: 25,
    paddingVertical: 17,
    paddingHorizontal: 7,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },

  summaryIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },

  greenSummaryIcon: {
    backgroundColor: COLORS.greenLight,
  },

  summaryNumber: {
    fontSize: 21,
    fontWeight: '900',
    color: COLORS.primary,
  },

  summaryLabel: {
    fontSize: 10,
    color: COLORS.secondary,
    marginTop: 4,
    fontWeight: '600',
  },

  summaryDivider: {
    width: 1,
    height: 66,
    backgroundColor: COLORS.border,
  },

  // SECTION HEADINGS

  sectionHeading: {
    marginHorizontal: 20,
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },

  sectionSubtitle: {
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 4,
  },

  // SEARCH

  searchContainer: {
    minHeight: 54,
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 25,
  },

  searchInput: {
    flex: 1,
    marginLeft: 11,
    fontSize: 13,
    color: COLORS.text,
    paddingVertical: 13,
  },

  // FILTER HEADERS

  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginBottom: 10,
  },

  clearText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
  },

  // DROPDOWNS

  dropdownContainer: {
    marginHorizontal: 20,
    marginBottom: 22,
    zIndex: 10,
    elevation: 3,
  },

  dropdownButton: {
    minHeight: 54,
    backgroundColor: COLORS.white,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dropdownButtonActive: {
    borderColor: COLORS.primary,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
  },

  dropdownValue: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '700',
    marginRight: 10,
  },

  dropdownPlaceholder: {
    color: COLORS.secondary,
  },

  dropdownOptions: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: COLORS.primary,
    borderBottomLeftRadius: 13,
    borderBottomRightRadius: 13,
    overflow: 'hidden',
  },

  dropdownOption: {
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  dropdownOptionActive: {
    backgroundColor: COLORS.primaryLight,
  },

  dropdownOptionText: {
    fontSize: 12,
    color: COLORS.secondary,
    fontWeight: '600',
  },

  dropdownOptionTextActive: {
    color: COLORS.primary,
    fontWeight: '800',
  },

  dropdownEmpty: {
    padding: 16,
    fontSize: 12,
    color: COLORS.secondary,
    textAlign: 'center',
  },

  // DOCTOR LIST

  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 15,
  },

  resultText: {
    fontSize: 11,
    color: COLORS.secondary,
    marginTop: 5,
  },

  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  doctorList: {
    paddingHorizontal: 20,
    gap: 15,
  },

  doctorCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  cardTop: {
    padding: 17,
  },

  doctorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  avatarWrapper: {
    marginRight: 14,
    position: 'relative',
  },

  avatar: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D8E5FF',
  },

  avatarText: {
    color: COLORS.primary,
    fontSize: 22,
    fontWeight: '900',
  },

  avatarStatus: {
    position: 'absolute',
    width: 15,
    height: 15,
    borderRadius: 8,
    right: -2,
    bottom: -2,
    borderWidth: 3,
    borderColor: COLORS.white,
  },

  doctorMainInfo: {
    flex: 1,
  },

  doctorName: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.text,
  },

  specialization: {
    fontSize: 12,
    color: COLORS.secondary,
    marginTop: 5,
    lineHeight: 17,
  },

  statusBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginTop: 9,
  },

  availableBadge: {
    backgroundColor: COLORS.greenLight,
  },

  unavailableBadge: {
    backgroundColor: COLORS.redLight,
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },

  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },

  cardDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginHorizontal: 17,
  },

  detailsContainer: {
    paddingHorizontal: 17,
    paddingTop: 15,
    paddingBottom: 5,
    gap: 13,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  infoContent: {
    flex: 1,
  },

  infoLabel: {
    fontSize: 9,
    color: COLORS.muted,
    fontWeight: '700',
    marginBottom: 3,
  },

  infoText: {
    color: COLORS.secondary,
    fontSize: 12,
    fontWeight: '600',
  },

  bookButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    minHeight: 49,
    paddingHorizontal: 15,
    marginHorizontal: 17,
    marginTop: 15,
    marginBottom: 17,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },

  disabledButton: {
    backgroundColor: COLORS.muted,
  },

  bookButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
    textAlign: 'center',
  },

  // ERROR

  errorCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#F3CACA',
    padding: 14,
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  errorIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.redLight,
    alignItems: 'center',
    justifyContent: 'center',
  },

  errorTitle: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 12,
  },

  errorMessage: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 4,
    lineHeight: 15,
  },

  retryButton: {
    paddingHorizontal: 8,
    paddingVertical: 7,
  },

  retryText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '900',
  },

  // EMPTY STATE

  emptyContainer: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 20,
    paddingHorizontal: 23,
    paddingVertical: 35,
  },

  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  emptyTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.text,
  },

  emptyDescription: {
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.secondary,
    textAlign: 'center',
    marginTop: 9,
  },

  resetButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 19,
    paddingVertical: 12,
    borderRadius: 11,
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  resetButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },

  // FOOTER

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
    paddingHorizontal: 20,
    gap: 7,
  },

  footerText: {
    fontSize: 10,
    color: COLORS.secondary,
  },
});
