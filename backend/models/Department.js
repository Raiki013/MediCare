const mongoose = require('mongoose');

// A specialization belongs to one department. Archiving hides it without deleting it.
const specializationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  status: { type: String, enum: ['active', 'archived'], default: 'active' }
});

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    head: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    description: { type: String, trim: true },
    // "inactive" comes from the Scheduling screen. "archived" comes from the Departments screen.
    status: { type: String, enum: ['active', 'inactive', 'archived'], default: 'active' },
    specializations: [specializationSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Department', departmentSchema);
