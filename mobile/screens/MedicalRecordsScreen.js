
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { useAuth } from '../contexts/AuthContext';
import { medicalRecordsAPI } from '../services/api';

const COLORS = {
  primary: '#2563EB',
  secondary: '#4F46E5',
  background: '#F5F8FF',
  white: '#FFFFFF',
  text: '#172033',
  muted: '#64748B',
  border: '#E2E8F0',
  blueLight: '#EFF6FF',
  green: '#16A34A',
  greenLight: '#F0FDF4',
  red: '#DC2626',
  redLight: '#FEF2F2',
  purple: '#9333EA',
  purpleLight: '#FAF5FF',
  orange: '#EA580C',
  orangeLight: '#FFF7ED',
  pink: '#DB2777',
  pinkLight: '#FDF2F8',
};

const RECORD_TYPES = [
  { value: 'all', label: 'All Types', icon: 'apps-outline' },
  { value: 'consultation', label: 'Consultation', icon: 'person-outline' },
  { value: 'diagnosis', label: 'Diagnosis', icon: 'pulse-outline' },
  { value: 'treatment', label: 'Treatment', icon: 'medkit-outline' },
  { value: 'follow_up', label: 'Follow-up', icon: 'calendar-outline' },
  { value: 'medicine', label: 'Medicine', icon: 'medical-outline' },
];

const TYPE_STYLES = {
  consultation: {
    color: '#2563EB',
    background: '#EFF6FF',
    icon: 'person-outline',
  },
  diagnosis: {
    color: '#DC2626',
    background: '#FEF2F2',
    icon: 'pulse-outline',
  },
  treatment: {
    color: '#16A34A',
    background: '#F0FDF4',
    icon: 'medkit-outline',
  },
  follow_up: {
    color: '#9333EA',
    background: '#FAF5FF',
    icon: 'calendar-outline',
  },
  medicine: {
    color: '#DB2777',
    background: '#FDF2F8',
    icon: 'medical-outline',
  },
};

const getDoctorName = (record) => {
  const doctor = record?.doctorId;

  if (!doctor || typeof doctor !== 'object') {
    return 'Doctor information unavailable';
  }

  const name = [doctor.firstName, doctor.lastName]
    .filter(Boolean)
    .join(' ');

  return name ? `Dr. ${name}` : 'Doctor information unavailable';
};

