# -*- coding: utf-8 -*-
import os

app_path = r'c:\Users\Naveen S\OneDrive\Desktop\Aroganam\Att\js\app.js'
with open(app_path, 'r', encoding='utf-8') as f:
    text = f.read()

# 1. Update Constructor
old_constructor = "    this.hrApprovals = ["
new_constructor = (
    "    // Interactive HR Personal Attendance & Punch State (Priya S)\n"
    "    this.hrGpsState = {\n"
    "      location: 'Regional Corporate HQ',\n"
    "      isInsideGeofence: true,\n"
    "      distanceMeters: 12,\n"
    "      accuracyMeters: 5,\n"
    "      isCheckedIn: true,\n"
    "      checkInTime: '8:45 AM',\n"
    "      checkOutTime: null,\n"
    "      workingHours: '02h 15m'\n"
    "    };\n\n"
    "    // Interactive Supervisor Personal Attendance & Punch State (Radha S)\n"
    "    this.supervisorGpsState = {\n"
    "      location: 'Madithope Supermarket',\n"
    "      isInsideGeofence: true,\n"
    "      distanceMeters: 10,\n"
    "      accuracyMeters: 6,\n"
    "      isCheckedIn: true,\n"
    "      checkInTime: '5:55 AM',\n"
    "      checkOutTime: null,\n"
    "      workingHours: '05h 05m'\n"
    "    };\n\n"
    "    this.hrApprovals = ["
)

text = text.replace(old_constructor, new_constructor, 1)

# 2. Add click handlers in setupEventListeners
old_events = "      // Employee Punch Action (Sudha)\n      const punchBtn = target.closest('#btn-employee-punch-toggle');"
new_events = (
    "      // HR Punch Action (Priya)\n"
    "      const hrPunchBtn = target.closest('#btn-hr-punch-toggle');\n"
    "      if (hrPunchBtn) {\n"
    "        this.toggleHRPunch();\n"
    "        return;\n"
    "      }\n\n"
    "      // Supervisor Punch Action (Radha)\n"
    "      const supPunchBtn = target.closest('#btn-supervisor-punch-toggle');\n"
    "      if (supPunchBtn) {\n"
    "        this.toggleSupervisorPunch();\n"
    "        return;\n"
    "      }\n\n"
    "      // Employee Punch Action (Sudha)\n"
    "      const punchBtn = target.closest('#btn-employee-punch-toggle');"
)

text = text.replace(old_events, new_events, 1)

# 3. Add toggle methods
old_punch_method = "  toggleEmployeePunch() {"
new_punch_methods = (
    "  toggleHRPunch() {\n"
    "    if (!this.employeeGpsState.isInsideAssignedShop) {\n"
    "      this.showToast('CHECK-IN BLOCKED: Outside authorized HQ geofence perimeter.', 'error');\n"
    "      return;\n"
    "    }\n"
    "    if (!this.hrGpsState.isCheckedIn) {\n"
    "      this.hrGpsState.isCheckedIn = true;\n"
    "      this.hrGpsState.checkInTime = '8:45 AM';\n"
    "      this.showToast('CHECK-IN RECORDED: 8:45 AM at Regional Corporate HQ (GPS Verified 12m)', 'success');\n"
    "    } else {\n"
    "      this.hrGpsState.isCheckedIn = false;\n"
    "      this.hrGpsState.checkOutTime = '5:30 PM';\n"
    "      this.showToast('CHECK-OUT RECORDED: 5:30 PM. Active session concluded.', 'info');\n"
    "    }\n"
    "    this.render();\n"
    "  }\n\n"
    "  toggleSupervisorPunch() {\n"
    "    if (!this.employeeGpsState.isInsideAssignedShop) {\n"
    "      this.showToast('CHECK-IN BLOCKED: Outside Madithope store perimeter.', 'error');\n"
    "      return;\n"
    "    }\n"
    "    if (!this.supervisorGpsState.isCheckedIn) {\n"
    "      this.supervisorGpsState.isCheckedIn = true;\n"
    "      this.supervisorGpsState.checkInTime = '5:55 AM';\n"
    "      this.showToast('SUPERVISOR CHECK-IN RECORDED: 5:55 AM at Madithope Store (Store Opening Logged)', 'success');\n"
    "    } else {\n"
    "      this.supervisorGpsState.isCheckedIn = false;\n"
    "      this.supervisorGpsState.checkOutTime = '2:10 PM';\n"
    "      this.showToast('SUPERVISOR CHECK-OUT RECORDED: 2:10 PM. Handover to 2nd shift completed.', 'info');\n"
    "    }\n"
    "    this.render();\n"
    "  }\n\n"
    "  toggleEmployeePunch() {"
)

