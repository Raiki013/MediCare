
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const featureDetails = {
  Appointments: {
    title: 'My Appointments',
    subtitle: 'View and manage your hospital appointments.',
    icon: 'calendar-outline',
  },
  MedicalRecords: {
    title: 'My Medical Records',
    subtitle: 'Your medical history and clinical records will appear here.',
    icon: 'document-text-outline',
  },
  TreatmentRecords: {
    title: 'Treatment Plan',
    subtitle: 'Your treatment information will appear here.',
    icon: 'clipboard-outline',
  },
  Notifications: {
    title: 'Notifications',
    subtitle: 'Your appointment and account updates will appear here.',
    icon: 'notifications-outline',
  },
};

const FeatureScreen = ({ route, navigation }) => {
  const screenName = route?.name || 'Appointments';
  const feature = featureDetails[screenName] || featureDetails.Appointments;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconContainer}>
          <Ionicons name={feature.icon} size={39} color="#286DF6" />
        </View>

        <Text style={styles.title}>{feature.title}</Text>

        <Text style={styles.subtitle}>{feature.subtitle}</Text>

        <View style={styles.notice}>
          <Ionicons
            name="construct-outline"
            size={18}
            color="#B7791F"
          />

          <Text style={styles.noticeText}>
            This mobile screen has not been converted yet.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => navigation.navigate('Dashboard')}
        >
          <Ionicons name="home-outline" size={18} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>Back to Dashboard</Text>
        </TouchableOpacity>

        {screenName === 'Appointments' && (
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('Doctors')}
          >
            <Text style={styles.secondaryButtonText}>
              Find a Doctor
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export default FeatureScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FC',
    justifyContent: 'center',
    padding: 22,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 25,
    alignItems: 'center',
    elevation: 2,
  },
  iconContainer: {
    width: 83,
    height: 83,
    borderRadius: 45,
    backgroundColor: '#EAF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    color: '#18345D',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: '#8291A6',
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
  },
  notice: {
    backgroundColor: '#FFF7E8',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 23,
    marginBottom: 20,
  },
  noticeText: {
    color: '#95651A',
    fontSize: 11,
    flex: 1,
  },
  primaryButton: {
    backgroundColor: '#286DF6',
    borderRadius: 11,
    paddingVertical: 13,
    paddingHorizontal: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryButton: {
    marginTop: 13,
    padding: 10,
  },
  secondaryButtonText: {
    color: '#286DF6',
    fontWeight: '700',
    fontSize: 13,
  },
});
