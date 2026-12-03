
import React from 'react';

import {
  View,
  Text,
  Image,
  ActivityIndicator,
  StyleSheet,
  StatusBar,
} from 'react-native';

export default function MediCareLoader({
  message = 'Preparing your healthcare experience...',
}) {
  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor="#F4F7FC"
        barStyle="dark-content"
      />

      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/app-icon.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.title}>
          MediCare
        </Text>

        <Text style={styles.subtitle}>
          Your Health, Our Priority
        </Text>

        <View style={styles.loaderContainer}>
          <ActivityIndicator
            size="large"
            color="#286DF6"
          />
        </View>

        <Text style={styles.message}>
          {message}
        </Text>
      </View>

      <Text style={styles.footer}>
        MediCare Healthcare Services
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FC',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },

  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoContainer: {
    width: 116,
    height: 116,
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#286DF6',
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },

  logo: {
    width: 94,
    height: 94,
  },

  title: {
    marginTop: 25,
    fontSize: 30,
    fontWeight: '800',
    color: '#174A9B',
    letterSpacing: 0.5,
  },

  subtitle: {
    marginTop: 8,
    fontSize: 14,
    color: '#7185A5',
    fontWeight: '500',
  },

  loaderContainer: {
    marginTop: 38,
  },

  message: {
    marginTop: 16,
    fontSize: 13,
    color: '#526987',
    textAlign: 'center',
  },

  footer: {
    position: 'absolute',
    bottom: 35,
    fontSize: 11,
    color: '#9AAAC0',
    letterSpacing: 0.3,
  },
});