text = text.replace(old_punch_method, new_punch_methods, 1)

# 4. Insert punch card in renderHRHomeTab
pos_hr_home = text.find('renderHRHomeTab(pendingCount) {')
pos_hr_banner_end = text.find('</div>\n      </div>', pos_hr_home) + len('</div>\n      </div>')

hr_punch_card_html = (
    "\n\n      <!-- HR Personal Attendance Check-In & Check-Out Punch Card -->\n"
    "      <div style=\"margin:12px 16px 14px; background:white; border:1.5px solid var(--slate-200); border-radius:16px; padding:14px; box-shadow:var(--shadow-sm);\">\n"
    "        <div style=\"display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;\">\n"
    "          <div style=\"display:flex; align-items:center; gap:8px;\">\n"
    "            <span style=\"font-size:1.3rem;\">⏱</span>\n"
    "            <div>\n"
    "              <strong style=\"font-size:0.86rem; color:var(--color-brand-navy);\">My Attendance Punch</strong>\n"
    "              <div style=\"font-size:0.7rem; color:var(--slate-500);\">Priya S - Regional Corporate HQ</div>\n"
    "            </div>\n"
    "          </div>\n"
    "          <span class=\"badge ${this.hrGpsState.isCheckedIn ? 'badge-valid' : 'badge-delayed'}\">\n"
    "            ${this.hrGpsState.isCheckedIn ? 'Checked In' : 'Pending Check-In'}\n"
    "          </span>\n"
    "        </div>\n\n"
    "        <div style=\"background:var(--color-bg); border-radius:10px; padding:10px 12px; font-size:0.74rem; margin-bottom:10px;\">\n"
    "          <div style=\"display:flex; justify-content:space-between; margin-bottom:4px;\">\n"
    "            <span style=\"color:var(--slate-600);\">Punch In Time:</span>\n"
    "            <strong style=\"color:var(--color-brand-navy);\">${this.hrGpsState.isCheckedIn ? this.hrGpsState.checkInTime : '—'}</strong>\n"
    "          </div>\n"
    "          <div style=\"display:flex; justify-content:space-between; margin-bottom:4px;\">\n"
    "            <span style=\"color:var(--slate-600);\">Active Shift Session:</span>\n"
    "            <strong style=\"color:var(--color-brand-teal);\">${this.hrGpsState.isCheckedIn ? this.hrGpsState.workingHours : '00h 00m'}</strong>\n"
    "          </div>\n"
    "          <div style=\"display:flex; justify-content:space-between;\">\n"
    "            <span style=\"color:var(--slate-600);\">Geofence Status:</span>\n"
    "            <span style=\"color:var(--color-accent-green); font-weight:700;\">Within 12m of HQ (Verified GPS)</span>\n"
    "          </div>\n"
    "        </div>\n\n"
    "        <button id=\"btn-hr-punch-toggle\" class=\"${this.hrGpsState.isCheckedIn ? 'btn-mobile-checkout' : 'btn-mobile-checkin'}\" style=\"margin-top:0;\">\n"
    "          ${this.hrGpsState.isCheckedIn ? 'PUNCH CHECK-OUT (02h 15m Active)' : 'PUNCH CHECK-IN (8:45 AM)'}\n"
    "        </button>\n"
    "      </div>"
)

