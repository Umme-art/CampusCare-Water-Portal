const mongoose = require('mongoose');

const waterStationSchema = new mongoose.Schema(
  {
    stationId: {
      type: String,
      required: [true, 'Water station ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    building: {
      type: String,
      required: [true, 'Building name is required'],
      trim: true,
    },
    floor: {
      type: String,
      required: [true, 'Floor is required'],
      trim: true,
    },
    locationDescription: {
      type: String,
      required: [true, 'Location description is required'],
      trim: true,
    },
    stationType: {
      type: String,
      enum: [
        'RO Purifier',
        'Water Cooler',
        'Drinking Water Tap',
        'Water Dispenser',
        'Purification Unit',
        'Storage Tank',
      ],
      default: 'Drinking Water Tap',
    },
    maintenanceStatus: {
      type: String,
      enum: ['Operational', 'Needs Maintenance', 'Under Repair', 'Out of Service'],
      default: 'Operational',
    },
    lastServicedAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

waterStationSchema.index({ building: 1, floor: 1 });

module.exports = mongoose.model('WaterStation', waterStationSchema);
