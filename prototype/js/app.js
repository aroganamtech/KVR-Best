// ==========================================================================
// GEO ATTENDANCE - WORKFORCE MANAGEMENT SYSTEM - CONTROLLER (app.js)
// 4 User Roles, 23 Admin Modules, Supervisor Roster, Marketing Field Visits
// Brand Theme: Electric Cyan (#00A3E0), Royal Navy (#0A2540), Teal (#007A87), Checkmark Emerald (#00C49F)
// 5 Bottom Navigation Tabs: Home | Attendance (with Shift) | Leaves | Report | Profile
// ==========================================================================

class WorkforceApp {
  constructor() {
    this.data = window.WORKFORCE_DATA;
        this.currentPage = 'gateway'; // 'gateway' = Page 1, 'app' = Page 2
    this.selectedGatewayRole = 'super_admin';
    this.currentHRTab = 'home'; // 'home', 'staff', 'approvals', 'radar', 'profile'
    // Interactive HR Personal Attendance & Punch State (Priya S)
    this.hrGpsState = {
      location: 'Regional Corporate HQ',
      isInsideGeofence: true,
      distanceMeters: 12,
      accuracyMeters: 5,
      isCheckedIn: true,
      checkInTime: '8:45 AM',
      checkOutTime: null,
      workingHours: '02h 15m'
    };

    // Interactive Supervisor Personal Attendance & Punch State (Radha S)
    this.supervisorGpsState = {
      location: 'Madithope Supermarket',
      isInsideGeofence: true,
      distanceMeters: 10,
      accuracyMeters: 6,
      isCheckedIn: true,
      checkInTime: '5:55 AM',
      checkOutTime: null,
      workingHours: '05h 05m'
    };

    this.hrApprovals = [
      { id: 'appr-1', name: 'Sudha R', empId: 'EMP-0412', dept: 'Grocery Billing', type: 'Casual Leave', dates: '27 Nov 2026 (1 Day)', reason: 'Family function in hometown', status: 'Pending' },
      { id: 'appr-2', name: 'Anand M', empId: 'EMP-0210', dept: 'Cash Counter', type: 'Sick Leave', dates: '25–26 Nov (2 Days)', reason: 'Viral fever & medical rest', status: 'Pending' },
      { id: 'appr-3', name: 'Ramesh K', empId: 'EMP-0198', dept: 'Marketing', type: 'Location Exception', dates: 'Today (Punch In)', reason: 'Direct client site visit at New Bus Stand (2.4km)', status: 'Pending' }
    ];
    this.currentRole = 'super_admin'; // Default to employee mobile view for immediate review
    this.currentViewport = 'mobile'; // 'desktop', 'mobile'
    
    // Active Navigation states
    this.currentAdminModule = 'dashboard';
    this.currentSupervisorTab = 'shifts'; // 'home', 'shifts', 'leave', 'team'
    this.currentEmployeeTab = 'home';     // 'home', 'attendance', 'leaves', 'reports', 'profile'
    this.currentMarketingTab = 'visit';   // 'plan', 'visit', 'history', 'me'

    // Interactive Employee GPS State (Sudha)
    this.employeeGpsState = {
      currentShop: 'Madithope Shop',
      isInsideAssignedShop: true, // true = at Madithope, false = at Puduppettai
      distanceMeters: 18,
      accuracyMeters: 7,
      isCheckedIn: true,
      checkInTime: '6:02 AM',
      checkOutTime: null
    };

    // Marketing Executive Field Visit State (Ramesh)
    this.marketingState = {
      activeVisitIndex: 1, // New Bus Stand Shop
      travelBufferMinutes: 20,
      isAtVisitShop: true,
      currentDistanceMeters: 14
    };

    // Supervisor Bulk Shift State
    this.bulkShiftApplied = false;

    // Theme State ('dark' or 'light')
    this.theme = 'dark';

    this.init();
  }

  init() {
    this.applyTheme();
    this.setupEventListeners();
    this.updateRolePills();
    this.render();
  }