text = text[:pos_hr_banner_end] + hr_punch_card_html + text[pos_hr_banner_end:]

# 5. Insert punch card in renderSupervisorMobile
pos_sup_banner = text.find('renderSupervisorMobile() {')
pos_sup_banner_end = text.find('</div>\n          </div>', pos_sup_banner) + len('</div>\n          </div>')

sup_punch_card_html = (
    "\n\n          <!-- Supervisor Personal Attendance Check-In & Check-Out Punch Card -->\n"
    "          <div style=\"margin:12px 16px 12px; background:white; border:1.5px solid var(--slate-200); border-radius:16px; padding:14px; box-shadow:var(--shadow-sm);\">\n"
    "            <div style=\"display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;\">\n"
    "              <div style=\"display:flex; align-items:center; gap:8px;\">\n"
    "                <span style=\"font-size:1.3rem;\">📍</span>\n"
    "                <div>\n"
    "                  <strong style=\"font-size:0.86rem; color:var(--color-brand-navy);\">Supervisor Attendance Punch</strong>\n"
    "                  <div style=\"font-size:0.7rem; color:var(--slate-500);\">Radha S - Madithope Store Lead</div>\n"
    "                </div>\n"
    "              </div>\n"
    "              <span class=\"badge ${this.supervisorGpsState.isCheckedIn ? 'badge-valid' : 'badge-delayed'}\">\n"
    "                ${this.supervisorGpsState.isCheckedIn ? 'Checked In' : 'Pending Check-In'}\n"
    "              </span>\n"
    "            </div>\n\n"
    "            <div style=\"background:var(--color-bg); border-radius:10px; padding:10px 12px; font-size:0.74rem; margin-bottom:10px;\">\n"
    "              <div style=\"display:flex; justify-content:space-between; margin-bottom:4px;\">\n"
    "                <span style=\"color:var(--slate-600);\"><Assigned Shift:</span>\n"
    "                <strong style=\"color:var(--color-brand-navy);\">First Shift Lead (6:00 AM - 2:00 PM)</strong>\n"
    "              </div>\n"
    "              <div style=\"display:flex; justify-content:space-between; margin-bottom:4px;\">\n"
    "                <span style=\"color:var(--slate-600);\">Punch In Time:</span>\n"
    "                <strong style=\"color:var(--color-brand-navy);\">${this.supervisorGpsState.isCheckedIn ? this.supervisorGpsState.checkInTime : '—'}</strong>\n"
    "              </div>\n"
    "              <div style=\"display:flex; justify-content:space-between; margin-bottom:4px;\">\n"
    "                <span style=\"color:var(--slate-600);\">Store Shift Elapsed:</span>\n"
    "                <strong style=\"color:var(--color-brand-teal);\">${this.supervisorGpsState.isCheckedIn ? this.supervisorGpsState.workingHours : '00h 00m'}</strong>\n"
    "              </div>\n"
    "              <div style=\"display:flex; justify-content:space-between;\">\n"
    "                <span style=\"color:var(--slate-600);\">Geofence Status:</span>\n"
    "                <span style=\"color:var(--color-accent-green); font-weight:700;\">Within 10m of Madithope Store</span>\n"
    "              </div>\n"
    "            </div>\n\n"
    "            <button id=\"btn-supervisor-punch-toggle\" class=\"${this.supervisorGpsState.isCheckedIn ? 'btn-mobile-checkout' : 'btn-mobile-checkin'}\" style=\"margin-top:0;\">\n"
    "              ${this.supervisorGpsState.isCheckedIn ? 'PUNCH CHECK-OUT (05h 05m Active)' : 'PUNCH CHECK-IN (5:55 AM)'}\n"
    "            </button>\n"
    "          </div>"
)

text = text[:pos_sup_banner_end] + sup_punch_card_html + text[pos_sup_banner_end:]

with open(app_path, 'w', encoding='utf-8') as f:
    f.write(text)

print('Added Check-In & Check-Out to HR and Supervisor successfully!')
