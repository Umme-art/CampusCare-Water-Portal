export const DEFAULT_WATER_CATEGORY_MAP = {
  'Water Availability': [
    'No drinking water available',
    'Water dispenser empty',
    'Interrupted water supply',
    'Insufficient water supply',
  ],
  'Water Quality': [
    'Dirty or muddy water',
    'Unpleasant smell',
    'Unusual taste',
    'Discolored water',
    'Suspected contamination',
  ],
  'Tap and Dispenser Problems': [
    'Broken water tap',
    'Water leakage',
    'Dispenser not working',
    'Low water flow',
    'Damaged water cooler',
  ],
  'Water Purification Issues': [
    'Purifier not working',
    'Filter replacement required',
    'Purification system malfunction',
    'Maintenance overdue',
  ],
  'Cleanliness and Hygiene': [
    'Dirty water tank',
    'Unclean drinking area',
    'Dirty dispenser',
    'Waste accumulation near water station',
  ],
};

export const COMPLAINT_CATEGORIES = Object.keys(DEFAULT_WATER_CATEGORY_MAP);

export const COLLEGE_BUILDINGS = [
  'Admin Block',
  'Silver Jubilee – 1',
  'Silver Jubilee – 2',
  'Millennium Block',
  'Mechanical Block',
  'Civil Block',
  'Electrical Block',
];

export const COLLEGE_FLOORS = [
  'Ground Floor',
  '1st Floor',
  '2nd Floor',
  '3rd Floor',
  '4th Floor',
];

export const WATER_STATION_TYPES = [
  'RO Purifier',
  'Water Cooler',
  'Drinking Water Tap',
  'Water Dispenser',
  'Purification Unit',
  'Storage Tank',
];

export const STATION_MAINTENANCE_STATUSES = [
  'Operational',
  'Needs Maintenance',
  'Under Repair',
  'Out of Service',
];

export const COMPLAINT_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const ACADEMIC_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Science & Engineering',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Civil Engineering',
  'Artificial Intelligence & ML',
  'Master of Business Administration',
  'Master of Computer Applications',
];

export const YEAR_SEMESTERS = [
  '1st Year / Sem 1',
  '1st Year / Sem 2',
  '2nd Year / Sem 3',
  '2nd Year / Sem 4',
  '3rd Year / Sem 5',
  '3rd Year / Sem 6',
  '4th Year / Sem 7',
  '4th Year / Sem 8',
];

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function timeAgo(dateInput) {
  if (!dateInput) return '';
  const seconds = Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(dateInput);
}
