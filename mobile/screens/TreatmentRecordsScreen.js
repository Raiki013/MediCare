
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { medicalRecordsAPI } from '../services/api';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

const COLORS = {
  primary: '#286DF6',
  primaryLight: '#EAF1FF',
  background: '#F4F7FC',
  white: '#FFFFFF',
  text: '#183153',
  secondary: '#64748B',
  muted: '#94A3B8',
  border: '#E2E8F0',
  green: '#16A34A',
  greenLight: '#EAF8EF',
  purple: '#7C3AED',
  purpleLight: '#F2EBFF',
  orange: '#EA580C',
  orangeLight: '#FFF2E8',
  red: '#DC2626',
  redLight: '#FEF2F2',
};

const getDoctorName = (doctor) => {
  if (!doctor) return 'Doctor not specified';
  const name = `${doctor.firstName || ''} ${doctor.lastName || ''}`.trim();
  return name ? `Dr. ${name}` : 'Doctor not specified';
};

const safeText = (value, fallback = 'Not specified') => {
  if (value === null || value === undefined || value === '') return fallback;
  return String(value);
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const formatDate = (dateString) => {
  if (!dateString) return 'Date unavailable';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatDateTime = (dateString) => {
  if (!dateString) return 'Date unavailable';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getRecordStatus = (record) => {
  const recordDate = new Date(record?.createdAt);
  const today = new Date();

  if (Number.isNaN(recordDate.getTime())) {
    return {
      label: 'Recorded',
      color: COLORS.secondary,
      background: '#F1F5F9',
      icon: 'document-text-outline',
    };
  }

  if (recordDate.toDateString() === today.toDateString()) {
    return {
      label: 'Active today',
      color: COLORS.primary,
      background: COLORS.primaryLight,
      icon: 'flash-outline',
    };
  }

  if (recordDate > today) {
    return {
      label: 'Upcoming',
      color: COLORS.purple,
      background: COLORS.purpleLight,
      icon: 'time-outline',
    };
  }

  return {
    label: 'Recorded',
    color: COLORS.green,
    background: COLORS.greenLight,
    icon: 'checkmark-circle-outline',
  };
};

const getTreatmentSummary = (record) => {
  const parts = [];
  const treatment = record?.treatment || {};

  if (treatment.medications?.length) {
    parts.push(`${treatment.medications.length} medication(s)`);
  }

  if (Array.isArray(treatment.procedures) && treatment.procedures.length) {
    parts.push(`${treatment.procedures.length} procedure(s)`);
  }

  if (Array.isArray(treatment.recommendations) && treatment.recommendations.length) {
    parts.push(`${treatment.recommendations.length} recommendation(s)`);
  }

  return parts.length ? parts.join(' • ') : 'Treatment plan details available';
};

const SectionTitle = ({ icon, title, color = COLORS.primary }) => (
  <View style={styles.sectionTitleRow}>
    <View style={[styles.sectionIcon, { backgroundColor: `${color}15` }]}>
      <Ionicons name={icon} size={19} color={color} />
    </View>
    <Text style={styles.sectionTitle}>{title}</Text>
  </View>
);

const DetailRow = ({ label, value }) => {
  if (value === null || value === undefined || value === '') return null;

  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{String(value)}</Text>
    </View>
  );
};

const BulletList = ({ items, color = COLORS.primary }) => {
  if (!Array.isArray(items) || items.length === 0) return null;

  return (
    <View style={styles.bulletList}>
      {items.map((item, index) => (
        <View key={`${index}-${String(item)}`} style={styles.bulletRow}>
          <View style={[styles.bullet, { backgroundColor: color }]} />
          <Text style={styles.bulletText}>{String(item)}</Text>
        </View>
      ))}
    </View>
  );
};

// ==========================================
// MAIN SCREEN
// ==========================================

export default function TreatmentRecordsScreen({ navigation }) {
  const { user } = useAuth();

  const [treatments, setTreatments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadTreatments = useCallback(async (isRefresh = false) => {
    if (!user?._id) {
      setTreatments([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const response = await medicalRecordsAPI.getByPatient(user._id);

      const records =
        response?.data?.data?.medicalRecords ||
        response?.data?.medicalRecords ||
        [];

      const treatmentRecords = Array.isArray(records)
        ? records
            .filter((record) => record.recordType === 'treatment')
            .sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            )
        : [];

      setTreatments(treatmentRecords);
    } catch (err) {
      console.error(
        'Treatment records loading error:',
        err?.response?.data || err?.message || err
      );

      setError(
        err?.response?.data?.message ||
        'Unable to load your treatment records. Please try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?._id]);

  useEffect(() => {
    loadTreatments();
  }, [loadTreatments]);

  const filteredTreatments = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return treatments.filter((record) => {
      const doctor = record.doctorId || {};
      const medications = record.treatment?.medications || [];

      const searchableText = [
        record.diagnosis?.mainProblem,
        doctor.firstName,
        doctor.lastName,
        doctor.specialization,
        ...medications.map((med) => med?.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !search || searchableText.includes(search);
      const matchesDate =
        !filterDate ||
        record.createdAt?.split('T')[0] === filterDate;

      return matchesSearch && matchesDate;
    });
  }, [treatments, searchTerm, filterDate]);

  const openDetails = (record) => {
    setSelectedRecord(record);
    setShowDetailsModal(true);
  };

  const closeDetails = () => {
    setShowDetailsModal(false);
  };

  const getQuickDate = (period) => {
    const today = new Date();
    let date;

    if (period === 'Today') {
      date = today;
    } else if (period === 'This Week') {
      date = new Date(today);
      date.setDate(today.getDate() - 7);
    } else if (period === 'This Month') {
      date = new Date(today.getFullYear(), today.getMonth(), 1);
    }

    if (date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      setFilterDate(`${year}-${month}-${day}`);
    }
  };

  // ==========================================
  // PDF EXPORT
  // ==========================================

  const handleDownloadRecord = async (record) => {
    try {
      const patientName = `${user?.firstName || ''} ${user?.lastName || ''}`.trim();
      const doctorName = getDoctorName(record.doctorId);
      const medications = record.treatment?.medications || [];
      const procedures = record.treatment?.procedures || [];
      const recommendations = record.treatment?.recommendations || [];

      const medicationHtml = medications.length
        ? medications.map((med) => `
            <div class="item">
              <strong>${escapeHtml(med.name)}</strong>
              <p>Dosage: ${escapeHtml(med.dosage)}</p>
              <p>Frequency: ${escapeHtml(med.frequency)}</p>
              <p>Duration: ${escapeHtml(med.duration)}</p>
              ${med.instructions ? `<p>Instructions: ${escapeHtml(med.instructions)}</p>` : ''}
            </div>
          `).join('')
        : '<p>No medications listed.</p>';

      const listHtml = (items) =>
        items.length
          ? `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
          : '<p>None listed.</p>';

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #183153;
              padding: 28px;
              line-height: 1.5;
            }
            .header {
              background: #286DF6;
              color: white;
              padding: 22px;
              text-align: center;
              border-radius: 10px;
            }
            .header h1 { margin: 0 0 5px; }
            .section { margin-top: 25px; }
            .section h2 {
              color: #286DF6;
              border-bottom: 1px solid #dbe5f5;
              padding-bottom: 7px;
              font-size: 17px;
            }
            .item {
              background: #f4f7fc;
              padding: 12px;
              margin: 10px 0;
              border-radius: 7px;
            }
            .item p { margin: 4px 0; }
            .footer {
              margin-top: 35px;
              text-align: center;
              color: #64748b;
              font-size: 10px;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Treatment Plan</h1>
            <div>MediCare Clinic - Confidential Medical Document</div>
          </div>

          <div class="section">
            <h2>Patient Information</h2>
            <p><strong>Name:</strong> ${escapeHtml(patientName || 'Patient')}</p>
            <p><strong>Record Date:</strong> ${escapeHtml(formatDate(record.createdAt))}</p>
          </div>

          <div class="section">
            <h2>Doctor Information</h2>
            <p><strong>Doctor:</strong> ${escapeHtml(doctorName)}</p>
            <p><strong>Specialization:</strong> ${escapeHtml(record.doctorId?.specialization || 'General Practice')}</p>
          </div>

          <div class="section">
            <h2>Diagnosis</h2>
            <p><strong>Main Problem:</strong> ${escapeHtml(record.diagnosis?.mainProblem || 'Not specified')}</p>
            <p><strong>Notes:</strong> ${escapeHtml(record.diagnosis?.notes || 'None')}</p>
          </div>

          <div class="section">
            <h2>Medications</h2>
            ${medicationHtml}
          </div>

          <div class="section">
            <h2>Procedures</h2>
            ${listHtml(procedures)}
          </div>

          <div class="section">
            <h2>Recommendations</h2>
            ${listHtml(recommendations)}
          </div>

          <div class="section">
            <h2>Doctor's Notes</h2>
            <p>${escapeHtml(record.doctorNotes || 'None')}</p>
          </div>

          <div class="footer">
            Generated on ${escapeHtml(new Date().toLocaleDateString())}<br />
            This is a confidential medical document. Handle with care.
          </div>
        </body>
        </html>
      `;

      const file = await Print.printToFileAsync({ html });

      const canShare = await Sharing.isAvailableAsync();

      if (!canShare) {
        Alert.alert(
          'PDF Created',
          `Your treatment plan PDF was created at:\n${file.uri}`
        );
        return;
      }

      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Share Treatment Plan',
        UTI: 'com.adobe.pdf',
      });
    } catch (err) {
      console.error('Treatment PDF error:', err);
      Alert.alert(
        'PDF Error',
        'Unable to create or share the treatment plan PDF. Please try again.'
      );
    }
  };

  // ==========================================
  // LOADING AND ERROR STATES
  // ==========================================

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.stateTitle}>Loading Your Treatment Journey</Text>
        <Text style={styles.stateDescription}>
          Please wait while we fetch your treatment information.
        </Text>
      </View>
    );
  }

  if (error && treatments.length === 0) {
    return (
      <View style={styles.centerState}>
        <View style={[styles.stateIcon, { backgroundColor: COLORS.redLight }]}>
          <Ionicons name="alert-circle-outline" size={42} color={COLORS.red} />
        </View>
        <Text style={styles.stateTitle}>Unable to Load Records</Text>
        <Text style={styles.stateDescription}>{error}</Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => loadTreatments()}
        >
          <Ionicons name="refresh-outline" size={18} color={COLORS.white} />
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  // ==========================================
  // MAIN UI
  // ==========================================

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadTreatments(true)}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        {/* Header */}
        <View style={styles.headerCard}>
          <View style={styles.headerIcon}>
            <Ionicons name="medkit-outline" size={30} color={COLORS.white} />
          </View>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>My Treatment Plans</Text>
            <Text style={styles.headerSubtitle}>
              Track your prescribed treatments and monitor your health journey.
            </Text>
          </View>
        </View>

        {/* Search and Filters */}
        <View style={styles.filterCard}>
          <View style={styles.searchContainer}>
            <Ionicons name="search-outline" size={20} color={COLORS.muted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search condition, medication, or doctor..."
              placeholderTextColor={COLORS.muted}
              value={searchTerm}
              onChangeText={setSearchTerm}
              returnKeyType="search"
            />
            {searchTerm.length > 0 && (
              <Pressable onPress={() => setSearchTerm('')}>
                <Ionicons name="close-circle" size={20} color={COLORS.muted} />
              </Pressable>
            )}
          </View>

          <View style={styles.filterActions}>
            <View style={styles.dateInputContainer}>
              <Ionicons name="calendar-outline" size={18} color={COLORS.secondary} />
              <TextInput
                style={styles.dateInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={COLORS.muted}
                value={filterDate}
                onChangeText={setFilterDate}
                autoCapitalize="none"
                maxLength={10}
              />
              {filterDate.length > 0 && (
                <Pressable onPress={() => setFilterDate('')}>
                  <Ionicons name="close-circle" size={17} color={COLORS.muted} />
                </Pressable>
              )}
            </View>

            <Pressable
              style={[
                styles.filterToggle,
                showFilters && styles.filterToggleActive,
              ]}
              onPress={() => setShowFilters((previous) => !previous)}
            >
              <Ionicons
                name="options-outline"
                size={18}
                color={showFilters ? COLORS.white : COLORS.primary}
              />
              <Text
                style={[
                  styles.filterToggleText,
                  showFilters && { color: COLORS.white },
                ]}
              >
                Filters
              </Text>
              <Ionicons
                name={showFilters ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={showFilters ? COLORS.white : COLORS.primary}
              />
            </Pressable>
          </View>

          {showFilters && (
            <View style={styles.quickFilters}>
              <Text style={styles.quickFilterLabel}>QUICK DATE FILTERS</Text>
              <View style={styles.quickFilterButtons}>
                <Pressable
                  style={[
                    styles.quickFilterButton,
                    !filterDate && styles.quickFilterSelected,
                  ]}
                  onPress={() => setFilterDate('')}
                >
                  <Text
                    style={[
                      styles.quickFilterText,
                      !filterDate && styles.quickFilterTextSelected,
                    ]}
                  >
                    All Dates
                  </Text>
                </Pressable>

                {['Today', 'This Week', 'This Month'].map((label) => (
                  <Pressable
                    key={label}
                    style={styles.quickFilterButton}
                    onPress={() => getQuickDate(label)}
                  >
                    <Text style={styles.quickFilterText}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* Results */}
        <View style={styles.resultsHeader}>
          <View>
            <Text style={styles.resultsTitle}>Treatment History</Text>
            <Text style={styles.resultsSubtitle}>
              Showing {filteredTreatments.length} of {treatments.length} treatment plans
            </Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{filteredTreatments.length}</Text>
          </View>
        </View>

        {/* Empty state */}
        {filteredTreatments.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="heart-outline" size={42} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>
              {searchTerm || filterDate
                ? 'No Treatment Plans Found'
                : 'No Treatment Plans Yet'}
            </Text>
            <Text style={styles.emptyDescription}>
              {searchTerm || filterDate
                ? 'Try adjusting your search or date filter.'
                : 'Your treatment plans will appear here once prescribed by your doctor.'}
            </Text>

            {(searchTerm || filterDate) ? (
              <Pressable
                style={styles.secondaryButton}
                onPress={() => {
                  setSearchTerm('');
                  setFilterDate('');
                }}
              >
                <Text style={styles.secondaryButtonText}>Clear Filters</Text>
              </Pressable>
            ) : (
              <Pressable
                style={styles.primaryButton}
                onPress={() => navigation.navigate('Doctors')}
              >
                <Ionicons name="calendar-outline" size={18} color={COLORS.white} />
                <Text style={styles.primaryButtonText}>Book Appointment</Text>
              </Pressable>
            )}
          </View>
        ) : (
          filteredTreatments.map((record, index) => (
            <TreatmentListItem
              key={record._id || `${record.createdAt}-${index}`}
              record={record}
              stepNumber={filteredTreatments.length - index}
              onViewDetails={() => openDetails(record)}
              onDownload={() => handleDownloadRecord(record)}
            />
          ))
        )}

        <View style={styles.bottomNote}>
          <Ionicons name="shield-checkmark-outline" size={16} color={COLORS.secondary} />
          <Text style={styles.bottomNoteText}>
            Your medical information is private and confidential.
          </Text>
        </View>
      </ScrollView>

      {/* Details Modal */}
      <TreatmentDetailsModal
        visible={showDetailsModal}
        record={selectedRecord}
        onClose={closeDetails}
        onDownload={() => {
          if (selectedRecord) handleDownloadRecord(selectedRecord);
        }}
      />
    </View>
  );
}

// ==========================================
// TREATMENT LIST ITEM
// ==========================================

function TreatmentListItem({
  record,
  stepNumber,
  onViewDetails,
  onDownload,
}) {
  const [expanded, setExpanded] = useState(false);

  const status = getRecordStatus(record);
  const medications = record.treatment?.medications || [];
  const procedures = record.treatment?.procedures || [];
  const recommendations = record.treatment?.recommendations || [];

  return (
    <View style={styles.recordCard}>
      <Pressable
        style={styles.recordHeader}
        onPress={() => setExpanded((previous) => !previous)}
      >
        <View style={styles.stepColumn}>
          <View style={[styles.stepIcon, { backgroundColor: status.background }]}>
            <Ionicons
              name={status.icon}
              size={23}
              color={status.color}
            />
          </View>
          <View style={styles.stepLine} />
        </View>

        <View style={styles.recordMain}>
          <View style={styles.recordTopRow}>
            <Text style={styles.recordTitle}>
              Treatment Plan #{stepNumber}
            </Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={21}
              color={COLORS.secondary}
            />
          </View>

          <View style={styles.recordMetaRow}>
            <View style={[styles.statusBadge, { backgroundColor: status.background }]}>
              <Text style={[styles.statusText, { color: status.color }]}>
                {status.label}
              </Text>
            </View>
            <Text style={styles.recordDate}>
              {formatDate(record.createdAt)}
            </Text>
          </View>

          {record.diagnosis?.mainProblem ? (
            <Text style={styles.diagnosisText} numberOfLines={2}>
              {record.diagnosis.mainProblem}
            </Text>
          ) : null}

          <Text style={styles.summaryText}>
            {getTreatmentSummary(record)}
          </Text>

          <Text style={styles.doctorText}>
            <Ionicons name="person-outline" size={13} color={COLORS.secondary} />
            {' '}{getDoctorName(record.doctorId)}
          </Text>
        </View>
      </Pressable>

      {expanded && (
        <View style={styles.expandedContent}>
          <View style={styles.expandedDivider} />

          <View style={styles.statusPanel}>
            <Ionicons
              name={status.icon}
              size={22}
              color={status.color}
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.statusPanelTitle, { color: status.color }]}>
                {status.label}
              </Text>
              <Text style={styles.statusPanelText}>
                Treatment record dated {formatDate(record.createdAt)}.
                Follow your doctor's instructions for this treatment plan.
              </Text>
            </View>
          </View>

          {medications.length > 0 && (
            <View style={styles.expandedSection}>
              <SectionTitle icon="medical-outline" title="Medications" />
              {medications.map((med, index) => (
                <View key={`${med.name}-${index}`} style={styles.medicationCard}>
                  <View style={styles.medicationTop}>
                    <Text style={styles.medicationName}>
                      {safeText(med.name)}
                    </Text>
                    <Text style={styles.dosageBadge}>
                      {safeText(med.dosage)}
                    </Text>
                  </View>
                  <DetailRow label="Frequency" value={med.frequency} />
                  <DetailRow label="Duration" value={med.duration} />
                  <DetailRow label="Instructions" value={med.instructions} />
                </View>
              ))}
            </View>
          )}

          {procedures.length > 0 && (
            <View style={styles.expandedSection}>
              <SectionTitle
                icon="fitness-outline"
                title="Procedures"
                color={COLORS.purple}
              />
              <BulletList items={procedures} color={COLORS.purple} />
            </View>
          )}

          {recommendations.length > 0 && (
            <View style={styles.expandedSection}>
              <SectionTitle
                icon="document-text-outline"
                title="Recommendations"
                color={COLORS.orange}
              />
              <BulletList items={recommendations} color={COLORS.orange} />
            </View>
          )}

          {record.doctorNotes ? (
            <View style={styles.notesCard}>
              <SectionTitle
                icon="chatbox-ellipses-outline"
                title="Doctor's Notes"
                color={COLORS.secondary}
              />
              <Text style={styles.notesText}>{record.doctorNotes}</Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <Pressable style={styles.viewButton} onPress={onViewDetails}>
              <Ionicons name="eye-outline" size={18} color={COLORS.primary} />
              <Text style={styles.viewButtonText}>View Details</Text>
            </Pressable>

            <Pressable style={styles.downloadButton} onPress={onDownload}>
              <Ionicons name="download-outline" size={18} color={COLORS.white} />
              <Text style={styles.downloadButtonText}>PDF</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

// ==========================================
// TREATMENT DETAILS MODAL
// ==========================================

function TreatmentDetailsModal({
  visible,
  record,
  onClose,
  onDownload,
}) {
  if (!record) return null;

  const status = getRecordStatus(record);
  const medications = record.treatment?.medications || [];
  const procedures = record.treatment?.procedures || [];
  const recommendations = record.treatment?.recommendations || [];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View style={styles.modalHeaderIcon}>
              <Ionicons name="medkit-outline" size={25} color={COLORS.white} />
            </View>
            <View style={styles.modalHeaderText}>
              <Text style={styles.modalTitle}>Treatment Plan Details</Text>
              <Text style={styles.modalSubtitle}>
                {formatDateTime(record.createdAt)}
              </Text>
            </View>
            <Pressable style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={23} color={COLORS.secondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.modalStatus, { backgroundColor: status.background }]}>
              <Ionicons name={status.icon} size={21} color={status.color} />
              <Text style={[styles.modalStatusText, { color: status.color }]}>
                {status.label}
              </Text>
            </View>

            <View style={styles.doctorInfoCard}>
              <View style={styles.doctorAvatar}>
                <Ionicons name="person-outline" size={22} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.doctorInfoName}>
                  {getDoctorName(record.doctorId)}
                </Text>
                <Text style={styles.doctorInfoSpecialty}>
                  {safeText(record.doctorId?.specialization, 'General Practice')}
                </Text>
              </View>
            </View>

            {record.diagnosis && (
              <View style={styles.modalSection}>
                <SectionTitle icon="fitness-outline" title="Diagnosis" />
                <View style={styles.modalSectionCard}>
                  <DetailRow
                    label="Main Problem"
                    value={record.diagnosis.mainProblem}
                  />
                  {record.diagnosis.symptoms?.length > 0 && (
                    <>
                      <Text style={styles.detailLabel}>Symptoms</Text>
                      <BulletList items={record.diagnosis.symptoms} color={COLORS.orange} />
                    </>
                  )}
                  <DetailRow
                    label="Clinical Notes"
                    value={record.diagnosis.notes}
                  />
                </View>
              </View>
            )}

            {medications.length > 0 && (
              <View style={styles.modalSection}>
                <SectionTitle icon="medical-outline" title="Medications" />
                {medications.map((med, index) => (
                  <View key={`${med.name}-${index}`} style={styles.modalMedication}>
                    <Text style={styles.medicationName}>{safeText(med.name)}</Text>
                    <DetailRow label="Dosage" value={med.dosage} />
                    <DetailRow label="Frequency" value={med.frequency} />
                    <DetailRow label="Duration" value={med.duration} />
                    <DetailRow label="Instructions" value={med.instructions} />
                  </View>
                ))}
              </View>
            )}

            {procedures.length > 0 && (
              <View style={styles.modalSection}>
                <SectionTitle
                  icon="fitness-outline"
                  title="Procedures"
                  color={COLORS.purple}
                />
                <View style={styles.modalSectionCard}>
                  <BulletList items={procedures} color={COLORS.purple} />
                </View>
              </View>
            )}

            {recommendations.length > 0 && (
              <View style={styles.modalSection}>
                <SectionTitle
                  icon="clipboard-outline"
                  title="Recommendations"
                  color={COLORS.orange}
                />
                <View style={styles.modalSectionCard}>
                  <BulletList items={recommendations} color={COLORS.orange} />
                </View>
              </View>
            )}

            {record.doctorNotes ? (
              <View style={styles.modalSection}>
                <SectionTitle
                  icon="chatbox-ellipses-outline"
                  title="Doctor's Notes"
                  color={COLORS.secondary}
                />
                <View style={styles.modalSectionCard}>
                  <Text style={styles.notesText}>{record.doctorNotes}</Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.modalFooter}>
            <Pressable style={styles.modalCloseButton} onPress={onClose}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
            <Pressable style={styles.modalDownloadButton} onPress={onDownload}>
              <Ionicons name="download-outline" size={18} color={COLORS.white} />
              <Text style={styles.modalDownloadText}>Share PDF</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 35,
  },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 20,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: '#E8EEF8',
    elevation: 2,
    shadowColor: '#183153',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  headerIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 15,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 21,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
  filterCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 15,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: '#E8EEF8',
  },
  searchContainer: {
    height: 49,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F7F9FD',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 13,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    marginLeft: 9,
    paddingVertical: 0,
  },
  filterActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 9,
  },
  dateInputContainer: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  dateInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    marginLeft: 7,
    paddingVertical: 0,
  },
  filterToggle: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: COLORS.primaryLight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterToggleActive: {
    backgroundColor: COLORS.primary,
  },
  filterToggleText: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: 12,
  },
  quickFilters: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 15,
    paddingTop: 15,
  },
  quickFilterLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 10,
  },
  quickFilterButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickFilterButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
  },
  quickFilterSelected: {
    backgroundColor: COLORS.primary,
  },
  quickFilterText: {
    color: COLORS.secondary,
    fontSize: 11,
    fontWeight: '700',
  },
  quickFilterTextSelected: {
    color: COLORS.white,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  resultsTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  resultsSubtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 4,
  },
  countBadge: {
    minWidth: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  countBadgeText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  recordCard: {
    backgroundColor: COLORS.white,
    borderRadius: 19,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: '#E7EDF6',
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#183153',
    shadowOpacity: 0.04,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  recordHeader: {
    flexDirection: 'row',
    padding: 15,
  },
  stepColumn: {
    alignItems: 'center',
    marginRight: 13,
  },
  stepIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: {
    width: 2,
    flex: 1,
    minHeight: 25,
    backgroundColor: '#E8EEF8',
    marginTop: 7,
  },
  recordMain: {
    flex: 1,
  },
  recordTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recordTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
    marginRight: 8,
  },
  recordMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
    gap: 9,
    flexWrap: 'wrap',
  },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  recordDate: {
    color: COLORS.secondary,
    fontSize: 11,
  },
  diagnosisText: {
    color: COLORS.orange,
    fontSize: 13,
    fontWeight: '700',
    marginTop: 11,
  },
  summaryText: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 8,
    lineHeight: 18,
  },
  doctorText: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 10,
  },
  expandedContent: {
    paddingHorizontal: 15,
    paddingBottom: 16,
  },
  expandedDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginBottom: 15,
  },
  statusPanel: {
    backgroundColor: '#F3F7FF',
    borderRadius: 13,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 18,
  },
  statusPanelTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  statusPanelText: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 3,
  },
  expandedSection: {
    marginBottom: 19,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
  },
  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  medicationCard: {
    backgroundColor: '#F4F8FF',
    borderWidth: 1,
    borderColor: '#DCE8FF',
    borderRadius: 13,
    padding: 13,
    marginBottom: 9,
  },
  medicationTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 9,
    gap: 8,
  },
  medicationName: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  dosageBadge: {
    color: COLORS.primary,
    backgroundColor: '#E4EDFF',
    overflow: 'hidden',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: '800',
  },
  detailRow: {
    paddingVertical: 5,
  },
  detailLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 3,
  },
  detailValue: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 18,
  },
  bulletList: {
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  bullet: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginTop: 6,
  },
  bulletText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 19,
  },
  notesCard: {
    backgroundColor: '#F7F9FC',
    borderRadius: 13,
    padding: 13,
    marginBottom: 15,
  },
  notesText: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 14,
  },
  viewButton: {
    borderWidth: 1,
    borderColor: '#C9D9FF',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  viewButtonText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  downloadButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  downloadButtonText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 25,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: {
    width: 78,
    height: 78,
    borderRadius: 25,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 17,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyDescription: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 9,
    marginBottom: 19,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryButton: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: 11,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  bottomNote: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
    marginTop: 20,
  },
  bottomNoteText: {
    color: COLORS.secondary,
    fontSize: 10,
  },
  centerState: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  stateIcon: {
    width: 78,
    height: 78,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 17,
  },
  stateTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 17,
  },
  stateDescription: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 20,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 27, 50, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '92%',
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalHeaderIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  modalHeaderText: {
    flex: 1,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 4,
  },
  closeButton: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    flex: 1,
  },
  modalContent: {
    padding: 16,
    paddingBottom: 25,
  },
  modalStatus: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  modalStatusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  doctorInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    padding: 14,
    borderRadius: 14,
    marginBottom: 18,
  },
  doctorAvatar: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  doctorInfoName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  doctorInfoSpecialty: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 4,
  },
  modalSection: {
    marginBottom: 19,
  },
  modalSectionCard: {
    backgroundColor: COLORS.white,
    borderRadius: 13,
    padding: 14,
  },
  modalMedication: {
    backgroundColor: COLORS.white,
    borderRadius: 13,
    padding: 14,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalFooter: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    padding: 14,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  modalCloseButton: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
  },
  modalCloseText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  modalDownloadButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  modalDownloadText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
});
