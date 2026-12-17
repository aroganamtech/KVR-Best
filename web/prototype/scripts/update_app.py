import os

app_path = r'c:\Users\Naveen S\OneDrive\Desktop\Aroganam\Att\js\app.js'
with open(app_path, 'r', encoding='utf-8') as f:
    text = f.read()

target = '  // ========================================================================\n  // 3. SUPERVISOR APP (Proposal Page 5: Shifts & Leave)\n  // ========================================================================'

hr_code = '''  // ========================================================================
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

'''

if target in text:
    text = text.replace(target, hr_code + target, 1)
    with open(app_path, 'w', encoding='utf-8') as f:
        f.write(text)
    print('Inserted HR Mobile methods successfully!')
else:
    print('Target string not found')
