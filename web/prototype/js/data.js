// ==========================================================================
// INNOVEXA GEO-LOCATION BASED WORKFORCE MANAGEMENT SYSTEM - DATA STORE
// Based on Innovexa Project Proposal (Shops, Shifts, GPS Geofence, Field Visits)
// ==========================================================================

const WORKFORCE_DATA = {
  project: {
    title: 'Geo-Location Based Workforce Management System',
    company: 'Innovexa',
    email: 'info@innovexa.in',
    phone: '+91 7396494242',
    date: '24 Nov 2026',
    kpis: {
      totalEmployees: 248,
      presentNow: 231,
      alerts: 9,
      onLeave: 14,
      totalShops: 3,
      shiftTypes: 3,
      businessRules: 15,
      adminModules: 23
    }
  },

  // 23 Modules Specified in Proposal Page 7
  modules: [
    { id: 'dashboard', name: 'Dashboard', icon: 'layout-dashboard', group: 'Core' },
    { id: 'super_admin', name: 'Super Admin', icon: 'shield', group: 'Management' },
    { id: 'hr', name: 'HR Management', icon: 'briefcase', group: 'Management' },
    { id: 'supervisors', name: 'Supervisors', icon: 'user-check', group: 'Management' },
    { id: 'employees', name: 'Employees', icon: 'users', group: 'Staff' },
    { id: 'perm_temp', name: 'Permanent / Temporary', icon: 'git-branch', group: 'Staff' },
    { id: 'vendors', name: 'Vendors', icon: 'truck', group: 'Logistics' },
    { id: 'shops', name: 'Shops & Locations', icon: 'store', group: 'Locations' },
    { id: 'gps_geofence', name: 'GPS & Geofence', icon: 'map-pin', group: 'Locations' },
    { id: 'shifts', name: 'Shifts Config', icon: 'clock', group: 'Schedules' },
    { id: 'positions', name: 'Positions & Sections', icon: 'tag', group: 'Schedules' },
    { id: 'weekly_sched', name: 'Weekly Scheduling', icon: 'calendar', group: 'Schedules' },
    { id: 'bulk_shifts', name: 'Bulk Shifts', icon: 'layers', group: 'Schedules' },
    { id: 'attendance', name: 'Attendance Records', icon: 'check-circle', group: 'Operations' },
    { id: 'leave', name: 'Leave Workflow', icon: 'palmtree', group: 'Operations' },
    { id: 'marketing_execs', name: 'Marketing Execs', icon: 'navigation', group: 'Field Visits' },
    { id: 'shop_visits', name: 'Shop Visits', icon: 'compass', group: 'Field Visits' },
    { id: 'travel_time', name: 'Travel Time & Buffer', icon: 'activity', group: 'Field Visits' },
    { id: 'notifications', name: 'Notifications', icon: 'bell', group: 'System' },
    { id: 'reports', name: 'Reports (5 Families)', icon: 'bar-chart', group: 'Analytics' },
    { id: 'roles_perms', name: 'Roles & Permissions', icon: 'lock', group: 'Security' },
    { id: 'audit_logs', name: 'Audit Logs', icon: 'file-text', group: 'Security' },
    { id: 'settings', name: 'Settings', icon: 'settings', group: 'System' }
  ],

  // Shops with digital geofences (Page 4, 7, 8)
  shops: [
    {
      id: 'SH-MDT-01',
      name: 'Madithope Shop',
      code: 'MDT-01',
      address: '14 Market Street, Madithope, Vellore, Tamil Nadu',
      coordinates: { lat: 12.9248, lng: 79.1352 },
      geofenceRadius: 20, // 20m digital boundary
      sections: ['Grocery Section', 'Electronics Section', 'Housekeeping'],
      assignedEmployees: 112,
      activeShift: 'Morning (6:00 AM – 2:00 PM)',
      vendor: 'Annapoorna Retail Ltd.',
      contact: '+91 94432 18801',
      status: 'Active'
    },
    {
      id: 'SH-PDP-02',
      name: 'Puduppettai Shop',
      code: 'PDP-02',
      address: '88 Bazaar Road, Puduppettai, Vellore, Tamil Nadu',
      coordinates: { lat: 12.9180, lng: 79.1410 },
      geofenceRadius: 25, // 25m boundary
      sections: ['Rice Section', 'Provisions', 'Housekeeping'],
      assignedEmployees: 74,
      activeShift: 'Morning (6:00 AM – 2:00 PM)',
      vendor: 'Vellore Agro Supplies',
      contact: '+91 94432 18802',
      status: 'Active'
    },
    {
      id: 'SH-NBS-03',
      name: 'New Bus Stand Shop',
      code: 'NBS-03',
      address: 'Shop 4-B, Central Concourse, New Bus Stand Terminal, Vellore',
      coordinates: { lat: 12.9320, lng: 79.1380 },
      geofenceRadius: 20,
      sections: ['Retail Snacks', 'Beverages', 'Housekeeping'],
      assignedEmployees: 62,
      activeShift: 'Morning (6:00 AM – 2:00 PM)',
      vendor: 'Transit Express Co.',
      contact: '+91 94432 18803',
      status: 'Active'
    }
  ],

  // 3 Configurable Shift Types (Page 2 & 5)
  shifts: [
    {
      id: 'SHIFT-M',
      name: 'Morning Shift',
      timing: '6:00 AM – 2:00 PM',
      code: 'Morning 6–2',
      color: '#10B981',
      activeCount: 165
    },
    {
      id: 'SHIFT-S',
      name: 'Second Shift',
      timing: '2:00 PM – 10:00 PM',
      code: 'Second 2–10',
      color: '#5146E5',
      activeCount: 68
    },
    {
      id: 'SHIFT-N',
      name: 'Night Shift',
      timing: '10:00 PM – 6:00 AM',
      code: 'Night 10–6',
      color: '#6B179E',
      activeCount: 15
    }
  ],

  // Representative Key Employees from Proposal (Sudha, Radha, Guna, Ramesh, etc.)
  employees: [
    {
      id: 'EMP-101',
      name: 'Sudha',
      type: 'Permanent',
      shop: 'Madithope Shop',
      section: 'Grocery Section',
      shift: 'Morning 6–2',
      shiftTiming: '6:00 AM – 2:00 PM',
      todayStatus: 'Present',
      checkInTime: '6:02 AM',
      checkInDistance: '18 m of Madithope Shop',
      gpsAccuracy: '7 m',
      daysPresent: 26,
      leaveBalance: 12,
      alertsCount: 0,
      role: 'Shop Associate',
      phone: '+91 98401 11221',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
      shiftHistory: [
        { day: 'Mon', in: '6:02 AM', out: '2:05 PM', hours: '8h 3m', status: 'Valid' },
        { day: 'Sun', in: '6:00 AM', out: '2:01 PM', hours: '8h 1m', status: 'Valid' },
        { day: 'Sat', in: '6:05 AM', out: '2:10 PM', hours: '8h 5m', status: 'Valid' }
      ]
    },
    {
      id: 'EMP-102',
      name: 'Radha',
      type: 'Permanent',
      shop: 'Madithope Shop',
      section: 'Electronics',
      shift: 'Second 2–10',
      shiftTiming: '2:00 PM – 10:00 PM',
      todayStatus: 'Scheduled',
      checkInTime: '--:--',
      checkInDistance: null,
      gpsAccuracy: 'N/A',
      daysPresent: 24,
      leaveBalance: 8,
      alertsCount: 0,
      role: 'Electronics Specialist',
      phone: '+91 98401 11222',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
      needsReplacement: true,
      replacementNote: 'Radha · 28 Nov: Assign temporary employee'
    },
    {
      id: 'EMP-103',
      name: 'Guna',
      type: 'Permanent',
      shop: 'Puduppettai Shop',
      section: 'Rice Section',
      shift: 'Morning 6–2',
      shiftTiming: '6:00 AM – 2:00 PM',
      todayStatus: 'Invalid Location',
      checkInTime: '6:15 AM (Rejected)',
      checkInDistance: 'Attempted at Puduppettai (Assigned: Madithope)',
      gpsAccuracy: '9 m',
      daysPresent: 22,
      leaveBalance: 9,
      alertsCount: 1,
      role: 'Section Lead',
      phone: '+91 98401 11223',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150'
    },
    {
      id: 'EMP-104',
      name: 'Ramesh',
      type: 'Marketing Executive',
      shop: 'Multiple Shops (Field Visits)',
      section: 'Field Operations',
      shift: 'Field Route',
      shiftTiming: '10:00 AM – 6:00 PM',
      todayStatus: 'In Transit',
      checkInTime: '10:05 AM (Madithope)',
      checkInDistance: '12 m of Madithope Shop',
      gpsAccuracy: '6 m',
      daysPresent: 25,
      leaveBalance: 14,
      alertsCount: 0,
      role: 'Marketing Executive',
      phone: '+91 98401 11224',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150'
    },
    {
      id: 'EMP-105',
      name: 'Employee X',
      type: 'Permanent',
      shop: 'Madithope Shop',
      section: 'Housekeeping',
      shift: 'Second 2–10',
      shiftTiming: '2:00 PM – 10:00 PM',
      todayStatus: 'Scheduled',
      checkInTime: '--:--',
      checkInDistance: null,
      gpsAccuracy: 'N/A',
      daysPresent: 27,
      leaveBalance: 11,
      alertsCount: 0,
      role: 'Housekeeping Staff',
      phone: '+91 98401 11225',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
    },
    {
      id: 'EMP-106',
      name: 'Employee Y',
      type: 'Permanent',
      shop: 'Madithope Shop',
      section: 'Housekeeping',
      shift: 'Second 2–10',
      shiftTiming: '2:00 PM – 10:00 PM',
      todayStatus: 'Scheduled',
      checkInTime: '--:--',
      checkInDistance: null,
      gpsAccuracy: 'N/A',
      daysPresent: 26,
      leaveBalance: 13,
      alertsCount: 0,
      role: 'Housekeeping Staff',
      phone: '+91 98401 11226',
      avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=150'
    },
    {
      id: 'EMP-107',
      name: 'Karthik M',
      type: 'Temporary',
      shop: 'Available Pool',
      section: 'General Retail',
      shift: 'On-Call',
      shiftTiming: 'Flexible',
      todayStatus: 'Ready for Assignment',
      checkInTime: '--:--',
      checkInDistance: null,
      gpsAccuracy: 'N/A',
      daysPresent: 18,
      leaveBalance: 0,
      alertsCount: 0,
      role: 'Relief Staff (Temporary)',
      phone: '+91 98401 11227',
      avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150'
    },
    {
      id: 'EMP-108',
      name: 'Priya T',
      type: 'Temporary',
      shop: 'Madithope Shop (Assigned for 28 Nov)',
      section: 'Electronics Section',
      shift: 'Second 2–10',
      shiftTiming: '2:00 PM – 10:00 PM',
      todayStatus: 'Scheduled Cover',
      checkInTime: '--:--',
      checkInDistance: null,
      gpsAccuracy: 'N/A',
      daysPresent: 12,
      leaveBalance: 0,
      alertsCount: 0,
      role: 'Relief Staff (Temporary)',
      phone: '+91 98401 11228',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150'
    }
  ],

  // Marketing Executive Field Visits Workflow (Proposal Page 6)
  marketingSchedule: {
    executiveName: 'Ramesh',
    executiveId: 'EMP-104',
    date: 'Today · 24 Nov 2026',
    travelBufferMinutes: 20,
    currentStatus: 'En Route to New Bus Stand Shop',
    visits: [
      {
        id: 'VISIT-01',
        shopName: 'Madithope Shop',
        timing: '10:00 AM – 11:00 AM',
        status: 'Done',
        checkIn: '10:02 AM',
        checkOut: '11:05 AM',
        remarks: 'Store inventory verified. Promotion banners for grocery section installed.',
        gpsVerified: true,
        accuracy: '6 m'
      },
      {
        id: 'VISIT-02',
        shopName: 'New Bus Stand Shop',
        timing: '11:30 AM – 12:30 PM',
        status: 'Next',
        checkIn: null,
        checkOut: null,
        remarks: '',
        travelBuffer: '20 min',
        estTravelTime: '10 min',
        dueBy: '11:30 AM',
        alertSent: false
      },
      {
        id: 'VISIT-03',
        shopName: 'Pudupettai Shop',
        timing: '1:00 PM – 2:00 PM',
        status: 'Planned',
        checkIn: null,
        checkOut: null,
        remarks: '',
        travelBuffer: '20 min',
        estTravelTime: '15 min',
        dueBy: '1:00 PM',
        alertSent: false
      }
    ]
  },

  // Supervisor Weekly Shift Roster - Week 48 (Proposal Page 5)
  weeklySchedule: {
    week: 'Week 48',
    totalStaff: 20,
    selectedForBulk: 18,
    excludedFromBulk: 2,
    targetShift: 'Second 2–10',
    roster: [
      { id: 'EMP-101', name: 'Sudha', section: 'Grocery', currentShift: 'Second 2–10', selected: true },
      { id: 'EMP-102', name: 'Radha', section: 'Electronics', currentShift: 'Second 2–10', selected: true },
      { id: 'EMP-103', name: 'Guna', section: 'Rice Section', currentShift: 'Morning 6–2', selected: false }, // Excluded
      { id: 'EMP-105', name: 'Employee X', section: 'Housekeeping', currentShift: 'Second 2–10', selected: true },
      { id: 'EMP-106', name: 'Employee Y', section: 'Housekeeping', currentShift: 'Second 2–10', selected: true },
      { id: 'EMP-109', name: 'Anbarasu M', section: 'Billing', currentShift: 'Second 2–10', selected: true },
      { id: 'EMP-110', name: 'Kavitha S', section: 'Grocery', currentShift: 'Second 2–10', selected: true },
      { id: 'EMP-111', name: 'Dinesh K', section: 'Warehouse', currentShift: 'Second 2–10', selected: true },
      { id: 'EMP-112', name: 'Saravanan R', section: 'Produce', currentShift: 'Morning 6–2', selected: false } // Excluded
    ]
  },

  // Supervisor Leave Requests Queue & Gap Replacements (Proposal Page 5)
  leaveRequests: [
    {
      id: 'LR-088',
      employeeName: 'Radha',
      employeeId: 'EMP-102',
      shop: 'Madithope Shop',
      section: 'Electronics',
      dates: '28–29 Nov',
      reason: 'Family function in Trichy',
      status: 'Pending',
      requiresReplacement: true,
      suggestedTempStaff: 'Priya T (Relief Staff)'
    },
    {
      id: 'LR-089',
      employeeName: 'Guna',
      employeeId: 'EMP-103',
      shop: 'Puduppettai Shop',
      section: 'Rice Section',
      dates: '3 Dec',
      reason: 'Medical checkup and dental consultation',
      status: 'Pending',
      requiresReplacement: false,
      suggestedTempStaff: null
    },
    {
      id: 'LR-090',
      employeeName: 'Sudha',
      employeeId: 'EMP-101',
      shop: 'Madithope Shop',
      section: 'Grocery Section',
      dates: '10–11 Dec',
      reason: 'Personal affairs',
      status: 'Pending',
      requiresReplacement: true,
      suggestedTempStaff: 'Karthik M (Relief Staff)'
    }
  ],

  // Live Alerts & GPS Exception Monitoring (Proposal Page 4, 7, 8)
  liveAlerts: [
    {
      id: 'ALT-401',
      type: 'Invalid Location Attempt',
      employeeName: 'Guna',
      shopAssigned: 'Madithope Shop',
      shopAttempted: 'Puduppettai Shop',
      time: '6:15 AM',
      severity: 'High',
      description: 'Employee attempted check-in at Puduppettai Shop while registered workplace is Madithope Shop. Punch blocked.',
      status: 'Supervisor Notified'
    },
    {
      id: 'ALT-402',
      type: 'Travel Buffer Active',
      employeeName: 'Ramesh (Marketing Exec)',
      shopAssigned: 'New Bus Stand Shop',
      time: '11:15 AM',
      severity: 'Info',
      description: '20-min travel buffer active. Estimated travel time 10 min. Due by 11:30 AM.',
      status: 'In Transit'
    },
    {
      id: 'ALT-403',
      type: 'Leave Gap Detected',
      employeeName: 'Radha',
      shopAssigned: 'Madithope Shop',
      time: 'Today',
      severity: 'Medium',
      description: 'Leave approved for 28 Nov. Temporary employee replacement needed for Electronics Section.',
      status: 'Action Required'
    }
  ],

  // Audit Logs (Proposal Page 7, 9)
  auditLogs: [
    {
      id: 'AUD-3001',
      time: '24 Nov 2026, 06:02:14',
      user: 'Sudha (EMP-101)',
      role: 'Employee',
      action: 'CHECK_IN_ACCEPTED',
      details: 'Check-in accepted: within 18 m of Madithope Shop geofence (Accuracy 7m).'
    },
    {
      id: 'AUD-3002',
      time: '24 Nov 2026, 06:15:30',
      user: 'Guna (EMP-103)',
      role: 'Employee',
      action: 'CHECK_IN_REJECTED',
      details: 'Check-in blocked: Invalid location. Attempted at Puduppettai Shop, assigned to Madithope.'
    },
    {
      id: 'AUD-3003',
      time: '24 Nov 2026, 10:02:00',
      user: 'Ramesh (EMP-104)',
      role: 'Marketing Executive',
      action: 'VISIT_CHECKIN_ACCEPTED',
      details: 'Shop visit check-in validated at Madithope Shop (12 m from geofence center).'
    },
    {
      id: 'AUD-3004',
      time: '24 Nov 2026, 11:05:22',
      user: 'Ramesh (EMP-104)',
      role: 'Marketing Executive',
      action: 'VISIT_CHECKOUT_RECORDED',
      details: 'Visit check-out completed with mandatory remarks. Travel buffer of 20 min started.'
    },
    {
      id: 'AUD-3005',
      time: '23 Nov 2026, 17:30:00',
      user: 'Murugan S (Supervisor)',
      role: 'Supervisor',
      action: 'BULK_SHIFT_MODIFIED',
      details: 'Bulk shifted 18 employees to Second Shift (2:00 PM – 10:00 PM) for Week 48.'
    }
  ]
};

// Global Exposure
window.WORKFORCE_DATA = WORKFORCE_DATA;
