
const express = require('express');
const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();

// ======================================================
// GET ALL APPOINTMENTS
// ======================================================
router.get('/', authenticateToken, async (req, res) => {
  try {
    const filter = {};

    if (req.user.userType === 'patient') {
      filter.patientId = req.user.id;
    } else if (req.user.userType === 'doctor') {
      filter.doctorId = req.user.id;
    }

    const appointments = await Appointment.find(filter)
      .populate('patientId', 'firstName lastName email phone')
      .populate('doctorId', 'firstName lastName email')
      .sort({ appointmentDate: -1 });

    res.json({
      success: true,
      data: { appointments }
    });
  } catch (error) {
    console.error('Get appointments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get appointments',
      error: error.message
    });
  }
});

// ======================================================
// CREATE APPOINTMENT
// ======================================================
router.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      doctorId,
      appointmentDate,
      startTime,
      endTime,
      appointmentType,
      reason,
      symptoms,
      department
    } = req.body;

    if (
      !doctorId ||
      !appointmentDate ||
      !startTime ||
      !endTime ||
      !appointmentType ||
      !reason
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required appointment details'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID'
      });
    }

    const patientId = req.user.id;

    const isAvailable = await Appointment.isTimeAvailable(
      doctorId,
      appointmentDate,
      startTime,
      endTime
    );

    if (!isAvailable) {
      return res.status(409).json({
        success: false,
        message: 'This appointment time is already booked. Please select another time.'
      });
    }

    const appointment = new Appointment({
      patientId,
      doctorId,
      appointmentDate,
      startTime,
      endTime,
      appointmentType,
      reason,
      symptoms: symptoms || [],
      department,
      status: 'scheduled'
    });

    await appointment.save();

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully',
      data: { appointment }
    });
  } catch (error) {
    console.error('Create appointment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create appointment',
      error: error.message
    });
  }
});

// ======================================================
// GET APPOINTMENT BY ID
// ======================================================
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'firstName lastName email phone')
      .populate('doctorId', 'firstName lastName email');

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    res.json({
      success: true,
      data: { appointment }
    });
  } catch (error) {
    console.error('Get appointment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get appointment',
      error: error.message
    });
  }
});

// ======================================================
// UPDATE APPOINTMENT
// ======================================================
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const allowedFields = [
      'appointmentDate',
      'startTime',
      'endTime',
      'reason',
      'symptoms',
      'notes',
      'status',
      'department',
      'cancellationReason'
    ];

    const updateData = {};

    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    res.json({
      success: true,
      message: 'Appointment updated successfully',
      data: { appointment }
    });
  } catch (error) {
    console.error('Update appointment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update appointment',
      error: error.message
    });
  }
});

// ======================================================
// CANCEL APPOINTMENT
// ======================================================
router.put('/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    if (!['scheduled', 'confirmed'].includes(appointment.status)) {
      return res.status(400).json({
        success: false,
        message: 'This appointment cannot be cancelled'
      });
    }

    appointment.status = 'cancelled';
    appointment.cancellationReason =
      req.body.cancellationReason || 'Cancelled by patient';

    await appointment.save();

    res.json({
      success: true,
      message: 'Appointment cancelled successfully',
      data: { appointment }
    });
  } catch (error) {
    console.error('Cancel appointment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel appointment',
      error: error.message
    });
  }
});

// ======================================================
// CHECK IN
// ======================================================
router.put('/:id/checkin', authenticateToken, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    appointment.checkIn();
    await appointment.save();

    res.json({
      success: true,
      message: 'Patient checked in successfully',
      data: { appointment }
    });
  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check in',
      error: error.message
    });
  }
});

// ======================================================
// PAYMENT
// ======================================================
router.put('/:id/payment', authenticateToken, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    appointment.paymentStatus = true;
    appointment.paidAt = new Date();

    await appointment.save();

    res.json({
      success: true,
      message: 'Payment processed successfully',
      data: { appointment }
    });
  } catch (error) {
    console.error('Payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process payment',
      error: error.message
    });
  }
});

// ======================================================
// DELETE APPOINTMENT
// ======================================================
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const appointment = await Appointment.findByIdAndDelete(req.params.id);

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found'
      });
    }

    res.json({
      success: true,
      message: 'Appointment deleted successfully'
    });
  } catch (error) {
    console.error('Delete appointment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete appointment',
      error: error.message
    });
  }
});

// ======================================================
// GET AVAILABLE AND BOOKED TIME SLOTS
// ======================================================
router.get('/availability/:doctorId', async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({
        success: false,
        message: 'Date is required'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID'
      });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use YYYY-MM-DD'
      });
    }

    const dayStart = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(dayStart.getTime()) ||
      dayStart.toISOString().slice(0, 10) !== date
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment date'
      });
    }

    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

    const appointments = await Appointment.find({
      doctorId,
      appointmentDate: {
        $gte: dayStart,
        $lt: dayEnd
      },
      status: {
        $in: ['scheduled', 'confirmed']
      }
    }).select('startTime endTime status');

    const slots = [];
    const availableSlots = [];
    const bookedSlots = [];

    const startHour = 9;
    const endHour = 17;
    const slotDuration = 30;

    const lunchStart = 13;
    const lunchEnd = 14;

    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += slotDuration) {
        if (hour >= lunchStart && hour < lunchEnd) {
          continue;
        }

        const startMinutes = hour * 60 + minute;
        const endMinutes = startMinutes + slotDuration;

        const startTime =
          `${String(Math.floor(startMinutes / 60)).padStart(2, '0')}:` +
          `${String(startMinutes % 60).padStart(2, '0')}`;

        const endTime =
          `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:` +
          `${String(endMinutes % 60).padStart(2, '0')}`;

        const matchingAppointment = appointments.find(appointment =>
          appointment.startTime < endTime &&
          appointment.endTime > startTime
        );

        const isBooked = Boolean(matchingAppointment);

        const slot = {
          startTime,
          endTime,
          status: isBooked ? 'booked' : 'available',
          isBooked
        };

        slots.push(slot);

        if (isBooked) {
          bookedSlots.push(slot);
        } else {
          availableSlots.push(slot);
        }
      }
    }

    return res.json({
      success: true,
      data: {
        date,
        slots,
        availableSlots,
        bookedSlots,
        count: availableSlots.length,
        bookedCount: bookedSlots.length,
        totalSlots: slots.length
      }
    });

  } catch (error) {
    console.error('Get availability error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to get availability',
      error: error.message
    });
  }
});

module.exports = router;
