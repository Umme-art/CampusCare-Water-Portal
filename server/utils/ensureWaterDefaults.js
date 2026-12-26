const WaterCategory = require('../models/WaterCategory');
const WaterStation = require('../models/WaterStation');
const { flushDB } = require('../config/db');

const DEFAULT_WATER_CATEGORIES = [
  {
    code: 'WATER_AVAIL',
    name: 'Water Availability',
    description: 'Issues related to drinking water shortage, empty dispensers, or supply interruption.',
    subcategories: [
      { name: 'No drinking water available' },
      { name: 'Water dispenser empty' },
      { name: 'Interrupted water supply' },
      { name: 'Insufficient water supply' },
    ],
  },
  {
    code: 'WATER_QUAL',
    name: 'Water Quality',
    description: 'Issues involving muddiness, odor, unusual taste, discoloration, or suspected contamination.',
    subcategories: [
      { name: 'Dirty or muddy water' },
      { name: 'Unpleasant smell' },
      { name: 'Unusual taste' },
      { name: 'Discolored water' },
      { name: 'Suspected contamination' },
    ],
  },
  {
    code: 'TAP_DISP',
    name: 'Tap and Dispenser Problems',
    description: 'Mechanical hardware issues with drinking taps, leaks, dispensers, flow rate, or coolers.',
    subcategories: [
      { name: 'Broken water tap' },
      { name: 'Water leakage' },
      { name: 'Dispenser not working' },
      { name: 'Low water flow' },
      { name: 'Damaged water cooler' },
    ],
  },
  {
    code: 'WATER_PURIF',
    name: 'Water Purification Issues',
    description: 'RO/UV purifier failures, overdue filter replacement, or purification malfunctions.',
    subcategories: [
      { name: 'Purifier not working' },
      { name: 'Filter replacement required' },
      { name: 'Purification system malfunction' },
      { name: 'Maintenance overdue' },
    ],
  },
  {
    code: 'CLEAN_HYG',
    name: 'Cleanliness and Hygiene',
    description: 'Sanitation issues around drinking stations, dirty water tanks, or nearby waste.',
    subcategories: [
      { name: 'Dirty water tank' },
      { name: 'Unclean drinking area' },
      { name: 'Dirty dispenser' },
      { name: 'Waste accumulation near water station' },
    ],
  },
];

const COLLEGE_BUILDINGS = [
  'Admin Block',
  'Silver Jubilee – 1',
  'Silver Jubilee – 2',
  'Millennium Block',
  'Mechanical Block',
  'Civil Block',
  'Electrical Block',
];

const BUILDING_FLOORS = [
  'Ground Floor',
  '1st Floor',
  '2nd Floor',
  '3rd Floor',
  '4th Floor',
];

function normalizeCollegeBuilding(raw = '') {
  const s = String(raw || '').trim().toLowerCase().replace(/[–—-]/g, '-').replace(/\s+/g, ' ');
  if (!s) return '';
  if (/\badmin(?:istrative)?(?:\s+block)?\b/.test(s)) return 'Admin Block';
  if (/\b(?:silver\s*jubilee\s*-?\s*1|sj\s*-?\s*1)\b/.test(s)) return 'Silver Jubilee – 1';
  if (/\b(?:silver\s*jubilee\s*-?\s*2|sj\s*-?\s*2)\b/.test(s)) return 'Silver Jubilee – 2';
  if (/\bmillen+ium(?:\s+block)?\b/.test(s)) return 'Millennium Block';
  if (/\bmech(?:anical)?(?:\s+block)?\b/.test(s)) return 'Mechanical Block';
  if (/\bcivil(?:\s+block)?\b/.test(s)) return 'Civil Block';
  if (/\b(?:electrical|eee)(?:\s+block)?\b/.test(s)) return 'Electrical Block';
  return '';
}

const DEFAULT_WATER_STATIONS = [
  {
    stationId: 'WS-ADM-GF',
    building: 'Admin Block',
    floor: 'Ground Floor',
    locationDescription: 'Near Main Reception & Entrance Lobby',
    stationType: 'Water Dispenser',
    maintenanceStatus: 'Operational',
  },
  {
    stationId: 'WS-SJ1-GF',
    building: 'Silver Jubilee – 1',
    floor: 'Ground Floor',
    locationDescription: 'Main Staircase & Lobby Corridor',
    stationType: 'Water Cooler',
    maintenanceStatus: 'Operational',
  },
  {
    stationId: 'WS-SJ2-1F',
    building: 'Silver Jubilee – 2',
    floor: '1st Floor',
    locationDescription: 'Outside Lecture Hall Corridor',
    stationType: 'RO Purifier',
    maintenanceStatus: 'Operational',
  },
  {
    stationId: 'WS-MIL-1F',
    building: 'Millennium Block',
    floor: '1st Floor',
    locationDescription: 'Central Wing Drinking Water Point',
    stationType: 'Drinking Water Tap',
    maintenanceStatus: 'Operational',
  },
  {
    stationId: 'WS-MEC-GF',
    building: 'Mechanical Block',
    floor: 'Ground Floor',
    locationDescription: 'Beside Machine Shop Entrance',
    stationType: 'Water Cooler',
    maintenanceStatus: 'Operational',
  },
  {
    stationId: 'WS-CIV-1F',
    building: 'Civil Block',
    floor: '1st Floor',
    locationDescription: 'East Wing Drawing Hall Corridor',
    stationType: 'RO Purifier',
    maintenanceStatus: 'Operational',
  },
  {
    stationId: 'WS-EEE-2F',
    building: 'Electrical Block',
    floor: '2nd Floor',
    locationDescription: 'Near Power Systems Lab',
    stationType: 'Purification Unit',
    maintenanceStatus: 'Operational',
  },
];

const OLD_PLACEHOLDER_STATION_IDS = [
  'WS-BLK-A-GF',
  'WS-BLK-B-1F',
  'WS-LIB-GF',
  'WS-HST-1F',
  'WS-CAN-GF',
];

async function ensureWaterDefaults() {
  let modified = false;

  const existingCats = await WaterCategory.countDocuments();
  if (existingCats === 0) {
    await WaterCategory.insertMany(DEFAULT_WATER_CATEGORIES);
    modified = true;
  }

  const existingStations = await WaterStation.find().select('stationId building').lean();
  if (existingStations.length === 0) {
    await WaterStation.insertMany(DEFAULT_WATER_STATIONS);
    modified = true;
  } else {
    const hasOnlyOldPlaceholders = existingStations.every((s) =>
      OLD_PLACEHOLDER_STATION_IDS.includes(s.stationId)
    );
    if (hasOnlyOldPlaceholders) {
      await WaterStation.deleteMany({ stationId: { $in: OLD_PLACEHOLDER_STATION_IDS } });
      await WaterStation.insertMany(DEFAULT_WATER_STATIONS);
      modified = true;
    }
  }

  if (modified) {
    await flushDB().catch(() => {});
  }
}

module.exports = {
  COLLEGE_BUILDINGS,
  BUILDING_FLOORS,
  normalizeCollegeBuilding,
  DEFAULT_WATER_CATEGORIES,
  DEFAULT_WATER_STATIONS,
  ensureWaterDefaults,
};