  setupEventListeners() {
    // Role switcher in presentation toolbar
    document.querySelectorAll('[data-switch-role]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const role = e.currentTarget.getAttribute('data-switch-role');
        this.switchRole(role);
      });
    });

    // Viewport switcher
    document.querySelectorAll('[data-switch-viewport]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const vp = e.currentTarget.getAttribute('data-switch-viewport');
        this.switchViewport(vp);
      });
    });

    // Delegated click handler
    document.addEventListener('click', (e) => {
      const target = e.target;

      // Admin Nav Item
      const adminNav = target.closest('[data-admin-module]');
      if (adminNav) {
        e.preventDefault();
        this.currentAdminModule = adminNav.getAttribute('data-admin-module');
        this.render();
        return;
      }

            // HR Mobile Bottom Nav Tabs
      const hrNav = target.closest('[data-hr-tab]');
      if (hrNav) {
        e.preventDefault();
        this.currentHRTab = hrNav.getAttribute('data-hr-tab');
        this.render();
        return;
      }

      // HR Approvals
      const hrApprove = target.closest('[data-hr-approve]');
      if (hrApprove) {
        e.preventDefault();
        const id = hrApprove.getAttribute('data-hr-approve');
        this.handleHRDecision(id, 'Approved');
        return;
      }

      const hrReject = target.closest('[data-hr-reject]');
      if (hrReject) {
        e.preventDefault();
        const id = hrReject.getAttribute('data-hr-reject');
        this.handleHRDecision(id, 'Rejected');
        return;
      }

      // Mobile Bottom Nav Tabs
      const mobileNav = target.closest('[data-mobile-tab]');
      if (mobileNav) {
        e.preventDefault();
        const tab = mobileNav.getAttribute('data-mobile-tab');
        if (this.currentRole === 'supervisor') this.currentSupervisorTab = tab;
        else if (this.currentRole === 'marketing') this.currentMarketingTab = tab;
        else this.currentEmployeeTab = tab;
        this.render();
        return;
      }

      // In-page employee tab switcher button (e.g. "View Attendance & Shifts")
      const jumpTabBtn = target.closest('[data-jump-tab]');
      if (jumpTabBtn) {
        e.preventDefault();
        this.currentEmployeeTab = jumpTabBtn.getAttribute('data-jump-tab');
        this.render();
        return;
      }

      // Mobile Scenario Quick Toggles (Inside phone screen)
      const quickScenario = target.closest('[data-mobile-scenario]');
      if (quickScenario) {
        const sc = quickScenario.getAttribute('data-mobile-scenario');
        this.setScenario(sc);
        return;
      }

      // HR Punch Action (Priya)
      const hrPunchBtn = target.closest('#btn-hr-punch-toggle');
      if (hrPunchBtn) {
        this.toggleHRPunch();
        return;
      }

      // Supervisor Punch Action (Radha)
      const supPunchBtn = target.closest('#btn-supervisor-punch-toggle');
      if (supPunchBtn) {
        this.toggleSupervisorPunch();
        return;
      }

      // Employee Punch Action (Sudha)
      const punchBtn = target.closest('#btn-employee-punch-toggle');
      if (punchBtn) {
        this.toggleEmployeePunch();
        return;
      }

      // Supervisor Bulk Shift Move
      const bulkBtn = target.closest('#btn-apply-bulk-shift');
      if (bulkBtn) {
        this.applyBulkShift();
        return;
      }

      // Supervisor Leave Decision
      const approveLeave = target.closest('[data-approve-leave]');
      if (approveLeave) {
        const id = approveLeave.getAttribute('data-approve-leave');
        this.handleLeaveDecision(id, 'Approved');
        return;
      }

      const rejectLeave = target.closest('[data-reject-leave]');
      if (rejectLeave) {
        const id = rejectLeave.getAttribute('data-reject-leave');
        this.handleLeaveDecision(id, 'Rejected');
        return;
      }

      // Assign Temporary Staff Modal
      const openTempAssign = target.closest('[data-open-temp-modal]');
      if (openTempAssign) {
        this.openModal('modal-temp-replacement');
        return;
      }

      // Marketing Check-in At Shop
      const mktgCheckIn = target.closest('#btn-marketing-checkin');
      if (mktgCheckIn) {
        this.handleMarketingCheckIn();
        return;
      }

      // Marketing Check-out (opens remarks modal)
      const mktgCheckOut = target.closest('#btn-marketing-checkout');
      if (mktgCheckOut) {
        this.openModal('modal-marketing-remarks');
        return;
      }

      // Modal Closers
      if (target.matches('.modal-overlay') || target.closest('[data-close-modal]')) {
        this.closeAllModals();
      }
    });

    // Form Submissions
    document.addEventListener('submit', (e) => {
      if (e.target.id === 'form-temp-replacement') {
        e.preventDefault();
        this.handleTempReplacementSubmit(e.target);
      } else if (e.target.id === 'form-marketing-remarks') {
        e.preventDefault();
        this.handleMarketingRemarksSubmit(e.target);
      } else if (e.target.id === 'form-apply-leave') {
        e.preventDefault();
        this.handleApplyLeaveSubmit(e.target);
      }
    });
  }

  // ========================================================================
  // SWITCHERS & CONTROLS
  // ========================================================================
  switchRole(role) {
    this.currentRole = role;

    // Per user requirement: ONLY Super Admin is on Web (Desktop).
    // All others (HR, Supervisor, Employee, Marketing) are on Mobile Phone App!
    if (role === 'super_admin') {
      this.switchViewport('desktop', false);
    } else {
      this.switchViewport('mobile', false);
    }

    this.updateRolePills();
    this.render();
    this.showToast(`Switched view to ${this.getRoleName(role)}`, 'info');
  }

  getRoleName(role) {
    if (role === 'super_admin') return 'Super Admin (Web Dashboard)';
    if (role === 'hr') return 'HR Manager (Mobile App)';
    if (role === 'supervisor') return 'Supervisor (Mobile App)';
    if (role === 'marketing') return 'Marketing Exec (Mobile App)';
    return 'Employee - Sudha (Mobile App)';
  }

  // Gateway (Page 1) Controls
  selectGatewayRole(role) {
    this.selectedGatewayRole = role;
    document.querySelectorAll('[data-gateway-role]').forEach(card => {
      if (card.getAttribute('data-gateway-role') === role) {
        card.classList.add('selected');
      } else {
        card.classList.remove('selected');
      }
    });
  }

  launchFromGateway(role) {
    this.selectGatewayRole(role);
    this.launchSelectedRole();
  }

  launchSelectedRole() {
    const role = this.selectedGatewayRole || 'super_admin';
    this.currentPage = 'app';

    const pGateway = document.getElementById('page-gateway');
    const pApp = document.getElementById('page-app');
    if (pGateway) pGateway.style.display = 'none';
    if (pApp) pApp.style.display = 'block';

    this.switchRole(role);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  returnToGateway() {
    this.currentPage = 'gateway';
    const pGateway = document.getElementById('page-gateway');
    const pApp = document.getElementById('page-app');
    if (pGateway) pGateway.style.display = 'flex';
    if (pApp) pApp.style.display = 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setGatewayScenario(scenario) {
    this.setScenario(scenario);
    const validBtn = document.getElementById('gateway-gps-valid');
    const wrongBtn = document.getElementById('gateway-gps-wrong');
    if (validBtn && wrongBtn) {
      if (scenario === 'valid_shop') {
        validBtn.className = 'portal-env-btn active-valid';
        wrongBtn.className = 'portal-env-btn';
      } else {
        validBtn.className = 'portal-env-btn';
        wrongBtn.className = 'portal-env-btn active-wrong';
      }
    }
  }

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    this.applyTheme();
    this.showToast(`Switched to ${this.theme === 'dark' ? '🌙 Dark Mode' : '☀️ Light Mode'}`, 'info');
  }

  applyTheme() {
    document.documentElement.setAttribute('data-theme', this.theme);

    // Update all theme toggle buttons
    document.querySelectorAll('.js-theme-toggle').forEach(btn => {
      const icon = btn.querySelector('.theme-icon');
      const text = btn.querySelector('.theme-text');
      if (this.theme === 'dark') {
        if (icon) icon.textContent = '☀️';
        if (text) text.textContent = 'Light';
        btn.title = 'Switch to Light Mode';
      } else {
        if (icon) icon.textContent = '🌙';
        if (text) text.textContent = 'Dark';
        btn.title = 'Switch to Dark Mode';
      }
    });

    // Update horizontal logos for contrast
    document.querySelectorAll('.js-brand-logo-horiz').forEach(img => {
      img.src = this.theme === 'dark' ? 'assets/kvr-horizontal-white.png' : 'assets/kvr-horizontal.png';
    });
  }

  updateRolePills() {
    document.querySelectorAll('[data-switch-role]').forEach(btn => {
      const r = btn.getAttribute('data-switch-role');
      if (r === this.currentRole) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    const roleBadge = document.getElementById('active-role-indicator');
    if (roleBadge) {
      const labels = {
        super_admin: '👑 Super Admin (Web)',
        hr: '💼 HR Manager (Mobile)',
        supervisor: '📱 Supervisor (Mobile)',
        employee: '👤 Sudha R (Mobile)',
        marketing: '🛵 Ramesh K (Mobile)'
      };
      roleBadge.textContent = labels[this.currentRole] || 'KVR BEST';
    }
  }

  switchViewport(vp, triggerRoleChange = true) {
    this.currentViewport = vp;
    const container = document.getElementById('viewport-container');
    if (container) {
      container.className = `viewport-outer-container mode-${vp}`;
    }

    document.querySelectorAll('[data-switch-viewport]').forEach(btn => {
      const v = btn.getAttribute('data-switch-viewport');
      if (v === vp) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    if (triggerRoleChange) {
      if (vp === 'mobile' && this.currentRole === 'super_admin') {
        this.switchRole('employee');
      } else if (vp === 'desktop' && this.currentRole !== 'super_admin') {
        this.switchRole('super_admin');
      }
    }
  }

  setScenario(scenario) {
    if (scenario === 'valid_shop') {
      this.employeeGpsState.isInsideAssignedShop = true;
      this.employeeGpsState.distanceMeters = 18;
      this.employeeGpsState.currentShop = 'Madithope Shop';
      this.showToast('📍 GPS Location: Inside 20m perimeter of Madithope Shop (Authorized)', 'success');
    } else if (scenario === 'wrong_shop') {
      this.employeeGpsState.isInsideAssignedShop = false;
      this.employeeGpsState.distanceMeters = 2420;
      this.employeeGpsState.currentShop = 'Puduppettai Shop';
      this.showToast('⚠️ Wrong Shop Attempt: Detected at Puduppettai, assigned to Madithope! Punch Blocked.', 'error');
    }
    this.render();
  }

  // ========================================================================
  // EMPLOYEE ACTIONS (Sudha)
  // ========================================================================
  toggleHRPunch() {
    if (!this.employeeGpsState.isInsideAssignedShop) {
      this.showToast('CHECK-IN BLOCKED: Outside authorized HQ geofence perimeter.', 'error');
      return;
    }
    if (!this.hrGpsState.isCheckedIn) {
      this.hrGpsState.isCheckedIn = true;
      this.hrGpsState.checkInTime = '8:45 AM';
      this.showToast('CHECK-IN RECORDED: 8:45 AM at Regional Corporate HQ (GPS Verified 12m)', 'success');
    } else {
      this.hrGpsState.isCheckedIn = false;
      this.hrGpsState.checkOutTime = '5:30 PM';
      this.showToast('CHECK-OUT RECORDED: 5:30 PM. Active session concluded.', 'info');
    }
    this.render();
  }

  toggleSupervisorPunch() {
    if (!this.employeeGpsState.isInsideAssignedShop) {
      this.showToast('CHECK-IN BLOCKED: Outside Madithope store perimeter.', 'error');
      return;
    }
    if (!this.supervisorGpsState.isCheckedIn) {
      this.supervisorGpsState.isCheckedIn = true;
      this.supervisorGpsState.checkInTime = '5:55 AM';
      this.showToast('SUPERVISOR CHECK-IN RECORDED: 5:55 AM at Madithope Store (Store Opening Logged)', 'success');
    } else {
      this.supervisorGpsState.isCheckedIn = false;
      this.supervisorGpsState.checkOutTime = '2:10 PM';
      this.showToast('SUPERVISOR CHECK-OUT RECORDED: 2:10 PM. Handover to 2nd shift completed.', 'info');
    }
    this.render();
  }

  toggleEmployeePunch() {
    if (!this.employeeGpsState.isInsideAssignedShop) {
      this.showToast('❌ CHECK-IN BLOCKED: Invalid location. You must proceed to Madithope Shop.', 'error');
      return;
    }

    if (!this.employeeGpsState.isCheckedIn) {
      this.employeeGpsState.isCheckedIn = true;
      this.employeeGpsState.checkInTime = '6:02 AM';
      this.showToast('✔ CHECK-IN ACCEPTED: 6:02 AM within 18m of Madithope Shop (GPS Verified)', 'success');
    } else {
      this.employeeGpsState.isCheckedIn = false;
      this.employeeGpsState.checkOutTime = '2:05 PM';
      this.showToast('✔ CHECK-OUT RECORDED: 2:05 PM. Shift completed (8h 3m).', 'info');
    }
    this.render();
  }

  handleApplyLeaveSubmit(form) {
    const type = form.querySelector('[name="leaveType"]').value;
    const from = form.querySelector('[name="fromDate"]').value;
    const to = form.querySelector('[name="toDate"]').value;
    const reason = form.querySelector('[name="reason"]').value;

    this.showToast(`✔ Leave Application submitted: ${type} (${from} to ${to}). Forwarded to Supervisor Radha.`, 'success');
    form.reset();
    this.currentEmployeeTab = 'leaves';
    this.render();
  }

  // ========================================================================
  // SUPERVISOR ACTIONS (Shifts & Replacement)
  // ========================================================================
  applyBulkShift() {
    this.bulkShiftApplied = !this.bulkShiftApplied;
    if (this.bulkShiftApplied) {
      this.data.weeklySchedule.roster.forEach(r => {
        if (r.selected) r.currentShift = 'Second 2–10';
      });
      this.showToast('✅ Bulk change applied: 18 selected employees moved to Second Shift (2–10)', 'success');
    } else {
      this.data.weeklySchedule.roster.forEach(r => {
        if (r.selected) r.currentShift = 'Morning 6–2';
      });
      this.showToast('Reverted shift schedule to default', 'info');
    }
    this.render();
  }

  handleLeaveDecision(id, decision) {
    const req = this.data.leaveRequests.find(r => r.id === id);
    if (!req) return;
    req.status = decision;
    this.showToast(`Leave request for ${req.employeeName} (${req.dates}) ${decision}`, decision === 'Approved' ? 'success' : 'error');
    this.render();
  }

  handleTempReplacementSubmit(form) {
    const tempName = form.querySelector('[name="tempEmployee"]').value;
    const dates = form.querySelector('[name="dates"]').value;
    const shop = form.querySelector('[name="shop"]').value;

    const radha = this.data.employees.find(e => e.name === 'Radha');
    if (radha) {
      radha.needsReplacement = false;
      radha.replacementAssigned = `${tempName} (Assigned for ${dates})`;
    }

    this.closeAllModals();
    this.showToast(`✅ Replacement assigned! ${tempName} scheduled to cover ${shop} for ${dates}.`, 'success');
    this.render();
  }

  // ========================================================================
  // MARKETING EXECUTIVE ACTIONS (Ramesh Field Visits)
  // ========================================================================
  handleMarketingCheckIn() {
    const currentVisit = this.data.marketingSchedule.visits[this.marketingState.activeVisitIndex];
    if (currentVisit) {
      currentVisit.checkIn = '11:28 AM';
      currentVisit.gpsVerified = true;
      this.showToast(`📍 Check-in validated at ${currentVisit.shopName} (Arrival at 11:28 AM within travel buffer)`, 'success');
      this.render();
    }
  }

  handleMarketingRemarksSubmit(form) {
    const remarks = form.querySelector('[name="remarks"]').value;
    const currentVisit = this.data.marketingSchedule.visits[this.marketingState.activeVisitIndex];
    if (currentVisit) {
      currentVisit.checkOut = '12:25 PM';
      currentVisit.remarks = remarks;
      currentVisit.status = 'Done';
      this.closeAllModals();
      this.showToast(`✔ Visit completed at ${currentVisit.shopName}! Mandatory remarks saved.`, 'success');
      this.render();
    }
  }

  openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  closeAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
  }

  showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const t = document.createElement('div');
    t.className = `toast-msg ${type}`;
    t.innerHTML = `<span>${type === 'success' ? '✔' : type === 'error' ? '⚠' : 'ℹ'}</span> <span>${msg}</span>`;
    container.appendChild(t);
    setTimeout(() => {
      t.style.opacity = '0';
      setTimeout(() => t.remove(), 250);
    }, 3500);
  }

  // ========================================================================
  // MAIN RENDER METHOD
  // ========================================================================
  render() {
    const root = document.getElementById('app-root');
    if (!root) return;

    if (this.currentRole === 'super_admin') {
      root.innerHTML = this.renderAdminPanel();
      this.initAdminCharts();
    } else if (this.currentRole === 'hr') {
      root.innerHTML = this.renderHRMobile();
    } else if (this.currentRole === 'supervisor') {
      root.innerHTML = this.renderSupervisorMobile();
    } else if (this.currentRole === 'marketing') {
      root.innerHTML = this.renderMarketingMobile();
    } else {
      root.innerHTML = this.renderEmployeeMobile();
    }
  }

  // ========================================================================
  // 1. WEB ADMIN PANEL (Super Admin & HR - 23 Modules)
  // ========================================================================
  renderAdminPanel() {
    return `
      <div class="admin-layout">
        <!-- Sidebar Navigation with 23 Modules (Proposal Page 7) -->
        <aside class="admin-sidebar">
          <div class="admin-sidebar-header" onclick="app.returnToGateway()" style="cursor:pointer;" title="Click logo to return to First Page">
            <img src="assets/kvr-horizontal-white.png" alt="KVR BEST" class="admin-sidebar-logo">
          </div>

          <div class="admin-nav-scroll">
            <div class="admin-nav-group-title">Core & Management</div>
            ${this.renderAdminNavItem('dashboard', 'Dashboard', '📊')}
            ${this.renderAdminNavItem('super_admin', 'Super Admin', '👑')}
            ${this.renderAdminNavItem('hr', 'HR Management', '💼')}
            ${this.renderAdminNavItem('supervisors', 'Supervisors', '👔')}
            
            <div class="admin-nav-group-title">Staff & Locations</div>
            ${this.renderAdminNavItem('employees', 'Employees', '👥')}
            ${this.renderAdminNavItem('perm_temp', 'Permanent / Temporary', '🔄')}
            ${this.renderAdminNavItem('vendors', 'Vendors', '🏬')}
            ${this.renderAdminNavItem('shops', 'Shops & Locations', '📍')}
            ${this.renderAdminNavItem('gps_geofence', 'GPS & Geofence', '🎯')}

            <div class="admin-nav-group-title">Shifts & Scheduling</div>
            ${this.renderAdminNavItem('shifts', 'Shifts Config', '⏰')}
            ${this.renderAdminNavItem('positions', 'Positions & Sections', '🏷️')}
            ${this.renderAdminNavItem('weekly_sched', 'Weekly Scheduling', '📅')}
            ${this.renderAdminNavItem('bulk_shifts', 'Bulk Shifts', '⚡')}

            <div class="admin-nav-group-title">Operations & Field</div>
            ${this.renderAdminNavItem('attendance', 'Attendance Records', '✔')}
            ${this.renderAdminNavItem('leave', 'Leave Workflow', '🌴')}
            ${this.renderAdminNavItem('marketing_execs', 'Marketing Execs', '🛵')}
            ${this.renderAdminNavItem('shop_visits', 'Shop Visits', '🗺️')}
            ${this.renderAdminNavItem('travel_time', 'Travel Time & Buffer', '⏱️')}

            <div class="admin-nav-group-title">System & Audit</div>
            ${this.renderAdminNavItem('notifications', 'Notifications', '🔔')}
            ${this.renderAdminNavItem('reports', 'Reports (5 Families)', '📈')}
            ${this.renderAdminNavItem('roles_perms', 'Roles & Permissions', '🔒')}
            ${this.renderAdminNavItem('audit_logs', 'Audit Logs', '📜')}
            ${this.renderAdminNavItem('settings', 'Settings', '⚙️')}
          </div>
        </aside>

        <!-- Main Workspace -->
        <main class="admin-main">
          <header class="admin-top-header">
            <div>
              <div style="font-size:0.75rem; color:var(--slate-500); font-family:monospace;">geoattendance.workforce · Management Console</div>
              <h1 style="font-family:var(--font-heading); font-size:1.25rem; font-weight:800; color:var(--color-green-dark); margin-top:2px;">
                ${this.getAdminModuleTitle(this.currentAdminModule)}
              </h1>
            </div>
            <div style="display:flex; align-items:center; gap:12px;">
              <span class="badge badge-valid">● GPS Geofence: 3 Shops Active</span>
              <span style="font-size:0.8rem; color:var(--slate-600);">Date: <strong>24 Nov 2026</strong></span>
            </div>
          </header>

          <div class="admin-content-pad">
            ${this.renderAdminModuleContent(this.currentAdminModule)}
          </div>
        </main>
      </div>
    `;
  }

  renderAdminNavItem(key, label, icon) {
    const isActive = this.currentAdminModule === key ? 'active' : '';
    return `
      <a href="#" class="admin-nav-item ${isActive}" data-admin-module="${key}">
        <span>${icon}</span>
        <span>${label}</span>
      </a>
    `;
  }

  getAdminModuleTitle(mod) {
    const m = this.data.modules.find(x => x.id === mod);
    return m ? m.name : 'Dashboard Overview';
  }

  renderAdminModuleContent(mod) {
    if (mod === 'shops' || mod === 'gps_geofence') return this.renderAdminShopsModule();
    if (mod === 'employees' || mod === 'perm_temp') return this.renderAdminEmployeesModule();
    if (mod === 'shifts' || mod === 'weekly_sched' || mod === 'bulk_shifts') return this.renderAdminShiftsModule();
    if (mod === 'marketing_execs' || mod === 'shop_visits' || mod === 'travel_time') return this.renderAdminMarketingModule();
    if (mod === 'reports') return this.renderAdminReportsModule();
    if (mod === 'audit_logs') return this.renderAdminAuditModule();

    // Default: Dashboard Overview (Matches Proposal Page 7)
    return `
      <div class="admin-kpi-grid">
        <div class="admin-kpi-card green-dark">
          <div class="admin-kpi-value">${this.data.project.kpis.totalEmployees}</div>
          <div class="admin-kpi-label">Employees (Permanent & Temp)</div>
        </div>

        <div class="admin-kpi-card green-vivid">
          <div class="admin-kpi-value">${this.data.project.kpis.presentNow}</div>
          <div class="admin-kpi-label">Present Now (Inside Geofence)</div>
        </div>

        <div class="admin-kpi-card red">
          <div class="admin-kpi-value">${this.data.project.kpis.alerts}</div>
          <div class="admin-kpi-label">Alerts (Invalid GPS / Delays)</div>
        </div>

        <div class="admin-kpi-card orange">
          <div class="admin-kpi-value">${this.data.project.kpis.onLeave}</div>
          <div class="admin-kpi-label">On Leave (Replacements Tracked)</div>
        </div>
      </div>

      <!-- Real-Time Activity & Status Table (Page 7) -->
      <div class="content-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div>
            <h3 style="font-family:var(--font-heading); font-size:1.05rem; font-weight:700; color:var(--color-green-dark);">Live Workforce Attendance Stream</h3>
            <div style="font-size:0.75rem; color:var(--slate-500);">Live GPS verification against registered shop perimeters</div>
          </div>
          <span class="badge badge-green">Real-Time Refresh</span>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th>Employee Name</th>
              <th>Assigned Shop</th>
              <th>Section</th>
              <th>Shift Type</th>
              <th>Location Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Sudha</strong> (Permanent)</td>
              <td>Madithope Shop</td>
              <td>Grocery Section</td>
              <td>Morning 6–2</td>
              <td><span class="badge badge-valid">✔ Valid (Within 18m)</span></td>
              <td><button class="demo-pill-btn" style="background:var(--slate-100); color:var(--slate-700);" onclick="app.switchRole('employee')">View App</button></td>
            </tr>
            <tr>
              <td><strong>Guna</strong> (Permanent)</td>
              <td>Puduppettai Shop</td>
              <td>Rice Section</td>
              <td>Morning 6–2</td>
              <td><span class="badge badge-invalid">⚠ Invalid Location</span></td>
              <td><button class="demo-pill-btn" style="background:var(--slate-100); color:var(--slate-700);" onclick="app.showToast('Flagged attempt alert sent to Supervisor Murugan S', 'error')">Inspect Alert</button></td>
            </tr>
            <tr>
              <td><strong>Ramesh</strong> (Marketing Exec)</td>
              <td>New Bus Stand Shop (En Route)</td>
              <td>Field Visits</td>
              <td>Field Route</td>
              <td><span class="badge badge-delayed">⏱ Delayed / Buffer Active</span></td>
              <td><button class="demo-pill-btn" style="background:var(--slate-100); color:var(--slate-700);" onclick="app.switchRole('marketing')">Track Visits</button></td>
            </tr>
            <tr>
              <td><strong>Radha</strong> (Permanent)</td>
              <td>Madithope Shop</td>
              <td>Electronics</td>
              <td>Second 2–10</td>
              <td><span class="badge badge-valid">✔ Scheduled (Leave Gap 28 Nov)</span></td>
              <td><button class="demo-pill-btn" style="background:var(--slate-100); color:var(--slate-700);" onclick="app.switchRole('supervisor')">Assign Relief</button></td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 2 Charts Grid -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">
        <div class="content-card">
          <h4 style="font-family:var(--font-heading); font-size:0.95rem; font-weight:700; color:var(--color-green-dark); margin-bottom:12px;">Shop-Wise Workforce Distribution</h4>
          <div style="height:220px; position:relative;">
            <canvas id="chart-admin-shops"></canvas>
          </div>
        </div>

        <div class="content-card">
          <h4 style="font-family:var(--font-heading); font-size:0.95rem; font-weight:700; color:var(--color-green-dark); margin-bottom:12px;">Shift Attendance Status (248 Employees)</h4>
          <div style="height:220px; position:relative;">
            <canvas id="chart-admin-shifts"></canvas>
          </div>
        </div>
      </div>
    `;
  }

  renderAdminShopsModule() {
    return `
      <div class="content-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <div>
            <h3 style="font-family:var(--font-heading); font-size:1.1rem; font-weight:700; color:var(--color-green-dark);">Registered Shop Locations & Geofences (Proposal Page 8)</h3>
            <div style="font-size:0.75rem; color:var(--slate-500);">Every shop gets a dedicated digital boundary (20m to 25m)</div>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:16px;">
          ${this.data.shops.map(sh => `
            <div style="padding:16px; border-radius:12px; background:var(--color-bg); border:1.5px solid var(--slate-200);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <span class="badge badge-green">${sh.code}</span>
                <span class="badge badge-valid">● ${sh.geofenceRadius}m Geofence Active</span>
              </div>
              <h4 style="font-family:var(--font-heading); font-size:1.1rem; font-weight:800; color:var(--color-green-dark);">${sh.name}</h4>
              <p style="font-size:0.78rem; color:var(--slate-600); margin:6px 0 10px;">${sh.address}</p>
              
              <div style="background:white; padding:10px; border-radius:8px; font-size:0.75rem; color:var(--slate-600); margin-bottom:12px;">
                <div>Coordinates: <strong>${sh.coordinates.lat}° N, ${sh.coordinates.lng}° E</strong></div>
                <div>Sections: <strong>${sh.sections.join(', ')}</strong></div>
                <div>Assigned Workforce: <strong>${sh.assignedEmployees} Staff</strong></div>
              </div>

              <div style="display:flex; gap:8px;">
                <button class="demo-pill-btn" style="background:var(--color-primary-green); color:white; flex:1;" onclick="app.showToast('Configuring boundary for ${sh.name}', 'info')">Edit Boundary</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderAdminEmployeesModule() {
    return `
      <div class="content-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div>
            <h3 style="font-family:var(--font-heading); font-size:1.1rem; font-weight:700; color:var(--color-green-dark);">Permanent & Temporary Workforce Roster</h3>
            <div style="font-size:0.75rem; color:var(--slate-500);">Full visibility across shop allocations, shifts, and relief cover staff</div>
          </div>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Type</th>
              <th>Assigned Shop</th>
              <th>Section</th>
              <th>Shift</th>
              <th>Present Days</th>
              <th>Leave Bal.</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${this.data.employees.map(e => `
              <tr>
                <td><strong>${e.name}</strong><div style="font-size:0.7rem; color:var(--slate-400);">${e.id} • ${e.role}</div></td>
                <td><span class="badge ${e.type === 'Permanent' ? 'badge-green' : 'badge-delayed'}">${e.type}</span></td>
                <td>${e.shop}</td>
                <td>${e.section}</td>
                <td>${e.shift}</td>
                <td><strong>${e.daysPresent}</strong></td>
                <td>${e.leaveBalance}</td>
                <td><span class="badge badge-valid">● Active</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  renderAdminShiftsModule() {
    return `
      <div class="content-card">
        <h3 style="font-family:var(--font-heading); font-size:1.1rem; font-weight:700; color:var(--color-green-dark); margin-bottom:12px;">3 Configurable Shifts & Bulk Operations (Proposal Page 5)</h3>
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:14px; margin-bottom:20px;">
          ${this.data.shifts.map(s => `
            <div style="background:var(--color-bg); padding:16px; border-radius:12px; border-left:4px solid ${s.color};">
              <span style="font-size:0.75rem; font-weight:700; color:${s.color};">${s.code}</span>
              <div style="font-family:var(--font-heading); font-size:1.2rem; font-weight:800; color:var(--color-green-dark); margin:4px 0;">${s.timing}</div>
              <div style="font-size:0.78rem; color:var(--slate-500);">Active Staff: <strong>${s.activeCount} Employees</strong></div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderAdminMarketingModule() {
    return `
      <div class="content-card">
        <h3 style="font-family:var(--font-heading); font-size:1.1rem; font-weight:700; color:var(--color-green-dark); margin-bottom:6px;">Marketing Executive Field Visit Tracking (Proposal Page 6)</h3>
        <p style="font-size:0.8rem; color:var(--slate-600); margin-bottom:16px;">Multi-shop daily routes, GPS arrival verification, 20-min travel buffer, and mandatory checkout remarks.</p>

        <div style="padding:14px; background:var(--color-bg); border-radius:10px; margin-bottom:16px;">
          <strong>Executive: Ramesh (EMP-104)</strong> • Assigned Route: Madithope → New Bus Stand → Puduppettai
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Shop Location</th>
              <th>Planned Window</th>
              <th>Travel Buffer</th>
              <th>Check-In</th>
              <th>Check-Out & Remarks</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${this.data.marketingSchedule.visits.map((v, i) => `
              <tr>
                <td><strong>#${i+1}</strong></td>
                <td><strong>${v.shopName}</strong></td>
                <td>${v.timing}</td>
                <td>${v.travelBuffer || 'Completed'}</td>
                <td>${v.checkIn || 'Pending'}</td>
                <td><small>${v.remarks || 'Mandatory on exit'}</small></td>
                <td><span class="badge ${v.status === 'Done' ? 'badge-valid' : v.status === 'Next' ? 'badge-delayed' : 'badge-green'}">${v.status}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  renderAdminReportsModule() {
    return `
      <div class="content-card">
        <h3 style="font-family:var(--font-heading); font-size:1.1rem; font-weight:700; color:var(--color-green-dark); margin-bottom:6px;">Insights, Notifications & Reports (Proposal Page 9)</h3>
        <p style="font-size:0.8rem; color:var(--slate-600); margin-bottom:16px;">Five distinct report families configured for management visibility.</p>

        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
          <div style="padding:14px; background:var(--color-bg); border-radius:10px;">
            <strong style="color:var(--color-green-dark);">1. Employee Report</strong>
            <div style="font-size:0.75rem; color:var(--slate-500); margin-top:4px;">Permanent / temporary, shop & supervisor-wise</div>
          </div>
          <div style="padding:14px; background:var(--color-bg); border-radius:10px;">
            <strong style="color:#00C49F;">2. Attendance Report</strong>
            <div style="font-size:0.75rem; color:var(--slate-500); margin-top:4px;">Daily-monthly, late, early, missing, invalid</div>
          </div>
          <div style="padding:14px; background:var(--color-bg); border-radius:10px;">
            <strong style="color:var(--color-warning);">3. Shift Report</strong>
            <div style="font-size:0.75rem; color:var(--slate-500); margin-top:4px;">History, bulk changes, replacements</div>
          </div>
          <div style="padding:14px; background:var(--color-bg); border-radius:10px;">
            <strong style="color:var(--color-lime);">4. Leave Report</strong>
            <div style="font-size:0.75rem; color:var(--slate-500); margin-top:4px;">Balances, pending, approved, rejected</div>
          </div>
          <div style="padding:14px; background:var(--color-bg); border-radius:10px;">
            <strong style="color:var(--color-danger);">5. Marketing Report</strong>
            <div style="font-size:0.75rem; color:var(--slate-500); margin-top:4px;">Visits, delays, travel time, remarks</div>
          </div>
        </div>
      </div>
    `;
  }

  renderAdminAuditModule() {
    return `
      <div class="content-card">
        <h3 style="font-family:var(--font-heading); font-size:1.1rem; font-weight:700; color:var(--color-green-dark); margin-bottom:12px;">Audit Logs & Enforced Business Rules</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>Audit ID</th>
              <th>Timestamp</th>
              <th>User</th>
              <th>Action</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            ${this.data.auditLogs.map(l => `
              <tr>
                <td><strong>${l.id}</strong></td>
                <td><small>${l.time}</small></td>
                <td><strong>${l.user}</strong></td>
                <td><span class="badge badge-green">${l.action}</span></td>
                <td><small>${l.details}</small></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ========================================================================
  // 2. EMPLOYEE APP - SUDHA (5 Bottom Tabs: Home | Attendance | Leaves | Report | Profile)
  // ========================================================================
  renderEmployeeMobile() {
    const sudha = this.data.employees[0];
    const isAtShop = this.employeeGpsState.isInsideAssignedShop;
    const tab = this.currentEmployeeTab || 'home';

    return `
      <div class="mobile-app-layout">
        <!-- Fixed Top Brand Header Bar with KVR BEST Logo -->
        <div class="mobile-brand-bar">
          <div class="mobile-brand-logo-wrap">
            <img src="assets/kvr-icon.png" alt="KVR BEST" class="mobile-brand-icon">
            <div class="mobile-brand-name"><span class="brand-geo" style="color:var(--color-brand-navy);">KVR</span> <span class="brand-att" style="color:var(--color-primary-cyan);">BEST</span></div>
          </div>
          <div class="mobile-brand-actions">
            <button class="mobile-bell-btn" title="3 Notifications" onclick="app.showToast('Notification: Morning Shift active at Madithope Shop', 'info')">
              <span>🔔</span>
              <span class="mobile-bell-dot"></span>
            </button>
            <div class="mobile-user-avatar" title="Sudha R">S</div>
          </div>
        </div>

        <!-- Scrollable App Body (Never hides the fixed bottom nav!) -->
        <div class="mobile-app-body">
          ${tab === 'home' ? this.renderEmployeeHomeTab(sudha, isAtShop) : ''}
          ${tab === 'attendance' ? this.renderEmployeeAttendanceTab(sudha, isAtShop) : ''}
          ${tab === 'leaves' ? this.renderEmployeeLeaveTab(sudha) : ''}
          ${tab === 'reports' ? this.renderEmployeeReportTab(sudha) : ''}
          ${tab === 'profile' ? this.renderEmployeeProfileTab(sudha) : ''}
        </div>

        <!-- Fixed Bottom Nav: Home | Attendance | Leaves | Report | Profile -->
        <nav class="mobile-bottom-nav">
          <button class="mobile-nav-tab ${tab === 'home' ? 'active' : ''}" data-mobile-tab="home">
            <span class="tab-icon">🏠</span>
            <span class="tab-label">Home</span>
          </button>
          <button class="mobile-nav-tab ${tab === 'attendance' ? 'active' : ''}" data-mobile-tab="attendance">
            <span class="tab-icon">📍</span>
            <span class="tab-label">Attendance</span>
          </button>
          <button class="mobile-nav-tab ${tab === 'leaves' ? 'active' : ''}" data-mobile-tab="leaves">
            <span class="tab-icon">🌴</span>
            <span class="tab-label">Leaves</span>
          </button>
          <button class="mobile-nav-tab ${tab === 'reports' ? 'active' : ''}" data-mobile-tab="reports">
            <span class="tab-icon">📊</span>
            <span class="tab-label">Report</span>
          </button>
          <button class="mobile-nav-tab ${tab === 'profile' ? 'active' : ''}" data-mobile-tab="profile">
            <span class="tab-icon">👤</span>
            <span class="tab-label">Profile</span>
          </button>
        </nav>
      </div>
    `;
  }

  // 2.1 HOME TAB
  renderEmployeeHomeTab(sudha, isAtShop) {
    return `
      <!-- Top Hero Banner with Emerald Gradient -->
      <div class="mobile-top-banner">
        <div class="mobile-banner-user">
          <div>
            <div class="mobile-greeting">Good morning,</div>
            <div class="mobile-username">Sudha R</div>
          </div>
          <div style="font-size:0.75rem; background:rgba(255,255,255,0.18); padding:4px 10px; border-radius:12px; border:1px solid rgba(255,255,255,0.25);">
            EMP-0412
          </div>
        </div>

        <!-- Live Attendance Status Widget -->
        <div style="background:rgba(255,255,255,0.16); backdrop-filter:blur(10px); border:1px solid rgba(255,255,255,0.3); border-radius:16px; padding:14px; margin-top:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span style="font-size:0.68rem; font-weight:800; color:#38BDF8; text-transform:uppercase; letter-spacing:0.05em;">
              ● TODAY · MORNING SHIFT
            </span>
            <span class="badge badge-valid" style="font-size:0.65rem; background:white; color:var(--color-green-dark);">
              ${this.employeeGpsState.isCheckedIn ? 'Checked In 6:02 AM' : 'Pending Check-In'}
            </span>
          </div>
          <div style="font-family:var(--font-heading); font-size:1.2rem; font-weight:800; color:white;">
            6:00 AM – 2:00 PM
          </div>
          <div style="font-size:0.75rem; color:rgba(255,255,255,0.92); margin:3px 0 10px;">
            📍 Madithope Shop · Grocery Section
          </div>
          <button data-jump-tab="attendance" class="demo-pill-btn" style="background:var(--color-lime); color:var(--color-green-darker); width:100%; justify-content:center; font-weight:800; padding:8px 12px; border-radius:10px;">
            Open Attendance Radar & Shifts →
          </button>
        </div>
      </div>

      <!-- 3 Key Metric Stats Row -->
      <div class="mobile-stats-row">
        <div class="mobile-stat-box">
          <div class="mobile-stat-num">${sudha.daysPresent}</div>
          <div class="mobile-stat-label">Days Present</div>
        </div>
        <div class="mobile-stat-box">
          <div class="mobile-stat-num">${sudha.leaveBalance}</div>
          <div class="mobile-stat-label">Leave Bal.</div>
        </div>
        <div class="mobile-stat-box">
          <div class="mobile-stat-num" style="color:${isAtShop ? 'var(--color-green-dark)' : 'var(--color-danger)'};">
            ${isAtShop ? '0' : '1'}
          </div>
          <div class="mobile-stat-label">GPS Alerts</div>
        </div>
      </div>

      <!-- Quick Action Feature Grid -->
      <div style="padding:0 16px 14px;">
        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:10px;">Quick Access</h4>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <div data-jump-tab="attendance" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer; box-shadow:var(--shadow-xs);">
            <div style="font-size:1.4rem;">📍</div>
            <strong style="font-size:0.82rem; color:var(--color-green-dark); display:block; margin-top:4px;">Attendance & Shift</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">GPS geofence punch & 7-day roster</span>
          </div>

          <div data-jump-tab="leaves" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer; box-shadow:var(--shadow-xs);">
            <div style="font-size:1.4rem;">🌴</div>
            <strong style="font-size:0.82rem; color:var(--color-green-dark); display:block; margin-top:4px;">Leave Portal</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">Apply leave & view balances</span>
          </div>

          <div data-jump-tab="reports" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer; box-shadow:var(--shadow-xs);">
            <div style="font-size:1.4rem;">📊</div>
            <strong style="font-size:0.82rem; color:var(--color-green-dark); display:block; margin-top:4px;">Monthly Report</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">Logged hours & PDF timesheet</span>
          </div>

          <div data-jump-tab="profile" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer; box-shadow:var(--shadow-xs);">
            <div style="font-size:1.4rem;">👤</div>
            <strong style="font-size:0.82rem; color:var(--color-green-dark); display:block; margin-top:4px;">Staff ID Card</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">Digital ID with QR badge</span>
          </div>
        </div>
      </div>

      <!-- Today's Activity Feed -->
      <div style="padding:0 16px 14px;">
        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">Today's Timeline</h4>
        <div style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px 14px;">
          <div style="display:flex; align-items:flex-start; gap:10px; margin-bottom:10px;">
            <span style="color:#00C49F; font-size:0.9rem;">✔</span>
            <div style="font-size:0.76rem;">
              <strong>06:02 AM · GPS Verified Check-In</strong>
              <div style="color:var(--slate-500); font-size:0.7rem;">Within 18m of Madithope Shop · Morning Shift started</div>
            </div>
          </div>
          <div style="display:flex; align-items:flex-start; gap:10px; margin-bottom:10px;">
            <span style="color:#0284C7; font-size:0.9rem;">⏱</span>
            <div style="font-size:0.76rem;">
              <strong>Active Shift Session Running</strong>
              <div style="color:var(--slate-500); font-size:0.7rem;">Working: 02h 14m · Grocery Billing Counter #3</div>
            </div>
          </div>
          <div style="display:flex; align-items:flex-start; gap:10px;">
            <span style="color:var(--slate-400); font-size:0.9rem;">○</span>
            <div style="font-size:0.76rem;">
              <strong>02:00 PM · Scheduled Shift End</strong>
              <div style="color:var(--slate-500); font-size:0.7rem;">Handover to Second Shift (Radha S / Replacement)</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Shop Announcement Notice -->
      <div style="margin:0 16px 16px; background:#EFF6FF; border:1px solid #93C5FD; border-radius:12px; padding:12px 14px;">
        <div style="display:flex; align-items:center; gap:6px; font-size:0.7rem; font-weight:800; color:#1D4ED8; text-transform:uppercase;">
          <span>📢</span> SHOP ANNOUNCEMENT
        </div>
        <div style="font-size:0.75rem; color:#1E40AF; margin-top:2px; line-height:1.4;">
          Weekly store inventory audit will be conducted this Friday across Madithope and Puduppettai shops. Please ensure daily records are up to date.
        </div>
      </div>
    `;
  }

  // 2.2 ATTENDANCE TAB (WITH SHIFTS INSIDE AS REQUESTED!)
  renderEmployeeAttendanceTab(sudha, isAtShop) {
    return `
      <!-- Top Shift Details Card Inside Attendance Screen -->
      <div class="shift-card-in-att">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:0.65rem; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; color:#38BDF8;">
            TODAY'S SHIFT ASSIGNMENT
          </span>
          <span class="badge" style="background:rgba(255,255,255,0.2); color:white; font-size:0.65rem;">
            8.0h Standard
          </span>
        </div>

        <div style="font-family:var(--font-heading); font-size:1.35rem; font-weight:800; margin:2px 0;">
          Morning Shift (6:00 AM – 2:00 PM)
        </div>

        <div style="font-size:0.78rem; opacity:0.95; display:flex; align-items:center; gap:6px; margin-bottom:8px;">
          <span>📍</span> <strong>Madithope Shop</strong> · Grocery Section (Billing #3)
        </div>

        <div style="background:rgba(0,0,0,0.15); border-radius:10px; padding:8px 12px; font-size:0.72rem;">
          <div style="display:flex; justify-content:space-between; margin-bottom:2px;">
            <span>Shift In-Charge: <strong>Radha S (Supervisor)</strong></span>
            <span>Grace: <strong>15 Mins</strong></span>
          </div>
          <!-- Live Shift Progress -->
          <div class="shift-progress-wrap">
            <div class="shift-progress-fill" style="width: 28%;"></div>
          </div>
          <div style="font-size:0.65rem; color:#38BDF8; margin-top:4px;">
            Elapsed: 2h 14m · Remaining: 5h 46m (28% Completed)
          </div>
        </div>

        <!-- Check-in / Check-out Punch Button -->
        ${isAtShop ? `
          <button id="btn-employee-punch-toggle" class="${this.employeeGpsState.isCheckedIn ? 'btn-mobile-checkout' : 'btn-mobile-checkin'}" style="margin-top:12px;">
            ${this.employeeGpsState.isCheckedIn ? 'PUNCH CHECK-OUT (02h 14m Active)' : '✔ PUNCH CHECK-IN (6:02 AM)'}
          </button>
        ` : `
          <button id="btn-employee-punch-toggle" class="btn-mobile-blocked" style="margin-top:12px;">
            CHECK-IN BLOCKED (Outside Geofence)
          </button>
        `}
      </div>

      <!-- GPS Geofence Visualizer & Radar Map -->
      <div class="mobile-geofence-visual">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <strong style="font-size:0.82rem; color:var(--color-green-dark);">Live Geofence Radar</strong>
          <span class="badge badge-valid" style="font-size:0.65rem;">20m Radius · ±7m GPS</span>
        </div>

        <!-- Quick Scenario Switcher Directly Inside Mobile Screen -->
        <div class="mobile-scenario-quicktoggle">
          <button class="mobile-quick-btn ${isAtShop ? 'active-green' : ''}" data-mobile-scenario="valid_shop">
            <span>●</span> At Madithope (18m - Valid)
          </button>
          <button class="mobile-quick-btn ${!isAtShop ? 'active-red' : ''}" data-mobile-scenario="wrong_shop">
            <span>⚠️</span> Puduppettai (Wrong Shop)
          </button>
        </div>

        <div class="radar-map-sim">
          <div class="map-street-label" style="top:10px; left:12px;">Market Road</div>
          <div class="map-street-label" style="bottom:10px; right:12px;">Madithope Main</div>
          
          <div class="radar-sweep"></div>
          
          <div class="geofence-circle-svg ${isAtShop ? '' : 'invalid'}">
            <div class="shop-center-pin" title="Madithope Shop Center">📍</div>
          </div>
          <div class="user-pulse-pin" style="${isAtShop ? 'top:48%; left:53%;' : 'top:16%; left:84%; background:#EF4444; box-shadow:0 0 14px #EF4444;'}" title="Sudha Current GPS"></div>
        </div>

        ${isAtShop ? `
          <div style="background:#ECFDF5; border:1px solid #10B981; border-radius:10px; padding:12px; text-align:left;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="color:#047857; font-size:0.85rem;">CHECK-IN ACCEPTED</strong>
              <span style="font-weight:700; color:#047857;">6:02 AM</span>
            </div>
            <div style="font-size:0.75rem; color:#065F46; margin-top:2px;">
              Within 18 m of Madithope Shop · GPS accuracy 7 m · Location verified
            </div>
          </div>
        ` : `
          <div style="background:#FEF2F2; border:1px solid #EF4444; border-radius:10px; padding:12px; text-align:left;">
            <strong style="color:#B91C1C; font-size:0.85rem;">⚠️ Invalid location detected</strong>
            <div style="font-size:0.75rem; color:#991B1B; margin-top:4px; line-height:1.4;">
              You are at <strong>Puduppettai (2.4 km away)</strong>. Your assigned workplace is <strong>Madithope Shop</strong>. Check-in is blocked outside the 20-meter perimeter.
            </div>
            <div style="font-size:0.7rem; color:#B91C1C; margin-top:6px; font-weight:700;">
              ● Attempt logged · Supervisor notified
            </div>
          </div>
        `}
      </div>

      <!-- Weekly Shift Roster Inside Attendance Tab (Per User Requirement!) -->
      <div class="att-roster-box">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <strong style="font-size:0.84rem; color:var(--color-green-dark);">📅 7-Day Shift Schedule · Week 48</strong>
          <span style="font-size:0.7rem; color:var(--slate-500);">Madithope Roster</span>
        </div>

        ${[
          { day: 'Mon, 23 Nov', shift: 'Morning 6:00 AM – 2:00 PM', status: 'Completed (8h 3m)', badge: 'badge-valid' },
          { day: 'Tue, 24 Nov', shift: 'Morning 6:00 AM – 2:00 PM', status: 'Today (Active)', badge: 'badge-valid' },
          { day: 'Wed, 25 Nov', shift: 'Morning 6:00 AM – 2:00 PM', status: 'Scheduled', badge: 'badge-green' },
          { day: 'Thu, 26 Nov', shift: 'Morning 6:00 AM – 2:00 PM', status: 'Scheduled', badge: 'badge-green' },
          { day: 'Fri, 27 Nov', shift: 'Morning 6:00 AM – 2:00 PM', status: 'Scheduled', badge: 'badge-green' },
          { day: 'Sat, 28 Nov', shift: 'Second 2:00 PM – 10:00 PM', status: 'Scheduled', badge: 'badge-green' },
          { day: 'Sun, 29 Nov', shift: 'Weekly Off', status: 'Holiday', badge: 'badge-delayed' }
        ].map(s => `
          <div class="att-roster-item">
            <div>
              <strong style="color:var(--slate-800); font-size:0.8rem;">${s.day}</strong>
              <div style="font-size:0.7rem; color:var(--slate-500);">${s.shift}</div>
            </div>
            <span class="badge ${s.badge}">${s.status}</span>
          </div>
        `).join('')}
      </div>

      <!-- Recent Shift Punches Log -->
      <div style="padding:0 16px 20px;">
        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">Past Punch History</h4>
        ${sudha.shiftHistory.map(h => `
          <div style="display:flex; justify-content:space-between; align-items:center; background:white; padding:10px 12px; border-radius:8px; border:1px solid var(--slate-200); margin-bottom:6px; font-size:0.78rem;">
            <div>
              <strong>${h.day}</strong> · ${h.in} – ${h.out}
            </div>
            <span class="badge badge-valid">${h.hours}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  // 2.3 LEAVES TAB
  renderEmployeeLeaveTab(sudha) {
    return `
      <div style="padding:16px;">
        <div class="mobile-top-banner" style="margin:-16px -16px 16px -16px; border-radius:0 0 20px 20px;">
          <div style="font-size:0.75rem; opacity:0.85;">Leave Management</div>
          <h2 style="font-family:var(--font-heading); font-size:1.25rem; font-weight:800; margin:2px 0;">Leave Balances</h2>
          <div style="font-size:0.75rem; opacity:0.95;">12 Total Days Available in 2026</div>
        </div>

        <!-- 3 Balance Badges -->
        <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-bottom:16px;">
          <div style="background:white; border-radius:10px; padding:12px 8px; text-align:center; border:1px solid var(--slate-200); box-shadow:var(--shadow-xs);">
            <div style="font-size:1.4rem; font-weight:800; color:var(--color-green-dark);">4</div>
            <div style="font-size:0.68rem; color:var(--slate-500); font-weight:600;">Casual Leave</div>
          </div>
          <div style="background:white; border-radius:10px; padding:12px 8px; text-align:center; border:1px solid var(--slate-200); box-shadow:var(--shadow-xs);">
            <div style="font-size:1.4rem; font-weight:800; color:var(--color-green-dark);">5</div>
            <div style="font-size:0.68rem; color:var(--slate-500); font-weight:600;">Sick Leave</div>
          </div>
          <div style="background:white; border-radius:10px; padding:12px 8px; text-align:center; border:1px solid var(--slate-200); box-shadow:var(--shadow-xs);">
            <div style="font-size:1.4rem; font-weight:800; color:var(--color-green-dark);">3</div>
            <div style="font-size:0.68rem; color:var(--slate-500); font-weight:600;">Earned Leave</div>
          </div>
        </div>

        <!-- Interactive Apply Leave Form -->
        <div style="background:white; border-radius:14px; border:1px solid var(--slate-200); padding:16px; margin-bottom:16px; box-shadow:var(--shadow-xs);">
          <strong style="color:var(--color-green-dark); font-size:0.92rem; display:block; margin-bottom:10px;">Apply for Leave</strong>
          <form id="form-apply-leave">
            <div style="margin-bottom:10px;">
              <label style="font-size:0.72rem; font-weight:700; color:var(--slate-600); display:block; margin-bottom:3px;">Leave Type *</label>
              <select name="leaveType" style="width:100%; height:38px; border-radius:8px; border:1px solid var(--slate-300); padding:0 10px; font-size:0.8rem;" required>
                <option value="Casual Leave">Casual Leave (4 days available)</option>
                <option value="Sick Leave">Sick Leave (5 days available)</option>
                <option value="Earned Leave">Earned Leave (3 days available)</option>
              </select>
            </div>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
              <div>
                <label style="font-size:0.72rem; font-weight:700; color:var(--slate-600); display:block; margin-bottom:3px;">From Date *</label>
                <input type="date" name="fromDate" value="2026-11-28" style="width:100%; height:38px; border-radius:8px; border:1px solid var(--slate-300); padding:0 8px; font-size:0.8rem;" required>
              </div>
              <div>
                <label style="font-size:0.72rem; font-weight:700; color:var(--slate-600); display:block; margin-bottom:3px;">To Date *</label>
                <input type="date" name="toDate" value="2026-11-29" style="width:100%; height:38px; border-radius:8px; border:1px solid var(--slate-300); padding:0 8px; font-size:0.8rem;" required>
              </div>
            </div>
            <div style="margin-bottom:14px;">
              <label style="font-size:0.72rem; font-weight:700; color:var(--slate-600); display:block; margin-bottom:3px;">Reason for Absence *</label>
              <input type="text" name="reason" value="Family function in Vellore" style="width:100%; height:38px; border-radius:8px; border:1px solid var(--slate-300); padding:0 10px; font-size:0.8rem;" required>
            </div>
            <button type="submit" class="btn-mobile-checkin" style="margin-top:0; height:44px; font-size:0.88rem;">
              Submit Leave Application →
            </button>
          </form>
        </div>

        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">Recent Applications</h4>
        <div style="background:white; padding:12px 14px; border-radius:10px; border:1px solid var(--slate-200); font-size:0.78rem;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong>Casual Leave · 14 Oct</strong>
            <span class="badge badge-valid">Approved</span>
          </div>
          <div style="font-size:0.72rem; color:var(--slate-500); margin-top:2px;">Personal appointment · 1 Day (Supervisor: Radha S)</div>
        </div>
      </div>
    `;
  }

  // 2.4 REPORT TAB (Per User Requirement!)
  renderEmployeeReportTab(sudha) {
    return `
      <div class="report-screen-box">
        <!-- Report Header Banner -->
        <div class="report-summary-hero">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:0.68rem; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; color:#38BDF8;">
              MONTHLY ATTENDANCE STATEMENT
            </span>
            <span style="font-size:0.7rem; background:rgba(255,255,255,0.2); padding:3px 8px; border-radius:8px;">
              Nov 2026
            </span>
          </div>
          <div style="font-family:var(--font-heading); font-size:1.35rem; font-weight:800; margin:4px 0 2px;">
            100% Punctuality Rating 🌟
          </div>
          <div style="font-size:0.75rem; opacity:0.95;">
            Zero GPS violations · 26 shifts logged this month
          </div>
        </div>

        <!-- 4 Key Report Metric Cards -->
        <div class="report-metrics-grid">
          <div class="report-metric-card">
            <div class="val">${sudha.daysPresent} Days</div>
            <div class="lbl">Present This Month</div>
          </div>
          <div class="report-metric-card">
            <div class="val">208.5 hrs</div>
            <div class="lbl">Total Hours Logged</div>
          </div>
          <div class="report-metric-card">
            <div class="val">2.5 hrs</div>
            <div class="lbl">Approved Overtime</div>
          </div>
          <div class="report-metric-card">
            <div class="val" style="color:#00C49F;">0 Alerts</div>
            <div class="lbl">GPS Exceptions</div>
          </div>
        </div>

        <!-- Weekly Hours Breakdown -->
        <div style="background:white; border-radius:12px; border:1px solid var(--slate-200); padding:14px; margin-bottom:14px; box-shadow:var(--shadow-xs);">
          <strong style="font-size:0.84rem; color:var(--color-green-dark); display:block; margin-bottom:10px;">Weekly Hours Breakdown</strong>
          ${[
            { week: 'Week 45 (1–7 Nov)', hours: '48.0 hrs / 6 Shifts', pct: '100%' },
            { week: 'Week 46 (8–14 Nov)', hours: '48.0 hrs / 6 Shifts', pct: '100%' },
            { week: 'Week 47 (15–21 Nov)', hours: '48.5 hrs / 6 Shifts', pct: '100%' },
            { week: 'Week 48 (22–28 Nov)', hours: '64.0 hrs / In Progress', pct: '88%' }
          ].map(w => `
            <div style="margin-bottom:10px;">
              <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--slate-700); margin-bottom:3px;">
                <strong>${w.week}</strong>
                <span>${w.hours}</span>
              </div>
              <div style="background:var(--slate-100); border-radius:6px; height:6px; overflow:hidden;">
                <div style="background:var(--color-primary-green); height:100%; width:${w.pct}; border-radius:6px;"></div>
              </div>
            </div>
          `).join('')}
        </div>

        <!-- Export Buttons -->
        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:16px;">
          <button class="demo-pill-btn" style="background:var(--color-green-dark); color:white; width:100%; justify-content:center; padding:10px; border-radius:10px; font-weight:700;" onclick="app.showToast('📄 Downloaded November Attendance Statement (PDF)', 'success')">
            📄 Download Attendance Statement (PDF)
          </button>
          <button class="demo-pill-btn" style="background:white; color:var(--slate-700); border:1px solid var(--slate-300); width:100%; justify-content:center; padding:10px; border-radius:10px; font-weight:700;" onclick="app.showToast('📊 Exported Timesheet Data (Excel)', 'info')">
            📊 Export Timesheet (Excel)
          </button>
        </div>
      </div>
    `;
  }

  // 2.5 PROFILE TAB
  renderEmployeeProfileTab(sudha) {
    return `
      <div style="padding:16px;">
        <div class="mobile-top-banner" style="margin:-16px -16px 16px -16px; border-radius:0 0 20px 20px; text-align:center;">
          <div style="width:68px; height:68px; border-radius:50%; background:var(--color-lime); color:var(--color-green-darker); display:flex; align-items:center; justify-content:center; font-size:1.8rem; font-weight:900; margin:0 auto 8px; box-shadow:0 4px 12px rgba(0,0,0,0.25);">
            S
          </div>
          <h2 style="font-family:var(--font-heading); font-size:1.25rem; font-weight:800; margin:0;">Sudha R</h2>
          <div style="font-size:0.75rem; opacity:0.9;">Senior Staff · Grocery Section</div>
          <div style="font-size:0.7rem; color:#38BDF8; margin-top:2px; font-weight:700;">EMP-0412 • Permanent Staff</div>
        </div>

        <!-- Digital ID Card with Barcode -->
        <div style="background:white; border-radius:14px; border:1.5px solid var(--color-primary-green); padding:16px; margin-bottom:14px; box-shadow:var(--shadow-sm); position:relative; overflow:hidden;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <div style="display:flex; align-items:center; gap:6px;">
              <img src="assets/kvr-icon.png" alt="Geo" style="height:22px;">
              <strong style="font-size:0.85rem; color:var(--color-green-dark);">DIGITAL STAFF ID</strong>
            </div>
            <span class="badge badge-valid">● Active</span>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:0.75rem; color:var(--slate-700); margin-bottom:12px;">
            <div>Shop: <strong>Madithope Shop</strong></div>
            <div>Geofence: <strong>20 Meters</strong></div>
            <div>Shift: <strong>Morning 6–2</strong></div>
            <div>Joined: <strong>15 Jan 2024</strong></div>
          </div>

          <!-- Barcode simulation -->
          <div style="background:#F8FAFC; border:1px dashed var(--slate-300); padding:10px; border-radius:8px; text-align:center;">
            <div style="letter-spacing:4px; font-family:monospace; font-weight:700; color:var(--slate-800); font-size:0.85rem;">||| | |||| | ||| |||| |</div>
            <div style="font-size:0.65rem; color:var(--slate-400); margin-top:2px;">GEO-ID-EMP0412-2026</div>
          </div>
        </div>

        <!-- Contact & Supervisor Info -->
        <div style="background:white; border-radius:12px; border:1px solid var(--slate-200); padding:12px 14px; font-size:0.78rem; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--slate-100);">
            <span style="color:var(--slate-500);">Supervisor</span>
            <strong>Radha S (Electronics & Shifts)</strong>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--slate-100);">
            <span style="color:var(--slate-500);">Primary Counter</span>
            <strong>Billing Counter #3</strong>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0;">
            <span style="color:var(--slate-500);">Emergency Contact</span>
            <strong>R. Ramanathan (+91 94441 56789)</strong>
          </div>
        </div>

        <!-- Device & Settings -->
        <div style="background:white; border-radius:12px; border:1px solid var(--slate-200); padding:12px 14px; font-size:0.78rem;">
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--slate-100);">
            <span style="color:var(--slate-500);">Registered Device</span>
            <strong>iPhone 15 Pro (Bio-Link)</strong>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--slate-100);">
            <span style="color:var(--slate-500);">GPS Accuracy Status</span>
            <strong style="color:var(--color-primary-green);">High Precision (±7m)</strong>
          </div>
          <div style="display:flex; justify-content:space-between; padding:8px 0;">
            <span style="color:var(--slate-500);">App Version</span>
            <strong>KVR BEST v2.4.0</strong>
          </div>
        </div>
      </div>
    `;
  }

  // ========================================================================
  // 2.5 HR MANAGER MOBILE APPLICATION (Native Phone App for HR)
  // ========================================================================
  renderHRMobile() {
    const tab = this.currentHRTab || 'home';
    const pendingCount = this.hrApprovals.filter(a => a.status === 'Pending').length;

    return `
      <div class="mobile-app-layout">
        <!-- Top App Bar for HR Manager -->
        <div class="mobile-brand-bar">
          <div class="mobile-brand-logo-wrap">
            <img src="assets/kvr-icon.png" alt="KVR BEST" class="mobile-brand-icon">
            <div class="mobile-brand-name">
              <span class="brand-geo" style="color:var(--color-brand-navy);">KVR</span> 
              <span class="brand-att" style="color:var(--color-primary-cyan);">HR Ops</span>
            </div>
          </div>
          <div class="mobile-brand-actions">
            <span class="badge badge-valid" style="font-size:0.65rem;">Live</span>
            <div class="mobile-user-avatar" title="Priya S (HR Manager)">P</div>
          </div>
        </div>

        <!-- Scrollable Body -->
        <div class="mobile-app-body">
          ${tab === 'home' ? this.renderHRHomeTab(pendingCount) : ''}
          ${tab === 'staff' ? this.renderHRStaffTab() : ''}
          ${tab === 'approvals' ? this.renderHRApprovalsTab() : ''}
          ${tab === 'radar' ? this.renderHRRadarTab() : ''}
          ${tab === 'profile' ? this.renderHRProfileTab() : ''}
        </div>

        <!-- Fixed 5 Bottom Navigation Tabs for HR -->
        <nav class="mobile-bottom-nav">
          <button class="mobile-nav-tab ${tab === 'home' ? 'active' : ''}" data-hr-tab="home">
            <span class="tab-icon">🏠</span>
            <span class="tab-label">Overview</span>
          </button>
          <button class="mobile-nav-tab ${tab === 'staff' ? 'active' : ''}" data-hr-tab="staff">
            <span class="tab-icon">👥</span>
            <span class="tab-label">Staff</span>
          </button>
          <button class="mobile-nav-tab ${tab === 'approvals' ? 'active' : ''}" data-hr-tab="approvals" style="position:relative;">
            <span class="tab-icon">📋</span>
            <span class="tab-label">Approvals</span>
            ${pendingCount > 0 ? `<span style="position:absolute; top:2px; right:12px; background:var(--color-danger); color:white; font-size:0.6rem; font-weight:800; border-radius:10px; padding:1px 5px;">${pendingCount}</span>` : ''}
          </button>
          <button class="mobile-nav-tab ${tab === 'radar' ? 'active' : ''}" data-hr-tab="radar">
            <span class="tab-icon">📍</span>
            <span class="tab-label">Radar</span>
          </button>
          <button class="mobile-nav-tab ${tab === 'profile' ? 'active' : ''}" data-hr-tab="profile">
            <span class="tab-icon">👤</span>
            <span class="tab-label">Profile</span>
          </button>
        </nav>
      </div>
    `;
  }

  renderHRHomeTab(pendingCount) {
    return `
      <div class="mobile-top-banner">
        <div class="mobile-banner-user">
          <div>
            <div class="mobile-greeting">Welcome back,</div>
            <div class="mobile-username">Priya S</div>
          </div>
          <div style="font-size:0.75rem; background:rgba(255,255,255,0.18); padding:4px 10px; border-radius:12px; border:1px solid rgba(255,255,255,0.25);">
            HR LEAD
          </div>
        </div>
        <div style="font-size:0.76rem; opacity:0.92; margin-top:4px;">
          KVR BEST · Regional Workforce Operations & Attendance
        </div>
      </div>

      <!-- HR Personal Attendance Check-In & Check-Out Punch Card -->
      <div style="margin:12px 16px 14px; background:white; border:1.5px solid var(--slate-200); border-radius:16px; padding:14px; box-shadow:var(--shadow-sm);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:1.3rem;">⏱</span>
            <div>
              <strong style="font-size:0.86rem; color:var(--color-brand-navy);">My Attendance Punch</strong>
              <div style="font-size:0.7rem; color:var(--slate-500);">Priya S - Regional Corporate HQ</div>
            </div>
          </div>
          <span class="badge ${this.hrGpsState.isCheckedIn ? 'badge-valid' : 'badge-delayed'}">
            ${this.hrGpsState.isCheckedIn ? 'Checked In' : 'Pending Check-In'}
          </span>
        </div>

        <div style="background:var(--color-bg); border-radius:10px; padding:10px 12px; font-size:0.74rem; margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
            <span style="color:var(--slate-600);">Punch In Time:</span>
            <strong style="color:var(--color-brand-navy);">${this.hrGpsState.isCheckedIn ? this.hrGpsState.checkInTime : '—'}</strong>
          </div>
          <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
            <span style="color:var(--slate-600);">Active Shift Session:</span>
            <strong style="color:var(--color-brand-teal);">${this.hrGpsState.isCheckedIn ? this.hrGpsState.workingHours : '00h 00m'}</strong>
          </div>
          <div style="display:flex; justify-content:space-between;">
            <span style="color:var(--slate-600);">Geofence Status:</span>
            <span style="color:var(--color-accent-green); font-weight:700;">Within 12m of HQ (Verified GPS)</span>
          </div>
        </div>

        <button id="btn-hr-punch-toggle" class="${this.hrGpsState.isCheckedIn ? 'btn-mobile-checkout' : 'btn-mobile-checkin'}" style="margin-top:0;">
          ${this.hrGpsState.isCheckedIn ? 'PUNCH CHECK-OUT (02h 15m Active)' : 'PUNCH CHECK-IN (8:45 AM)'}
        </button>
      </div>

      <div class="mobile-stat-row" style="grid-template-columns: repeat(4, 1fr); padding: 12px 16px;">
        <div class="mobile-stat-box">
          <div class="mobile-stat-num" style="color:var(--color-brand-navy);">248</div>
          <div class="mobile-stat-label">Total Staff</div>
        </div>
        <div class="mobile-stat-box">
          <div class="mobile-stat-num" style="color:var(--color-accent-green);">231</div>
          <div class="mobile-stat-label">Present</div>
        </div>
        <div class="mobile-stat-box">
          <div class="mobile-stat-num" style="color:#F59E0B;">14</div>
          <div class="mobile-stat-label">On Leave</div>
        </div>
        <div class="mobile-stat-box">
          <div class="mobile-stat-num" style="color:var(--color-danger);">9</div>
          <div class="mobile-stat-label">GPS Alerts</div>
        </div>
      </div>

      ${pendingCount > 0 ? `
        <div style="margin:0 16px 14px; background:linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%); border:1px solid #FDBA74; border-radius:12px; padding:12px 14px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:1.1rem;">⚡</span>
              <div>
                <strong style="font-size:0.82rem; color:#9A3412;">Pending Approvals (${pendingCount})</strong>
                <div style="font-size:0.72rem; color:#C2410C;">Leave requests & geofence punch exceptions need review</div>
              </div>
            </div>
            <button class="demo-pill-btn" style="background:#EA580C; color:white; font-size:0.72rem; padding:4px 10px;" data-hr-tab="approvals">
              Review →
            </button>
          </div>
        </div>
      ` : ''}

      <div style="padding:0 16px 14px;">
        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">Store Attendance Status</h4>
        
        <div style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; margin-bottom:8px; box-shadow:var(--shadow-xs);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <strong style="font-size:0.82rem; color:var(--color-brand-navy);">📍 Madithope Supermarket</strong>
            <span class="badge badge-valid">18 / 19 Present (95%)</span>
          </div>
          <div style="font-size:0.72rem; color:var(--slate-500);">
            Morning to Second Shift · 1 Relief Staff Assigned
          </div>
          <div class="shift-progress-wrap" style="margin-top:6px;">
            <div class="shift-progress-fill" style="width: 95%;"></div>
          </div>
        </div>

        <div style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; margin-bottom:8px; box-shadow:var(--shadow-xs);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <strong style="font-size:0.82rem; color:var(--color-brand-navy);">📍 Puduppettai Branch</strong>
            <span class="badge badge-valid">24 / 25 Present (96%)</span>
          </div>
          <div style="font-size:0.72rem; color:var(--slate-500);">
            1 Staff on Official Travel (Ramesh K - Field Marketing)
          </div>
          <div class="shift-progress-wrap" style="margin-top:6px;">
            <div class="shift-progress-fill" style="width: 96%; background:var(--color-primary-cyan);"></div>
          </div>
        </div>

        <div style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; box-shadow:var(--shadow-xs);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <strong style="font-size:0.82rem; color:var(--color-brand-navy);">🏢 KVR Central Facility</strong>
            <span class="badge badge-valid">189 / 204 Present (92.6%)</span>
          </div>
          <div style="font-size:0.72rem; color:var(--slate-500);">
            12 Approved Leaves · 3 Late Arrivals Audited
          </div>
          <div class="shift-progress-wrap" style="margin-top:6px;">
            <div class="shift-progress-fill" style="width: 92.6%; background:var(--color-brand-teal);"></div>
          </div>
        </div>
      </div>

      <div style="padding:0 16px 14px;">
        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">HR Quick Shortcuts</h4>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <div data-hr-tab="staff" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer;">
            <div style="font-size:1.4rem;">👥</div>
            <strong style="font-size:0.82rem; color:var(--color-brand-navy); display:block; margin-top:4px;">Staff Directory</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">248 employees & roster</span>
          </div>

          <div data-hr-tab="approvals" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer;">
            <div style="font-size:1.4rem;">📋</div>
            <strong style="font-size:0.82rem; color:var(--color-brand-navy); display:block; margin-top:4px;">Leave Decisions</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">${pendingCount} requests waiting</span>
          </div>

          <div data-hr-tab="radar" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer;">
            <div style="font-size:1.4rem;">📍</div>
            <strong style="font-size:0.82rem; color:var(--color-brand-navy); display:block; margin-top:4px;">GPS Radar Map</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">20m shop geofences</span>
          </div>

          <div onclick="app.showToast('📄 Generating Comprehensive HR Timesheet Export...', 'success')" style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; cursor:pointer;">
            <div style="font-size:1.4rem;">📊</div>
            <strong style="font-size:0.82rem; color:var(--color-brand-navy); display:block; margin-top:4px;">Monthly Timesheet</strong>
            <span style="font-size:0.68rem; color:var(--slate-500);">Export PDF & Excel</span>
          </div>
        </div>
      </div>
    `;
  }

  renderHRStaffTab() {
    return `
      <div style="padding:16px;">
        <div class="mobile-top-banner" style="margin:-16px -16px 14px -16px; border-radius:0 0 20px 20px;">
          <div style="font-size:0.75rem; opacity:0.85;">Workforce Directory</div>
          <h2 style="font-family:var(--font-heading); font-size:1.25rem; font-weight:800; margin:2px 0;">Staff Directory</h2>
          <div style="font-size:0.75rem; opacity:0.95;">248 Registered Personnel across 2 Branches</div>
        </div>

        <div style="display:flex; gap:6px; overflow-x:auto; padding-bottom:8px; margin-bottom:12px;">
          <button class="badge badge-valid" style="font-size:0.72rem; padding:6px 12px; cursor:pointer;">All Staff (248)</button>
          <button class="badge" style="background:white; border:1px solid var(--slate-300); color:var(--slate-700); font-size:0.72rem; padding:6px 12px; cursor:pointer;">Madithope (19)</button>
          <button class="badge" style="background:white; border:1px solid var(--slate-300); color:var(--slate-700); font-size:0.72rem; padding:6px 12px; cursor:pointer;">Puduppettai (25)</button>
          <button class="badge" style="background:white; border:1px solid var(--slate-300); color:var(--slate-700); font-size:0.72rem; padding:6px 12px; cursor:pointer;">Field Marketing (8)</button>
        </div>

        ${[
          { name: 'Sudha R', id: 'EMP-0412', role: 'Grocery Billing Counter #3', shop: 'Madithope Shop', shift: 'Morning (6 AM - 2 PM)', status: 'Present (Inside 18m)', badge: 'badge-valid' },
          { name: 'Ramesh K', id: 'EMP-0198', role: 'Field Marketing Executive', shop: 'Puduppettai Site', shift: 'Field Route (9 AM - 6 PM)', status: 'Verified (14m GPS)', badge: 'badge-valid' },
          { name: 'Radha S', id: 'EMP-0034', role: 'Store Shift Supervisor', shop: 'Madithope Shop', shift: 'First Shift Lead', status: 'Present', badge: 'badge-valid' },
          { name: 'Anand M', id: 'EMP-0210', role: 'Cashier Counter #1', shop: 'Puduppettai Shop', shift: 'Second Shift', status: 'Sick Leave (Approved)', badge: 'badge-delayed' },
          { name: 'Senthil P', id: 'EMP-0302', role: 'Relief Staff (Replacement)', shop: 'Madithope Shop', shift: 'Electronics Section', status: 'Active Duty', badge: 'badge-green' }
        ].map(s => `
          <div style="background:white; border:1px solid var(--slate-200); border-radius:12px; padding:12px; margin-bottom:8px; box-shadow:var(--shadow-xs);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
              <div>
                <strong style="font-size:0.86rem; color:var(--color-brand-navy);">${s.name}</strong>
                <div style="font-size:0.72rem; color:var(--color-brand-slate); font-weight:600;">${s.id} · ${s.role}</div>
              </div>
              <span class="badge ${s.badge}" style="font-size:0.68rem;">${s.status}</span>
            </div>
            <div style="font-size:0.72rem; color:var(--slate-500); margin-top:6px; display:flex; justify-content:space-between;">
              <span>📍 ${s.shop}</span>
              <span>⏱ ${s.shift}</span>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderHRApprovalsTab() {
    return `
      <div style="padding:16px;">
        <div class="mobile-top-banner" style="margin:-16px -16px 14px -16px; border-radius:0 0 20px 20px;">
          <div style="font-size:0.75rem; opacity:0.85;">Approval Management</div>
          <h2 style="font-family:var(--font-heading); font-size:1.25rem; font-weight:800; margin:2px 0;">Pending Requests</h2>
          <div style="font-size:0.75rem; opacity:0.95;">Review leave requests & location exception punches</div>
        </div>

        ${this.hrApprovals.map(req => `
          <div class="hr-approval-item" id="${req.id}">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:6px;">
              <div>
                <strong style="font-size:0.86rem; color:var(--color-brand-navy);">${req.name}</strong>
                <div style="font-size:0.72rem; color:var(--slate-500);">${req.empId} · ${req.dept}</div>
              </div>
              <span class="badge ${req.status === 'Approved' ? 'badge-valid' : req.status === 'Rejected' ? 'badge-danger' : 'badge-delayed'}">
                ${req.status}
              </span>
            </div>

            <div style="background:var(--color-bg); padding:8px 10px; border-radius:8px; margin:8px 0; font-size:0.74rem;">
              <div><strong>Type:</strong> ${req.type}</div>
              <div><strong>Schedule:</strong> ${req.dates}</div>
              <div style="color:var(--slate-600); margin-top:2px;"><em>"${req.reason}"</em></div>
            </div>

            ${req.status === 'Pending' ? `
              <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px;">
                <button class="hr-action-btn-reject" data-hr-reject="${req.id}">
                  ✕ Reject
                </button>
                <button class="hr-action-btn-approve" data-hr-approve="${req.id}">
                  ✔ Approve
                </button>
              </div>
            ` : `
              <div style="font-size:0.7rem; color:var(--slate-500); text-align:right; margin-top:6px;">
                Decision recorded by Priya S (HR Lead)
              </div>
            `}
          </div>
        `).join('')}
      </div>
    `;
  }

  renderHRRadarTab() {
    return `
      <div style="padding:16px;">
        <div class="mobile-top-banner" style="margin:-16px -16px 14px -16px; border-radius:0 0 20px 20px;">
          <div style="font-size:0.75rem; opacity:0.85;">Geofence Monitoring</div>
          <h2 style="font-family:var(--font-heading); font-size:1.25rem; font-weight:800; margin:2px 0;">Store Radar & Exceptions</h2>
          <div style="font-size:0.75rem; opacity:0.95;">20-Meter Perimeter Audit across All Stores</div>
        </div>

        <div class="radar-map-sim" style="height:210px; margin-bottom:14px;">
          <div class="map-street-label" style="top:10px; left:12px;">Madithope Branch (19 Staff)</div>
          <div class="map-street-label" style="bottom:10px; right:12px;">Puduppettai (25 Staff)</div>
          
          <div class="radar-sweep"></div>
          
          <div class="geofence-circle-svg" style="width:140px; height:140px;">
            <div class="shop-center-pin" title="Madithope Store">🏬</div>
          </div>
          <div class="user-pulse-pin" style="top:44%; left:52%;" title="Sudha Current Position (18m)"></div>
        </div>

        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">Recent Geofence Audit Logs</h4>
        ${[
          { time: '6:02 AM', staff: 'Sudha R (Grocery)', loc: 'Madithope Shop', result: 'Check-In Accepted (18m)', badge: 'badge-valid' },
          { time: '8:45 AM', staff: 'Karthik S (Stock)', loc: 'Puduppettai Shop', result: 'Check-In Accepted (9m)', badge: 'badge-valid' },
          { time: '9:12 AM', staff: 'Device #401', loc: 'Puduppettai Road', result: 'Blocked: 2.4 km Away', badge: 'badge-danger' },
          { time: '9:30 AM', staff: 'Ramesh K (Marketing)', loc: 'Client Site Bus Stand', result: 'Field Visit Verified (14m)', badge: 'badge-valid' }
        ].map(l => `
          <div style="display:flex; justify-content:space-between; align-items:center; background:white; padding:10px 12px; border-radius:8px; border:1px solid var(--slate-200); margin-bottom:6px; font-size:0.74rem;">
            <div>
              <strong>${l.staff}</strong>
              <div style="color:var(--slate-500); font-size:0.7rem;">${l.time} · ${l.loc}</div>
            </div>
            <span class="badge ${l.badge}">${l.result}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderHRProfileTab() {
    return `
      <div style="padding:16px;">
        <div class="mobile-top-banner" style="margin:-16px -16px 14px -16px; border-radius:0 0 20px 20px;">
          <div style="font-size:0.75rem; opacity:0.85;">HR Manager Profile</div>
          <h2 style="font-family:var(--font-heading); font-size:1.25rem; font-weight:800; margin:2px 0;">Priya S</h2>
          <div style="font-size:0.75rem; opacity:0.95;">Senior HR Operations Lead · KVR BEST</div>
        </div>

        <div style="background:white; border-radius:12px; border:1px solid var(--slate-200); padding:16px; margin-bottom:14px; box-shadow:var(--shadow-xs);">
          <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
            <div style="width:50px; height:50px; border-radius:50%; background:var(--color-navy-gradient); color:white; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:1.2rem;">P</div>
            <div>
              <strong style="font-size:0.95rem; color:var(--color-brand-navy);">Priya Sundaram</strong>
              <div style="font-size:0.74rem; color:var(--color-brand-slate);">HR-ID: KVR-HR-0012</div>
              <div style="font-size:0.72rem; color:var(--color-accent-green); font-weight:700;">● Active HR Administrator</div>
            </div>
          </div>

          <div style="font-size:0.76rem; border-top:1px solid var(--slate-200); padding-top:10px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
              <span style="color:var(--slate-500);">Organization:</span>
              <strong>KVR BEST - THE IFMS COMPANY</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
              <span style="color:var(--slate-500);">Assigned Region:</span>
              <strong>Regional Operations (HQ)</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
              <span style="color:var(--slate-500);">Staff Managed:</span>
              <strong>248 Employees (2 Branches)</strong>
            </div>
            <div style="display:flex; justify-content:space-between;">
              <span style="color:var(--slate-500);">Approval Authority:</span>
              <strong style="color:var(--color-accent-green);">Tier-1 Leave & Exceptions</strong>
            </div>
          </div>
        </div>

        <button onclick="app.returnToGateway()" style="width:100%; padding:12px; border-radius:10px; background:var(--slate-100); border:1px solid var(--slate-300); color:var(--slate-700); font-weight:700; font-size:0.82rem; cursor:pointer;">
          ← Switch Role in Gateway
        </button>
      </div>
    `;
  }

  handleHRDecision(id, decision) {
    const item = this.hrApprovals.find(a => a.id === id);
    if (item) {
      item.status = decision;
      this.render();
      this.showToast(`${item.type} for ${item.name} has been ${decision.toLowerCase()}!`, decision === 'Approved' ? 'success' : 'warning');
    }
  }

  // ========================================================================
  // 3. SUPERVISOR APP (Proposal Page 5: Shifts & Leave)
  // ========================================================================
  renderSupervisorMobile() {
    const isLeaveTab = this.currentSupervisorTab === 'leave';

    return `
      <div class="mobile-app-layout">
        <!-- Fixed Top Brand Header Bar with KVR BEST Logo -->
        <div class="mobile-brand-bar">
          <div class="mobile-brand-logo-wrap">
            <img src="assets/kvr-icon.png" alt="KVR BEST" class="mobile-brand-icon">
            <div class="mobile-brand-name"><span class="brand-geo" style="color:var(--color-brand-navy);">KVR</span> <span class="brand-att" style="color:var(--color-primary-cyan);">Supervisor</span></div>
          </div>
          <div class="mobile-brand-actions">
            <span class="badge badge-valid" style="font-size:0.65rem;">Madithope & Puduppettai</span>
          </div>
        </div>

        <div class="mobile-app-body">
          <div class="mobile-top-banner" style="padding-bottom:14px;">
            <div style="font-size:0.75rem; opacity:0.85;">Supervisor Portal · Radha S</div>
            <h2 style="font-family:var(--font-heading); font-size:1.2rem; font-weight:800; margin:2px 0;">
              ${isLeaveTab ? 'Leave Approvals & Relief Cover' : 'Weekly Roster · Week 48'}
            </h2>
            <div style="font-size:0.75rem; opacity:0.95;">Madithope & Puduppettai Teams (20 Staff)</div>
          </div>

          <!-- Supervisor Personal Attendance Check-In & Check-Out Punch Card -->
          <div style="margin:12px 16px 14px; background:white; border:1.5px solid var(--slate-200); border-radius:16px; padding:14px; box-shadow:var(--shadow-sm);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <span style="font-size:1.3rem;">📍</span>
                <div>
                  <strong style="font-size:0.86rem; color:var(--color-brand-navy);">Supervisor Attendance Punch</strong>
                  <div style="font-size:0.7rem; color:var(--slate-500);">Radha S - Madithope Store Lead</div>
                </div>
              </div>
              <span class="badge ${this.supervisorGpsState.isCheckedIn ? 'badge-valid' : 'badge-delayed'}">
                ${this.supervisorGpsState.isCheckedIn ? 'Checked In' : 'Pending Check-In'}
              </span>
            </div>

            <div style="background:var(--color-bg); border-radius:10px; padding:10px 12px; font-size:0.74rem; margin-bottom:10px;">
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:var(--slate-600);">Assigned Shift:</span>
                <strong style="color:var(--color-brand-navy);">First Shift Lead (6:00 AM - 2:00 PM)</strong>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:var(--slate-600);">Punch In Time:</span>
                <strong style="color:var(--color-brand-navy);">${this.supervisorGpsState.isCheckedIn ? this.supervisorGpsState.checkInTime : '—'}</strong>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:var(--slate-600);">Store Shift Elapsed:</span>
                <strong style="color:var(--color-brand-teal);">${this.supervisorGpsState.isCheckedIn ? this.supervisorGpsState.workingHours : '00h 00m'}</strong>
              </div>
              <div style="display:flex; justify-content:space-between;">
                <span style="color:var(--slate-600);">Geofence Status:</span>
                <span style="color:var(--color-accent-green); font-weight:700;">Within 10m of Madithope Store</span>
              </div>
            </div>

            <button id="btn-supervisor-punch-toggle" class="${this.supervisorGpsState.isCheckedIn ? 'btn-mobile-checkout' : 'btn-mobile-checkin'}" style="margin-top:0;">
              ${this.supervisorGpsState.isCheckedIn ? 'PUNCH CHECK-OUT (05h 05m Active)' : 'PUNCH CHECK-IN (5:55 AM)'}
            </button>
          </div>

          ${isLeaveTab ? this.renderSupervisorLeaveView() : this.renderSupervisorRosterView()}
        </div>

        <!-- Fixed Bottom Nav (Home | Shifts | Leave | Team) -->
        <nav class="mobile-bottom-nav">
          <button class="mobile-nav-tab ${this.currentSupervisorTab === 'home' ? 'active' : ''}" data-mobile-tab="home">
            <span class="tab-icon">🏠</span>
            <span class="tab-label">Home</span>
          </button>
          <button class="mobile-nav-tab ${this.currentSupervisorTab === 'shifts' ? 'active' : ''}" data-mobile-tab="shifts">
            <span class="tab-icon">⏰</span>
            <span class="tab-label">Shifts</span>
          </button>
          <button class="mobile-nav-tab ${this.currentSupervisorTab === 'leave' ? 'active' : ''}" data-mobile-tab="leave">
            <span class="tab-icon">🌴</span>
            <span class="tab-label">Leaves</span>
          </button>
          <button class="mobile-nav-tab ${this.currentSupervisorTab === 'team' ? 'active' : ''}" data-mobile-tab="team">
            <span class="tab-icon">👥</span>
            <span class="tab-label">Team</span>
          </button>
        </nav>
      </div>
    `;
  }

  renderSupervisorRosterView() {
    return `
      <!-- Shift Selector Tabs (Morning 6-2, Second 2-10, Night 10-6) -->
      <div style="display:flex; gap:6px; padding:12px 16px 8px; overflow-x:auto;">
        <span class="badge" style="background:#007A87; color:white; padding:6px 12px;">Morning 6–2</span>
        <span class="badge" style="background:var(--color-green-dark); color:white; padding:6px 12px;">Second 2–10</span>
        <span class="badge" style="background:#0284C7; color:white; padding:6px 12px;">Night 10–6</span>
      </div>

      <!-- Bulk Shift Action Banner (Proposal Page 5: "Bulk change: 18 selected → Second") -->
      <div style="margin:8px 16px 12px; background:#ECFDF5; border:1px solid var(--color-primary-green); border-radius:10px; padding:12px; display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div style="font-size:0.8rem; font-weight:700; color:var(--color-green-dark);">Bulk Shift Re-Allocation</div>
          <div style="font-size:0.72rem; color:var(--slate-600);">Select all 20 · Exclude 2 · Move 18 in one tap</div>
        </div>
        <button id="btn-apply-bulk-shift" class="demo-pill-btn" style="background:var(--color-primary-green); color:white; padding:8px 12px;">
          ${this.bulkShiftApplied ? 'Revert 18' : 'Move 18 → Second'}
        </button>
      </div>

      <!-- Roster List (Sudha, Radha, Guna, Employee X, Employee Y) -->
      <div style="padding:0 16px 20px;">
        ${this.data.weeklySchedule.roster.map(r => `
          <div class="supervisor-roster-item">
            <div style="display:flex; align-items:center; gap:10px;">
              <input type="checkbox" ${r.selected ? 'checked' : ''} style="accent-color:var(--color-primary-green); width:16px; height:16px;">
              <div>
                <strong style="color:var(--color-green-dark); font-size:0.88rem;">${r.name}</strong>
                <div style="font-size:0.72rem; color:var(--slate-500);">${r.section}</div>
              </div>
            </div>
            <span class="supervisor-shift-badge ${r.currentShift.includes('Morning') ? 'morning' : 'second'}">
              ${r.currentShift.split(' ')[0]}
            </span>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderSupervisorLeaveView() {
    return `
      <!-- REPLACEMENT NEEDED Banner (Proposal Page 5: Radha · 28 Nov) -->
      <div style="margin:12px 16px; background:#FFF7ED; border:1.5px solid #FF6D00; border-radius:12px; padding:14px;">
        <div style="display:flex; align-items:center; gap:6px; font-size:0.68rem; font-weight:800; color:#C2410C; text-transform:uppercase;">
          <span>⚠️</span> REPLACEMENT NEEDED
        </div>
        <div style="font-family:var(--font-heading); font-size:1rem; font-weight:800; color:#7C2D12; margin:2px 0;">
          Radha · 28 Nov (Electronics Section)
        </div>
        <div style="font-size:0.75rem; color:#9A3412; margin-bottom:10px;">
          Approved leave gap. Assign a temporary relief staff from available pool.
        </div>
        <button class="demo-pill-btn" style="background:#FF6D00; color:white; width:100%; justify-content:center; padding:8px 14px;" data-open-temp-modal>
          Assign Temporary Employee →
        </button>
      </div>

      <!-- Leave Requests Queue (Radha, Guna, Sudha) -->
      <div style="padding:0 16px 20px;">
        <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">Pending Approval Requests</h4>
        ${this.data.leaveRequests.map(l => `
          <div style="background:white; border:1px solid var(--slate-200); border-radius:10px; padding:12px 14px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
            <div>
              <strong style="color:var(--color-green-dark); font-size:0.88rem;">${l.employeeName}</strong>
              <div style="font-size:0.75rem; color:var(--slate-600);">${l.dates} · ${l.reason}</div>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="demo-pill-btn" style="background:#007A87; color:white; width:30px; height:30px; justify-content:center;" data-approve-leave="${l.id}">✔</button>
              <button class="demo-pill-btn" style="background:#DC2626; color:white; width:30px; height:30px; justify-content:center;" data-reject-leave="${l.id}">✕</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ========================================================================
  // 4. MARKETING EXECUTIVE APP - RAMESH (Proposal Page 6)
  // ========================================================================
  renderMarketingMobile() {
    const visits = this.data.marketingSchedule.visits;

    return `
      <div class="mobile-app-layout">
        <!-- Fixed Top Brand Header Bar with KVR BEST Logo -->
        <div class="mobile-brand-bar">
          <div class="mobile-brand-logo-wrap">
            <img src="assets/kvr-icon.png" alt="KVR BEST" class="mobile-brand-icon">
            <div class="mobile-brand-name"><span class="brand-geo" style="color:var(--color-brand-navy);">KVR</span> <span class="brand-att" style="color:var(--color-primary-cyan);">Field App</span></div>
          </div>
          <div class="mobile-brand-actions">
            <span class="badge badge-valid" style="font-size:0.65rem;">Field Route Active</span>
          </div>
        </div>

        <div class="mobile-app-body">
          <!-- Header -->
          <div class="mobile-top-banner" style="padding-bottom:14px;">
            <div style="font-size:0.75rem; opacity:0.85;">Marketing Executive · Ramesh</div>
            <h2 style="font-family:var(--font-heading); font-size:1.2rem; font-weight:800; margin:2px 0;">
              Today's Shop Visits
            </h2>
            <div style="font-size:0.75rem; opacity:0.95;">3 Scheduled Shop Locations</div>
          </div>

          <!-- Travel Buffer Card (Proposal Page 6: "20 min: Est. travel 10 min · due by 11:30") -->
          <div class="travel-buffer-box">
            <div style="font-size:0.68rem; font-weight:800; letter-spacing:0.05em; text-transform:uppercase; color:#38BDF8;">
              TRAVEL BUFFER STATUS
            </div>
            <div style="font-family:var(--font-heading); font-size:1.8rem; font-weight:800; line-height:1.1; margin:4px 0;">
              20 min
            </div>
            <div style="font-size:0.75rem; opacity:0.95;">
              Est. travel 10 min · due by 11:30 at <strong>New Bus Stand Shop</strong>
            </div>
          </div>

          <!-- Check-in At Shop CTA Button -->
          <div style="padding:0 16px 12px;">
            ${visits[1].checkIn ? `
              <button id="btn-marketing-checkout" class="btn-mobile-checkout" style="margin-top:0;">
                CHECK-OUT + MANDATORY REMARKS
              </button>
            ` : `
              <button id="btn-marketing-checkin" class="btn-mobile-checkin" style="margin-top:0;">
                ✔ CHECK-IN AT SHOP (14m GPS Geotag)
              </button>
            `}
          </div>

          <!-- Visits Route List (Madithope -> New Bus Stand -> Puduppettai) -->
          <div style="padding:0 16px 20px;">
            <h4 style="font-size:0.82rem; font-weight:700; color:var(--slate-700); margin-bottom:8px;">Today's Visit Route</h4>
            ${visits.map(v => `
              <div class="marketing-visit-card ${v.status.toLowerCase()}">
                <div>
                  <strong style="color:var(--color-green-dark); font-size:0.88rem;">${v.shopName}</strong>
                  <div style="font-size:0.75rem; color:var(--slate-500);">${v.timing}</div>
                  ${v.remarks ? `<div style="font-size:0.7rem; color:var(--slate-600); margin-top:2px;">"${v.remarks}"</div>` : ''}
                </div>
                <span class="badge ${v.status === 'Done' ? 'badge-valid' : v.status === 'Next' ? 'badge-delayed' : 'badge-green'}">
                  ${v.status}
                </span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Fixed Bottom Nav (Plan | Visit | History | Me) -->
        <nav class="mobile-bottom-nav">
          <button class="mobile-nav-tab" data-mobile-tab="plan">
            <span class="tab-icon">📅</span>
            <span class="tab-label">Plan</span>
          </button>
          <button class="mobile-nav-tab active" data-mobile-tab="visit">
            <span class="tab-icon">📍</span>
            <span class="tab-label">Visit</span>
          </button>
          <button class="mobile-nav-tab" data-mobile-tab="history">
            <span class="tab-icon">📜</span>
            <span class="tab-label">History</span>
          </button>
          <button class="mobile-nav-tab" data-mobile-tab="me">
            <span class="tab-icon">👤</span>
            <span class="tab-label">Me</span>
          </button>
        </nav>
      </div>
    `;
  }

  // ========================================================================
  // CHART INITIALIZERS
  // ========================================================================
  initAdminCharts() {
    setTimeout(() => {
      if (typeof Chart === 'undefined') return;

      // Shop workforce chart
      const ctxShops = document.getElementById('chart-admin-shops');
      if (ctxShops) {
        new Chart(ctxShops, {
          type: 'bar',
          data: {
            labels: ['Madithope (112)', 'Puduppettai (74)', 'New Bus Stand (62)'],
            datasets: [{
              label: 'Present Staff',
              data: [106, 68, 57],
              backgroundColor: ['#00A3E0', '#007A87', '#0A2540'],
              borderRadius: 6
            }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
      }

      // Shift distribution chart
      const ctxShifts = document.getElementById('chart-admin-shifts');
      if (ctxShifts) {
        new Chart(ctxShifts, {
          type: 'doughnut',
          data: {
            labels: ['Morning 6–2 (165)', 'Second 2–10 (68)', 'Night 10–6 (15)'],
            datasets: [{
              data: [165, 68, 15],
              backgroundColor: ['#00A3E0', '#0A2540', '#00C49F'],
              borderWidth: 0
            }]
          },
          options: { responsive: true, maintainAspectRatio: false, cutout: '65%' }
        });
      }
    }, 100);
  }
}

// Instantiate on load
window.addEventListener('DOMContentLoaded', () => {
  window.app = new WorkforceApp();
});