const formatDate = (dateString) => {
  if (!dateString) return 'N/A';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return 'N/A';

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatDateTime = (dateString) => {
  if (!dateString) return 'N/A';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return 'N/A';

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const getRecordType = (type) => {
  return TYPE_STYLES[type] || TYPE_STYLES.consultation;
};

const escapeHtml = (value) => {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

export default function PatientMedicalRecords({ navigation }) {
  const { user } = useAuth();

  const [medicalRecords, setMedicalRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [expandedRecordId, setExpandedRecordId] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [downloadingId, setDownloadingId] = useState(null);

  // -----------------------------------------
  // FETCH MEDICAL RECORDS
  // -----------------------------------------

  const fetchMedicalRecords = useCallback(async () => {
    if (!user?._id) {
      setMedicalRecords([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setError('');

      const response = await medicalRecordsAPI.getByPatient(user._id);

      const records =
        response?.data?.data?.medicalRecords ||
        response?.data?.medicalRecords ||
        [];

      setMedicalRecords(Array.isArray(records) ? records : []);
    } catch (err) {
      console.log(
        'Medical records error:',
        err?.response?.data || err?.message
      );

      setError(
        err?.response?.data?.message ||
        'Failed to load your medical records.'
      );

      setMedicalRecords([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?._id]);

  useEffect(() => {
    fetchMedicalRecords();
  }, [fetchMedicalRecords]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMedicalRecords();
  };

  // -----------------------------------------
  // SEARCH AND FILTER
  // -----------------------------------------

  const filteredRecords = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return medicalRecords
      .filter((record) => {
        const mainProblem =
          record?.diagnosis?.mainProblem || '';

        const doctorFirstName =
          record?.doctorId?.firstName || '';

        const doctorLastName =
          record?.doctorId?.lastName || '';

        const recordType = record?.recordType || '';

        const symptoms = Array.isArray(record?.diagnosis?.symptoms)
          ? record.diagnosis.symptoms.join(' ')
          : '';

        const matchesSearch =
          !search ||
          mainProblem.toLowerCase().includes(search) ||
          doctorFirstName.toLowerCase().includes(search) ||
          doctorLastName.toLowerCase().includes(search) ||
          recordType.toLowerCase().includes(search) ||
          symptoms.toLowerCase().includes(search);

        const matchesType =
          filterType === 'all' ||
          recordType === filterType;

        const recordDate = record?.createdAt
          ? new Date(record.createdAt)
          : null;

        const localRecordDate =
          recordDate && !Number.isNaN(recordDate.getTime())
            ? [
                recordDate.getFullYear(),
                String(recordDate.getMonth() + 1).padStart(2, '0'),
                String(recordDate.getDate()).padStart(2, '0'),
              ].join('-')
            : '';

        const matchesDate =
          !filterDate || localRecordDate === filterDate;

        return matchesSearch && matchesType && matchesDate;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0)
      );
  }, [medicalRecords, searchTerm, filterType, filterDate]);

  const clearFilters = () => {
    setSearchTerm('');
    setFilterType('all');
    setFilterDate('');
  };

  // -----------------------------------------
  // RECORD EXPANSION
  // -----------------------------------------

  const toggleExpanded = (recordId) => {
    setExpandedRecordId((current) =>
      current === recordId ? null : recordId
    );
  };

  const openDetails = (record) => {
    setSelectedRecord(record);
    setShowDetailsModal(true);
  };

  const closeDetails = () => {
    setShowDetailsModal(false);
    setSelectedRecord(null);
  };

  // -----------------------------------------
  // PDF GENERATION AND SHARING
  // -----------------------------------------

  const buildRecordHtml = (record) => {
    const patientName = [
      user?.firstName,
      user?.lastName,
    ].filter(Boolean).join(' ') || 'Patient';

    const doctorName = getDoctorName(record);

    const diagnosis = record?.diagnosis || {};
    const treatment = record?.treatment || {};
    const vitalSigns = record?.vitalSigns || {};
    const followUp = record?.followUp || {};

    const medications = Array.isArray(treatment.medications)
      ? treatment.medications
      : [];

    const symptoms = Array.isArray(diagnosis.symptoms)
      ? diagnosis.symptoms
      : [];

    const warningSigns = Array.isArray(followUp.warningSigns)
      ? followUp.warningSigns
      : [];

    const medicationHtml = medications.length
      ? medications.map((medication, index) => `
          <div class="item">
            <strong>${index + 1}. ${escapeHtml(medication.name)}</strong>
            <p>Dosage: ${escapeHtml(medication.dosage || 'N/A')}</p>
            <p>Frequency: ${escapeHtml(medication.frequency || 'N/A')}</p>
            <p>Duration: ${escapeHtml(medication.duration || 'N/A')}</p>
            ${medication.instructions
              ? `<p>Instructions: ${escapeHtml(medication.instructions)}</p>`
              : ''}
          </div>
        `).join('')
      : '<p>No medication information recorded.</p>';

    const symptomsHtml = symptoms.length
      ? `<p>${symptoms.map(escapeHtml).join(', ')}</p>`
      : '<p>No symptoms recorded.</p>';

    const vitalItems = [
      ['Blood Pressure', vitalSigns.bloodPressure],
      ['Heart Rate', vitalSigns.heartRate ? `${vitalSigns.heartRate} bpm` : ''],
      ['Temperature', vitalSigns.temperature ? `${vitalSigns.temperature}°F` : ''],
      ['Weight', vitalSigns.weight ? `${vitalSigns.weight} kg` : ''],
      ['Height', vitalSigns.height ? `${vitalSigns.height} cm` : ''],
    ].filter((item) => item[1]);

    const vitalHtml = vitalItems.length
      ? `<table>
          ${vitalItems.map(([label, value]) => `
            <tr>
              <td><strong>${escapeHtml(label)}</strong></td>
              <td>${escapeHtml(value)}</td>
            </tr>
          `).join('')}
        </table>`
      : '<p>No vital signs recorded.</p>';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #172033;
              padding: 25px;
              font-size: 12px;
              line-height: 1.6;
            }
            .header {
              background: #2563EB;
              color: white;
              padding: 22px;
              text-align: center;
              margin-bottom: 25px;
            }
            h1 { margin: 0; font-size: 23px; }
            .subtitle { margin-top: 7px; font-size: 11px; }
            h2 {
              color: #2563EB;
              font-size: 15px;
              border-bottom: 1px solid #DBEAFE;
              padding-bottom: 6px;
              margin-top: 24px;
            }
            p { margin: 5px 0; }
            .item {
              background: #F8FAFC;
              border: 1px solid #E2E8F0;
              padding: 10px;
              margin: 8px 0;
            }
            table {
              width: 100%;
              border-collapse: collapse;
            }
            td {
              border: 1px solid #E2E8F0;
              padding: 8px;
            }
            .footer {
              border-top: 1px solid #E2E8F0;
              margin-top: 35px;
              padding-top: 12px;
              text-align: center;
              color: #64748B;
              font-size: 9px;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Medical Record</h1>
            <div class="subtitle">Confidential Medical Document</div>
          </div>

          <h2>Patient Information</h2>
          <p><strong>Name:</strong> ${escapeHtml(patientName)}</p>
          <p><strong>Record Date:</strong> ${escapeHtml(formatDate(record.createdAt))}</p>
          <p><strong>Record Type:</strong> ${escapeHtml(record.recordType || 'N/A')}</p>

          <h2>Doctor Information</h2>
          <p><strong>Doctor:</strong> ${escapeHtml(doctorName)}</p>
          <p><strong>Specialization:</strong> ${escapeHtml(record.doctorId?.specialization || 'General Practice')}</p>

          <h2>Diagnosis</h2>
          <p><strong>Main Problem:</strong> ${escapeHtml(diagnosis.mainProblem || 'N/A')}</p>
          <p><strong>Symptoms:</strong></p>
          ${symptomsHtml}
          <p><strong>Notes:</strong> ${escapeHtml(diagnosis.notes || 'N/A')}</p>

          <h2>Prescribed Medications</h2>
          ${medicationHtml}

          <h2>Vital Signs</h2>
          ${vitalHtml}

          <h2>Follow-up</h2>
          <p><strong>Next Appointment:</strong> ${escapeHtml(formatDate(followUp.nextAppointment))}</p>
          <p><strong>Instructions:</strong> ${escapeHtml(followUp.instructions || 'N/A')}</p>
          <p><strong>Warning Signs:</strong> ${escapeHtml(warningSigns.join(', ') || 'N/A')}</p>

          <h2>Doctor's Notes</h2>
          <p>${escapeHtml(record.doctorNotes || 'N/A')}</p>

          <h2>Patient Complaints</h2>
          <p>${escapeHtml(record.patientComplaints || 'N/A')}</p>

          <div class="footer">
            Generated on ${escapeHtml(new Date().toLocaleString())}<br/>
            This is a confidential medical document. Handle with care.
          </div>
        </body>
      </html>
    `;
  };

  const handleDownloadRecord = async (record) => {
    if (!record?._id) return;

    try {
      setDownloadingId(record._id);

      const html = buildRecordHtml(record);

      const result = await Print.printToFileAsync({
        html,
        base64: false,
      });

      const available = await Sharing.isAvailableAsync();

      if (!available) {
        Alert.alert(
          'PDF Created',
          `Your PDF was created at:\n${result.uri}`
        );
        return;
      }

      await Sharing.shareAsync(result.uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Share Medical Record',
        UTI: 'com.adobe.pdf',
      });
    } catch (err) {
      console.log('PDF generation error:', err);

      Alert.alert(
        'PDF Error',
        err?.message || 'Failed to generate your medical record PDF.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  // -----------------------------------------
  // NAVIGATION
  // -----------------------------------------

  const goToDoctors = () => {
    navigation?.navigate('Doctors');
  };

  // -----------------------------------------
  // LOADING
  // -----------------------------------------

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <StatusBar
          backgroundColor={COLORS.background}
          barStyle="dark-content"
        />

        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text style={styles.loadingTitle}>
          Loading Your Medical Records
        </Text>

        <Text style={styles.loadingDescription}>
          Please wait while we retrieve your health information.
        </Text>
      </SafeAreaView>
    );
  }

  // -----------------------------------------
  // ERROR
  // -----------------------------------------

  if (error) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar
          backgroundColor={COLORS.background}
          barStyle="dark-content"
        />

        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={40}
              color={COLORS.red}
            />
          </View>

          <Text style={styles.errorTitle}>
            Error Loading Records
          </Text>

          <Text style={styles.errorDescription}>
            {error}
          </Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              setLoading(true);
              fetchMedicalRecords();
            }}
          >
            <Ionicons
              name="refresh-outline"
              size={18}
              color={COLORS.white}
            />

            <Text style={styles.retryButtonText}>
              Try Again
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // -----------------------------------------
  // MAIN SCREEN
  // -----------------------------------------

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={COLORS.background}
        barStyle="dark-content"
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* HEADER */}

        <View style={styles.headerCard}>
          <View style={styles.headerIcon}>
            <Ionicons
              name="document-text-outline"
              size={31}
              color={COLORS.white}
            />
          </View>

          <Text style={styles.headerTitle}>
            Medical Records
          </Text>

          <Text style={styles.headerDescription}>
            Your complete health history in one secure place.
          </Text>

          <View style={styles.headerStats}>
            <View style={styles.headerStat}>
              <Text style={styles.headerStatNumber}>
                {medicalRecords.length}
              </Text>

              <Text style={styles.headerStatLabel}>
                Total Records
              </Text>
            </View>

            <View style={styles.headerStatDivider} />

            <View style={styles.headerStat}>
              <Text style={styles.headerStatNumber}>
                {filteredRecords.length}
              </Text>

              <Text style={styles.headerStatLabel}>
                Showing
              </Text>
            </View>
          </View>
        </View>

        {/* SEARCH */}

        <View style={styles.searchCard}>
          <View style={styles.searchContainer}>
            <Ionicons
              name="search-outline"
              size={21}
              color={COLORS.muted}
            />

            <TextInput
              style={styles.searchInput}
              placeholder="Search condition, doctor, or symptoms..."
              placeholderTextColor="#94A3B8"
              value={searchTerm}
              onChangeText={setSearchTerm}
              returnKeyType="search"
            />

            {searchTerm.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchTerm('')}
              >
                <Ionicons
                  name="close-circle"
                  size={20}
                  color={COLORS.muted}
                />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.filterToggle,
              showFilters && styles.filterToggleActive,
            ]}
            onPress={() => setShowFilters((value) => !value)}
          >
            <Ionicons
              name="options-outline"
              size={19}
              color={showFilters ? COLORS.primary : COLORS.text}
            />

            <Text
              style={[
                styles.filterToggleText,
                showFilters && { color: COLORS.primary },
              ]}
            >
              Filters
            </Text>

            <Ionicons
              name={showFilters ? 'chevron-up' : 'chevron-down'}
              size={17}
              color={showFilters ? COLORS.primary : COLORS.muted}
            />
          </TouchableOpacity>

          {showFilters && (
            <View style={styles.filterContent}>
              <Text style={styles.filterLabel}>
                Record Type
              </Text>

              <View style={styles.typeFilters}>
                {RECORD_TYPES.map((type) => {
                  const active = filterType === type.value;

                  return (
                    <TouchableOpacity
                      key={type.value}
                      style={[
                        styles.typeFilterChip,
                        active && styles.typeFilterChipActive,
                      ]}
                      onPress={() => setFilterType(type.value)}
                    >
                      <Ionicons
                        name={type.icon}
                        size={15}
                        color={active ? COLORS.white : COLORS.muted}
                      />

                      <Text
                        style={[
                          styles.typeFilterText,
                          active && styles.typeFilterTextActive,
                        ]}
                      >
                        {type.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.filterLabel}>
                Record Date
              </Text>

              <View style={styles.dateFilterContainer}>
                <Ionicons
                  name="calendar-outline"
                  size={19}
                  color={COLORS.muted}
                />

                <TextInput
                  style={styles.dateInput}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94A3B8"
                  value={filterDate}
                  onChangeText={setFilterDate}
                  autoCapitalize="none"
                />

                {filterDate.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setFilterDate('')}
                  >
                    <Ionicons
                      name="close-circle"
                      size={19}
                      color={COLORS.muted}
                    />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={styles.clearFiltersButton}
                onPress={clearFilters}
              >
                <Ionicons
                  name="refresh-outline"
                  size={16}
                  color={COLORS.primary}
                />

                <Text style={styles.clearFiltersText}>
                  Clear All Filters
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* RESULTS */}

        <View style={styles.resultsHeader}>
          <View>
            <Text style={styles.resultsTitle}>
              Your Health History
            </Text>

            <Text style={styles.resultsDescription}>
              Showing {filteredRecords.length} of {medicalRecords.length} records
            </Text>
          </View>

          <View style={styles.latestBadge}>
            <Ionicons
              name="time-outline"
              size={14}
              color={COLORS.primary}
            />

            <Text style={styles.latestBadgeText}>
              Latest first
            </Text>
          </View>
        </View>

        {/* RECORD LIST */}

        {filteredRecords.length > 0 ? (
          filteredRecords.map((record) => {
            const typeConfig = getRecordType(record.recordType);
            const expanded = expandedRecordId === record._id;
            const isDownloading = downloadingId === record._id;

            return (
              <View
                key={record._id}
                style={[
                  styles.recordCard,
                  expanded && styles.recordCardExpanded,
                ]}
              >
                <TouchableOpacity
                  style={styles.recordHeader}
                  activeOpacity={0.8}
                  onPress={() => toggleExpanded(record._id)}
                >
                  <View
                    style={[
                      styles.recordIcon,
                      { backgroundColor: typeConfig.background },
                    ]}
                  >
                    <Ionicons
                      name={typeConfig.icon}
                      size={24}
                      color={typeConfig.color}
                    />
                  </View>

                  <View style={styles.recordMain}>
                    <Text style={styles.recordDiagnosis} numberOfLines={2}>
                      {record.diagnosis?.mainProblem ||
                        'Medical Consultation'}
                    </Text>

                    <View style={styles.recordMeta}>
                      <Ionicons
                        name="person-outline"
                        size={13}
                        color={COLORS.muted}
                      />

                      <Text style={styles.recordMetaText} numberOfLines={1}>
                        {getDoctorName(record)}
                      </Text>
                    </View>

                    <View style={styles.recordMeta}>
                      <Ionicons
                        name="calendar-outline"
                        size={13}
                        color={COLORS.muted}
                      />

                      <Text style={styles.recordMetaText}>
                        {formatDate(record.createdAt)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.recordHeaderRight}>
                    <View
                      style={[
                        styles.recordTypeBadge,
                        { backgroundColor: typeConfig.background },
                      ]}
                    >
                      <Text
                        style={[
                          styles.recordTypeText,
                          { color: typeConfig.color },
                        ]}
                      >
                        {(record.recordType || 'consultation')
                          .replace('_', ' ')}
                      </Text>
                    </View>

                    <Ionicons
                      name={expanded ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={COLORS.muted}
                    />
                  </View>
                </TouchableOpacity>

                {expanded && (
                  <View style={styles.expandedContent}>
                    {/* Diagnosis */}

                    {record.diagnosis && (
                      <DetailSection
                        title="Diagnosis"
                        icon="pulse-outline"
                        color={COLORS.primary}
                        background={COLORS.blueLight}
                      >
                        {record.diagnosis.mainProblem && (
                          <InfoRow
                            label="Main Problem"
                            value={record.diagnosis.mainProblem}
                          />
                        )}

                        {record.diagnosis.symptoms?.length > 0 && (
                          <InfoRow
                            label="Symptoms"
                            value={record.diagnosis.symptoms.join(', ')}
                          />
                        )}

                        {record.diagnosis.notes && (
                          <InfoRow
                            label="Clinical Notes"
                            value={record.diagnosis.notes}
                          />
                        )}
                      </DetailSection>
                    )}

                    {/* Medications */}

                    {record.treatment?.medications?.length > 0 && (
                      <DetailSection
                        title="Medications"
                        icon="medkit-outline"
                        color={COLORS.green}
                        background={COLORS.greenLight}
                      >
                        {record.treatment.medications.map((medication, index) => (
                          <View
                            key={`${record._id}-med-${index}`}
                            style={styles.medicationItem}
                          >
                            <View style={styles.medicationTitleRow}>
                              <Text style={styles.medicationName}>
                                {medication.name || 'Medication'}
                              </Text>

                              <Text style={styles.medicationDosage}>
                                {medication.dosage || 'N/A'}
                              </Text>
                            </View>

                            <InfoRow
                              label="Frequency"
                              value={medication.frequency || 'N/A'}
                            />

                            <InfoRow
                              label="Duration"
                              value={medication.duration || 'N/A'}
                            />

                            {medication.instructions && (
                              <InfoRow
                                label="Instructions"
                                value={medication.instructions}
                              />
                            )}
                          </View>
                        ))}
                      </DetailSection>
                    )}

                    {/* Vital Signs */}

                    {record.vitalSigns && (
                      <DetailSection
                        title="Vital Signs"
                        icon="heart-outline"
                        color={COLORS.orange}
                        background={COLORS.orangeLight}
                      >
                        <View style={styles.vitalsGrid}>
                          {record.vitalSigns.bloodPressure && (
                            <VitalItem
                              icon="pulse-outline"
                              label="Blood Pressure"
                              value={record.vitalSigns.bloodPressure}
                            />
                          )}

                          {record.vitalSigns.heartRate && (
                            <VitalItem
                              icon="heart-outline"
                              label="Heart Rate"
                              value={`${record.vitalSigns.heartRate} bpm`}
                            />
                          )}

                          {record.vitalSigns.temperature && (
                            <VitalItem
                              icon="thermometer-outline"
                              label="Temperature"
                              value={`${record.vitalSigns.temperature}°F`}
                            />
                          )}

                          {record.vitalSigns.weight && (
                            <VitalItem
                              icon="scale-outline"
                              label="Weight"
                              value={`${record.vitalSigns.weight} kg`}
                            />
                          )}

                          {record.vitalSigns.height && (
                            <VitalItem
                              icon="resize-outline"
                              label="Height"
                              value={`${record.vitalSigns.height} cm`}
                            />
                          )}
                        </View>
                      </DetailSection>
                    )}

                    {/* Follow-up */}

                    {record.followUp &&
                      (record.followUp.nextAppointment ||
                        record.followUp.instructions ||
                        record.followUp.warningSigns?.length > 0) && (
                        <DetailSection
                          title="Follow-up"
                          icon="calendar-outline"
                          color={COLORS.purple}
                          background={COLORS.purpleLight}
                        >
                          {record.followUp.nextAppointment && (
                            <InfoRow
                              label="Next Appointment"
                              value={formatDate(record.followUp.nextAppointment)}
                            />
                          )}

                          {record.followUp.instructions && (
                            <InfoRow
                              label="Instructions"
                              value={record.followUp.instructions}
                            />
                          )}

                          {record.followUp.warningSigns?.length > 0 && (
                            <InfoRow
                              label="Warning Signs"
                              value={record.followUp.warningSigns.join(', ')}
                            />
                          )}
                        </DetailSection>
                      )}

                    {/* Doctor Notes */}

                    {record.doctorNotes && (
                      <DetailSection
                        title="Doctor's Notes"
                        icon="document-text-outline"
                        color={COLORS.muted}
                        background="#F8FAFC"
                      >
                        <Text style={styles.notesText}>
                          {record.doctorNotes}
                        </Text>
                      </DetailSection>
                    )}

                    {/* Patient Complaints */}

                    {record.patientComplaints && (
                      <DetailSection
                        title="Patient Complaints"
                        icon="chatbox-ellipses-outline"
                        color={COLORS.orange}
                        background="#FFFBEB"
                      >
                        <Text style={styles.notesText}>
                          {record.patientComplaints}
                        </Text>
                      </DetailSection>
                    )}

                    {/* Actions */}

                    <View style={styles.recordActions}>
                      <TouchableOpacity
                        style={styles.downloadButton}
                        disabled={isDownloading}
                        onPress={() => handleDownloadRecord(record)}
                      >
                        {isDownloading ? (
                          <ActivityIndicator
                            size="small"
                            color={COLORS.primary}
                          />
                        ) : (
                          <Ionicons
                            name="download-outline"
                            size={18}
                            color={COLORS.primary}
                          />
                        )}

                        <Text style={styles.downloadButtonText}>
                          {isDownloading ? 'Preparing...' : 'Download PDF'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.detailsButton}
                        onPress={() => openDetails(record)}
                      >
                        <Ionicons
                          name="eye-outline"
                          size={18}
                          color={COLORS.white}
                        />

                        <Text style={styles.detailsButtonText}>
                          Full Details
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })
        ) : (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="folder-open-outline"
                size={43}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.emptyTitle}>
              {searchTerm || filterType !== 'all' || filterDate
                ? 'No Records Found'
                : 'No Medical Records Yet'}
            </Text>

            <Text style={styles.emptyDescription}>
              {searchTerm || filterType !== 'all' || filterDate
                ? 'Try adjusting your search or filters to find your records.'
                : 'Your medical records will appear here after your medical consultations.'}
            </Text>

            {searchTerm || filterType !== 'all' || filterDate ? (
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={clearFilters}
              >
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={COLORS.white}
                />

                <Text style={styles.emptyButtonText}>
                  Clear Filters
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={goToDoctors}
              >
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={COLORS.white}
                />

                <Text style={styles.emptyButtonText}>
                  Book an Appointment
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
            color={COLORS.muted}
          />

          <Text style={styles.footerText}>
            Your medical information is confidential.
          </Text>
        </View>
      </ScrollView>

      {/* FULL DETAILS MODAL */}

      <Modal
        visible={showDetailsModal}
        transparent
        animationType="slide"
        onRequestClose={closeDetails}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderIcon}>
                <Ionicons
                  name="document-text-outline"
                  size={24}
                  color={COLORS.white}
                />
              </View>

              <View style={styles.modalHeaderText}>
                <Text style={styles.modalTitle}>
                  Medical Record Details
                </Text>

                <Text style={styles.modalSubtitle}>
                  {selectedRecord
                    ? formatDateTime(selectedRecord.createdAt)
                    : ''}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={closeDetails}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color={COLORS.text}
                />
              </TouchableOpacity>
            </View>

            {selectedRecord && (
              <ScrollView
                style={styles.modalBody}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.doctorInfoCard}>
                  <Ionicons
                    name="person-circle-outline"
                    size={29}
                    color={COLORS.primary}
                  />

                  <View style={{ flex: 1 }}>
                    <Text style={styles.doctorInfoName}>
                      {getDoctorName(selectedRecord)}
                    </Text>

                    <Text style={styles.doctorInfoSpecialty}>
                      {selectedRecord.doctorId?.specialization ||
                        'General Practice'}
                    </Text>
                  </View>
                </View>

                {selectedRecord.diagnosis && (
                  <DetailSection
                    title="Diagnosis"
                    icon="pulse-outline"
                    color={COLORS.primary}
                    background={COLORS.blueLight}
                  >
                    <InfoRow
                      label="Main Problem"
                      value={selectedRecord.diagnosis.mainProblem || 'N/A'}
                    />

                    {selectedRecord.diagnosis.symptoms?.length > 0 && (
                      <InfoRow
                        label="Symptoms"
                        value={selectedRecord.diagnosis.symptoms.join(', ')}
                      />
                    )}

                    {selectedRecord.diagnosis.notes && (
                      <InfoRow
                        label="Clinical Notes"
                        value={selectedRecord.diagnosis.notes}
                      />
                    )}
                  </DetailSection>
                )}

                {selectedRecord.treatment?.medications?.length > 0 && (
                  <DetailSection
                    title="Medications"
                    icon="medkit-outline"
                    color={COLORS.green}
                    background={COLORS.greenLight}
                  >
                    {selectedRecord.treatment.medications.map((med, index) => (
                      <View
                        key={`modal-med-${index}`}
                        style={styles.medicationItem}
                      >
                        <Text style={styles.medicationName}>
                          {med.name}
                        </Text>

                        <InfoRow label="Dosage" value={med.dosage || 'N/A'} />
                        <InfoRow label="Frequency" value={med.frequency || 'N/A'} />
                        <InfoRow label="Duration" value={med.duration || 'N/A'} />

                        {med.instructions && (
                          <InfoRow
                            label="Instructions"
                            value={med.instructions}
                          />
                        )}
                      </View>
                    ))}
                  </DetailSection>
                )}

                {selectedRecord.vitalSigns && (
                  <DetailSection
                    title="Vital Signs"
                    icon="heart-outline"
                    color={COLORS.orange}
                    background={COLORS.orangeLight}
                  >
                    <View style={styles.vitalsGrid}>
                      {selectedRecord.vitalSigns.bloodPressure && (
                        <VitalItem
                          icon="pulse-outline"
                          label="Blood Pressure"
                          value={selectedRecord.vitalSigns.bloodPressure}
                        />
                      )}

                      {selectedRecord.vitalSigns.heartRate && (
                        <VitalItem
                          icon="heart-outline"
                          label="Heart Rate"
                          value={`${selectedRecord.vitalSigns.heartRate} bpm`}
                        />
                      )}

                      {selectedRecord.vitalSigns.temperature && (
                        <VitalItem
                          icon="thermometer-outline"
                          label="Temperature"
                          value={`${selectedRecord.vitalSigns.temperature}°F`}
                        />
                      )}

                      {selectedRecord.vitalSigns.weight && (
                        <VitalItem
                          icon="scale-outline"
                          label="Weight"
                          value={`${selectedRecord.vitalSigns.weight} kg`}
                        />
                      )}

                      {selectedRecord.vitalSigns.height && (
                        <VitalItem
                          icon="resize-outline"
                          label="Height"
                          value={`${selectedRecord.vitalSigns.height} cm`}
                        />
                      )}
                    </View>
                  </DetailSection>
                )}

                {selectedRecord.followUp && (
                  <DetailSection
                    title="Follow-up"
                    icon="calendar-outline"
                    color={COLORS.purple}
                    background={COLORS.purpleLight}
                  >
                    {selectedRecord.followUp.nextAppointment && (
                      <InfoRow
                        label="Next Appointment"
                        value={formatDate(selectedRecord.followUp.nextAppointment)}
                      />
                    )}

                    {selectedRecord.followUp.instructions && (
                      <InfoRow
                        label="Instructions"
                        value={selectedRecord.followUp.instructions}
                      />
                    )}

                    {selectedRecord.followUp.warningSigns?.length > 0 && (
                      <InfoRow
                        label="Warning Signs"
                        value={selectedRecord.followUp.warningSigns.join(', ')}
                      />
                    )}
                  </DetailSection>
                )}

                {selectedRecord.doctorNotes && (
                  <DetailSection
                    title="Doctor's Notes"
                    icon="document-text-outline"
                    color={COLORS.muted}
                    background="#F8FAFC"
                  >
                    <Text style={styles.notesText}>
                      {selectedRecord.doctorNotes}
                    </Text>
                  </DetailSection>
                )}

                {selectedRecord.patientComplaints && (
                  <DetailSection
                    title="Patient Complaints"
                    icon="chatbox-ellipses-outline"
                    color={COLORS.orange}
                    background="#FFFBEB"
                  >
                    <Text style={styles.notesText}>
                      {selectedRecord.patientComplaints}
                    </Text>
                  </DetailSection>
                )}

                <TouchableOpacity
                  style={styles.modalDownloadButton}
                  disabled={downloadingId === selectedRecord._id}
                  onPress={() => handleDownloadRecord(selectedRecord)}
                >
                  {downloadingId === selectedRecord._id ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Ionicons
                      name="download-outline"
                      size={19}
                      color={COLORS.white}
                    />
                  )}

                  <Text style={styles.modalDownloadText}>
                    {downloadingId === selectedRecord._id
                      ? 'Preparing PDF...'
                      : 'Download / Share PDF'}
                  </Text>
                </TouchableOpacity>

                <View style={{ height: 25 }} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// -----------------------------------------
// REUSABLE DETAIL COMPONENTS
// -----------------------------------------

function DetailSection({
  title,
  icon,
  color,
  background,
  children,
}) {
  return (
    <View style={[styles.detailSection, { backgroundColor: background }]}>
      <View style={styles.detailSectionHeader}>
        <Ionicons name={icon} size={20} color={color} />

        <Text style={[styles.detailSectionTitle, { color: COLORS.text }]}>
          {title}
        </Text>
      </View>

      <View style={styles.detailSectionContent}>
        {children}
      </View>
    </View>
  );
}

function InfoRow({ label, value }) {
  if (!value) return null;

  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>
        {label}
      </Text>

      <Text style={styles.infoValue}>
        {String(value)}
      </Text>
    </View>
  );
}

function VitalItem({ icon, label, value }) {
  return (
    <View style={styles.vitalItem}>
      <Ionicons
        name={icon}
        size={20}
        color={COLORS.orange}
      />

      <Text style={styles.vitalLabel}>
        {label}
      </Text>

      <Text style={styles.vitalValue}>
        {value}
      </Text>
    </View>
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
  },

  contentContainer: {
    padding: 16,
    paddingBottom: 35,
  },

  // Loading

  loadingScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },

  loadingTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 18,
  },

  loadingDescription: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },

  // Error

  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },

  errorIcon: {
    width: 75,
    height: 75,
    borderRadius: 22,
    backgroundColor: COLORS.redLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },

  errorTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },

  errorDescription: {
    color: COLORS.muted,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
  },

  retryButton: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 25,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 22,
  },

  retryButtonText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },

  // Header

  headerCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 22,
    marginBottom: 18,
  },

  headerIcon: {
    width: 55,
    height: 55,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },

  headerTitle: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: '900',
  },

  headerDescription: {
    color: '#DBEAFE',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },

  headerStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
  },

  headerStat: {
    flex: 1,
  },

  headerStatNumber: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: '900',
  },

  headerStatLabel: {
    color: '#DBEAFE',
    fontSize: 10,
    marginTop: 4,
  },

  headerStatDivider: {
    width: 1,
    height: 35,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginHorizontal: 15,
  },

  // Search and filters

  searchCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    padding: 14,
    marginBottom: 21,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    minHeight: 49,
  },

  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    marginLeft: 9,
    paddingVertical: 10,
  },

  filterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingVertical: 11,
    marginTop: 11,
  },

  filterToggleActive: {
    backgroundColor: COLORS.blueLight,
    borderColor: '#BFDBFE',
  },

  filterToggleText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 12,
  },

  filterContent: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 15,
    paddingTop: 16,
  },

  filterLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 10,
    marginTop: 5,
  },

  typeFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 15,
  },

  typeFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },

  typeFilterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  typeFilterText: {
    fontSize: 10,
    color: COLORS.muted,
    fontWeight: '700',
  },

  typeFilterTextActive: {
    color: COLORS.white,
  },

  dateFilterContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFC',
    minHeight: 46,
  },

  dateInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    paddingVertical: 10,
  },

  clearFiltersButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 12,
    marginTop: 7,
  },

  clearFiltersText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
  },

  // Results

  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },

  resultsTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '900',
  },

  resultsDescription: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },

  latestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.blueLight,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 20,
  },

  latestBadgeText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: '800',
  },

  // Record card

  recordCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    overflow: 'hidden',
  },

  recordCardExpanded: {
    borderColor: '#BFDBFE',
  },

  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
  },

  recordIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  recordMain: {
    flex: 1,
    marginLeft: 11,
    marginRight: 7,
  },

  recordDiagnosis: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 7,
  },

  recordMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 5,
  },

  recordMetaText: {
    color: COLORS.muted,
    fontSize: 10,
    flexShrink: 1,
  },

  recordHeaderRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },

  recordTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 15,
    marginBottom: 8,
  },

  recordTypeText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'capitalize',
  },

  expandedContent: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 12,
    gap: 12,
  },

  // Detail sections

  detailSection: {
    borderRadius: 12,
    padding: 13,
  },

  detailSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },

  detailSectionTitle: {
    fontSize: 13,
    fontWeight: '900',
  },

  detailSectionContent: {
    gap: 10,
  },

  infoRow: {
    marginBottom: 5,
  },

  infoLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 4,
  },

  infoValue: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 19,
  },

  // Medication

  medicationItem: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    padding: 11,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    marginBottom: 8,
  },

  medicationTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },

  medicationName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '900',
    flex: 1,
  },

  medicationDosage: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '800',
  },

  // Vital signs

  vitalsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },

  vitalItem: {
    width: '48%',
    backgroundColor: COLORS.white,
    borderRadius: 10,
    padding: 11,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },

  vitalLabel: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 7,
  },

  vitalValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '900',
    marginTop: 4,
  },

  notesText: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 20,
  },

  // Record actions

  recordActions: {
    flexDirection: 'row',
    gap: 9,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  downloadButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    backgroundColor: COLORS.blueLight,
  },

  downloadButtonText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: '800',
  },

  detailsButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },

  detailsButtonText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '800',
  },

  // Empty state

  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 17,
    padding: 25,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  emptyIcon: {
    width: 78,
    height: 78,
    backgroundColor: COLORS.blueLight,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },

  emptyTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '900',
    textAlign: 'center',
  },

  emptyDescription: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 9,
    marginBottom: 18,
  },

  emptyButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },

  emptyButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },

  // Footer

  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 23,
  },

  footerText: {
    color: COLORS.muted,
    fontSize: 10,
  },

  // Modal

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.65)',
    justifyContent: 'flex-end',
  },

  modalContainer: {
    height: '92%',
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
  },

  modalHeader: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 15,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
  },

  modalHeaderIcon: {
    width: 43,
    height: 43,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  modalHeaderText: {
    flex: 1,
    marginLeft: 11,
  },

  modalTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '900',
  },

  modalSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 4,
  },

  modalCloseButton: {
    width: 37,
    height: 37,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },

  modalBody: {
    padding: 14,
  },

  doctorInfoCard: {
    backgroundColor: COLORS.white,
    borderRadius: 13,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  doctorInfoName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '900',
  },

  doctorInfoSpecialty: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 4,
  },

  modalDownloadButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 9,
    marginTop: 16,
  },

  modalDownloadText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
});
