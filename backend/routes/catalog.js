const express = require('express');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Department = require('../models/Department');
const { authenticateToken, authorize } = require('../middleware/auth');

const router = express.Router();
const adminOnly = [authenticateToken, authorize('admin')];

// ---------- helpers ----------
const fail = (res, code, message) => res.status(code).json({ success: false, message });
const serverError = (res, label, error) => {
  console.error(label, error);
  res.status(500).json({ success: false, message: label, error: error.message });
};
const norm = (s) => String(s || '').trim().toLowerCase();
const cleanName = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 80);
const isArchived = (item) => item.status === 'archived';
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Doctors saved before the lists existed only have a single department and specialization.
const doctorDepartments = (d) =>
  (d.departments && d.departments.length ? d.departments : d.department ? [d.department] : []).map(norm).filter(Boolean);
const doctorSpecializations = (d) =>
  (d.specializations && d.specializations.length ? d.specializations : d.specialization ? [d.specialization] : []).map(norm).filter(Boolean);

const findDepartmentByName = (name) => Department.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });

/* ================================== LIST ================================== */

// GET /api/catalog - every department with its specializations and the counts for each.
// Appointments are counted for each department and specialization the doctor has,
// and cancelled appointments are left out. Counts only, never names or medical details.
router.get('/', ...adminOnly, async (req, res) => {
  try {
    const [rows, doctors, apptCounts] = await Promise.all([
      Department.find().sort({ name: 1 }).lean(),
      User.find({ role: 'doctor' }).select('departments department specializations specialization isActive').lean(),
      Appointment.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $group: { _id: '$doctorId', count: { $sum: 1 } } }
      ])
    ]);

    const apptByDoctor = {};
    apptCounts.forEach((a) => { apptByDoctor[String(a._id)] = a.count; });

    const people = doctors.map((d) => ({
      active: d.isActive !== false,
      departments: new Set(doctorDepartments(d)),
      specializations: new Set(doctorSpecializations(d)),
      appointments: apptByDoctor[String(d._id)] || 0
    }));

    // Active doctors are counted. Appointments from every doctor ever assigned count too.
    const tally = (departmentName, specializationName) => {
      let doctorCount = 0;
      let appointmentCount = 0;
      people.forEach((p) => {
        if (!p.departments.has(norm(departmentName))) return;
        if (specializationName && !p.specializations.has(norm(specializationName))) return;
        if (p.active) doctorCount += 1;
        appointmentCount += p.appointments;
      });
      return { doctors: doctorCount, appointments: appointmentCount };
    };

    const departments = rows.map((d) => ({
      _id: d._id,
      name: d.name,
      description: d.description,
      archived: isArchived(d),
      ...tally(d.name),
      specializations: (d.specializations || [])
        .map((s) => ({ _id: s._id, name: s.name, archived: isArchived(s), ...tally(d.name, s.name) }))
        .sort((a, b) => a.name.localeCompare(b.name))
    }));

    const live = departments.filter((d) => !d.archived);
    const totals = {
      departments: live.length,
      specializations: live.reduce((sum, d) => sum + d.specializations.filter((s) => !s.archived).length, 0),
      archivedDepartments: departments.length - live.length,
      archivedSpecializations: departments.reduce((sum, d) => sum + d.specializations.filter((s) => s.archived).length, 0)
    };

    res.json({ success: true, data: { departments, totals } });
  } catch (error) {
    serverError(res, 'Failed to load departments', error);
  }
});

/* ============================= DEPARTMENTS =============================== */

router.post('/departments', ...adminOnly, async (req, res) => {
  try {
    const name = cleanName(req.body.name);
    if (!name) return fail(res, 400, 'Enter the department name');
    if (await findDepartmentByName(name)) return fail(res, 409, 'A department with that name already exists');

    const names = [...new Map(
      (Array.isArray(req.body.specializations) ? req.body.specializations : [])
        .map(cleanName).filter(Boolean).map((n) => [norm(n), n])
    ).values()];

    const department = await Department.create({
      name,
      description: String(req.body.description || '').trim().slice(0, 300) || undefined,
      specializations: names.map((n) => ({ name: n }))
    });
    res.status(201).json({ success: true, data: { department } });
  } catch (error) {
    serverError(res, 'Failed to add the department', error);
  }
});

router.put('/departments/:id/status', ...adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'archived'].includes(status)) return fail(res, 400, 'Status must be active or archived');

    const department = await Department.findById(req.params.id);
    if (!department) return fail(res, 404, 'Department not found');

    department.status = status;
    await department.save();
    res.json({ success: true, message: status === 'archived' ? 'Department archived' : 'Department restored' });
  } catch (error) {
    serverError(res, 'Failed to update the department', error);
  }
});

/* ============================ SPECIALIZATIONS ============================ */

router.post('/departments/:id/specializations', ...adminOnly, async (req, res) => {
  try {
    const name = cleanName(req.body.name);
    if (!name) return fail(res, 400, 'Enter the specialization name');

    const department = await Department.findById(req.params.id);
    if (!department) return fail(res, 404, 'Department not found');
    if (isArchived(department)) return fail(res, 400, 'Restore this department before adding to it');

    const existing = department.specializations.find((s) => norm(s.name) === norm(name));
    if (existing) {
      return fail(res, 409, isArchived(existing)
        ? `${existing.name} already exists in this department and is archived. Restore it instead.`
        : `${existing.name} already exists in this department`);
    }

    department.specializations.push({ name });
    await department.save();
    res.status(201).json({ success: true, message: 'Specialization added' });
  } catch (error) {
    serverError(res, 'Failed to add the specialization', error);
  }
});

router.put('/departments/:id/specializations/:specId/status', ...adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'archived'].includes(status)) return fail(res, 400, 'Status must be active or archived');

    const department = await Department.findById(req.params.id);
    if (!department) return fail(res, 404, 'Department not found');
    const spec = department.specializations.id(req.params.specId);
    if (!spec) return fail(res, 404, 'Specialization not found');

    spec.status = status;
    await department.save();
    res.json({ success: true, message: status === 'archived' ? 'Specialization archived' : 'Specialization restored' });
  } catch (error) {
    serverError(res, 'Failed to update the specialization', error);
  }
});

/* ================================= IMPORT ================================= */

// Adds any departments and specializations that are not there yet. Nothing is changed or removed.
router.post('/import', ...adminOnly, async (req, res) => {
  try {
    const incoming = Array.isArray(req.body.departments) ? req.body.departments.slice(0, 100) : [];
    if (incoming.length === 0) return fail(res, 400, 'Nothing to import');

    let createdDepartments = 0;
    let addedSpecializations = 0;

    for (const item of incoming) {
      const name = cleanName(item.name);
      if (!name) continue;

      let department = await findDepartmentByName(name);
      if (!department) {
        department = new Department({ name });
        createdDepartments += 1;
      }
      for (const raw of Array.isArray(item.specializations) ? item.specializations : []) {
        const specName = cleanName(raw);
        if (specName && !department.specializations.some((s) => norm(s.name) === norm(specName))) {
          department.specializations.push({ name: specName });
          addedSpecializations += 1;
        }
      }
      await department.save();
    }

    res.json({ success: true, data: { createdDepartments, addedSpecializations } });
  } catch (error) {
    serverError(res, 'Failed to import departments', error);
  }
});

module.exports = router;
