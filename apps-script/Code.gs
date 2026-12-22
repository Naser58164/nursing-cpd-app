/**
 * Nursing CPD Portal - Google Apps Script Backend
 * Deploy this as a Web App to create your API endpoint
 */

// Handle GET requests
function doGet(e) {
  var action = e.parameter.action;

  try {
    switch(action) {
      case 'login':
        return login(e.parameter.staffId);
      case 'getUpcomingEvents':
        return getUpcomingEvents();
      case 'getDashboardData':
        return getDashboardData(e.parameter.year, e.parameter.department, e.parameter.unit);
      case 'getDepartmentSummary':
        return getDepartmentSummary(e.parameter.year, e.parameter.positions, e.parameter.department, e.parameter.unit);
      case 'getCourseCompliance':
        return getCourseCompliance(e.parameter.course, e.parameter.yearFrom, e.parameter.yearTo,
          e.parameter.excludeDepartments, e.parameter.excludeUnits, e.parameter.excludeCategories, e.parameter.excludeAdmin,
          e.parameter.expFrom, e.parameter.expTo);
      case 'getStaffDetails':
        return getStaffDetails(e.parameter.staffId);
      case 'getStaffByDepartment':
        return getStaffByDepartment(e.parameter.department);
      case 'getAllStaff':
        return getAllStaff();
      case 'getAttendanceYears':
        return getAttendanceYears();
      case 'getTodaysEventsForAttendance':
        return getTodaysEventsForAttendance();
      case 'searchAttendanceEvents':
        return searchAttendanceEvents(e.parameter.search, e.parameter.dateFrom, e.parameter.dateTo);
      case 'getEventAttendanceRoster':
        return getEventAttendanceRoster(e.parameter.eventId, e.parameter.date);
      case 'getMyCpdReport':
        return getMyCpdReport(e.parameter.staffId);
      case 'getBoardOfLeaders':
        return getBoardOfLeaders();
      case 'getAnnouncements':
        return getAnnouncements();
      case 'updateProfile':
        return updateProfile(e.parameter.staffId, e.parameter.email, e.parameter.phone);
      case 'createEvent':
        return createEvent(e.parameter);
      case 'updateEvent':
        return updateEvent(e.parameter);
      case 'createAnnouncement':
        return createAnnouncement(e.parameter);
      default:
        return createResponse({
          success: false,
          message: 'Invalid action'
        });
    }
  } catch (error) {
    return createResponse({
      success: false,
      message: 'Server error: ' + error.toString()
    });
  }
}

// Handle POST requests
function doPost(e) {
  var action = e.parameter.action;

  try {
    if (action === 'registerStaff') {
      return registerStaff(e);
    }

    if (action === 'registerMultipleStaff') {
      return registerMultipleStaff(e);
    }

    if (action === 'saveAttendance') {
      return saveAttendance(e);
    }

    if (action === 'addStaff') {
      return addStaff(e.parameter);
    }

    if (action === 'importStaffCsv') {
      return importStaffCsv(e.parameter.csv);
    }

    return createResponse({
      success: false,
      message: 'Invalid action'
    });
  } catch (error) {
    return createResponse({
      success: false,
      message: 'Server error: ' + error.toString()
    });
  }
}

// Get upcoming events
function getUpcomingEvents() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('CPD');

  if (!sheet) {
    return createResponse({
      success: false,
      message: 'CPD sheet not found. Please create a sheet named "CPD"'
    });
  }

  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) {
    return createResponse({
      success: true,
      events: []
    });
  }

  var headers = data[0];
  var events = [];

  // Get today's date at midnight for comparison
  var today = new Date();
  today.setHours(0, 0, 0, 0);

  for (var i = 1; i < data.length; i++) {
    var row = data[i];

    // Skip empty rows
    if (!row[0] && !row[1]) continue;

    var eventDate = new Date(row[2]); // Column C: Event Date
    eventDate.setHours(0, 0, 0, 0);

    // Only include events from today onwards (today and future dates)
    if (eventDate >= today) {
      events.push({
        eventId: row[0] || 'EVT' + i,
        eventName: row[1] || 'Untitled Event',
        eventDate: formatDate(eventDate),
        duration: row[3] || 0,
        department: row[4] || '',
        unit: row[5] || '',
        maxCapacity: row[6] || 999,
        currentRegistrations: row[7] || 0,
        approvalStatus: row[8] || 'Pending',
        description: row[9] || '',
        venue: row[10] || '',
        facilitator: row[11] || ''
      });
    }
  }

  // Sort by date (earliest first)
  events.sort(function(a, b) {
    return new Date(a.eventDate) - new Date(b.eventDate);
  });

  return createResponse({
    success: true,
    events: events
  });
}

// Register staff for an event
function registerStaff(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var registrationSheet = ss.getSheetByName('registration');
  var listSheet = ss.getSheetByName('List');
  var cpdSheet = ss.getSheetByName('CPD');

  // Validate sheets exist
  if (!registrationSheet) {
    return createResponse({
      success: false,
      message: 'Registration sheet not found. Please create a sheet named "registration"'
    });
  }

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found. Please create a sheet named "List"'
    });
  }

  var eventId = e.parameter.eventId;
  var staffId = e.parameter.staffId;

  if (!eventId || !staffId) {
    return createResponse({
      success: false,
      message: 'Event ID and Staff ID are required'
    });
  }

  // Get staff information
  var staffData = listSheet.getDataRange().getValues();
  var staffExists = false;
  var staffInfo = {};

  for (var i = 1; i < staffData.length; i++) {
    if (staffData[i][0].toString() === staffId.toString()) {
      staffExists = true;
      staffInfo = {
        name: staffData[i][1] || '',
        gender: staffData[i][2] || '',
        designation: staffData[i][3] || '',
        institution: staffData[i][4] || '',
        department: staffData[i][5] || '',
        unit: staffData[i][6] || '',
        experience: staffData[i][7] || '',
        email: staffData[i][8] || ''
      };
      break;
    }
  }

  if (!staffExists) {
    return createResponse({
      success: false,
      message: 'Invalid Staff ID. Please check your staff ID and try again.'
    });
  }

  // Check for duplicate registration
  var registrationData = registrationSheet.getDataRange().getValues();
  for (var i = 1; i < registrationData.length; i++) {
    if (registrationData[i][2] === eventId &&
        registrationData[i][3].toString() === staffId.toString()) {
      return createResponse({
        success: false,
        message: 'You are already registered for this event'
      });
    }
  }

  // Get event duration for CPD hours calculation
  var eventDuration = 0;
  if (cpdSheet) {
    var cpdData = cpdSheet.getDataRange().getValues();
    for (var i = 1; i < cpdData.length; i++) {
      if (cpdData[i][0] === eventId) {
        eventDuration = cpdData[i][3] || 0;
        break;
      }
    }
  }

  // Generate Registration ID
  var lastRow = registrationSheet.getLastRow();
  var regId = 'REG' + padLeft(lastRow, 4);

  // Append new registration
  registrationSheet.appendRow([
    regId,                      // A: Registration ID
    new Date(),                 // B: Timestamp
    eventId,                    // C: Event ID
    staffId,                    // D: Staff ID
    staffInfo.name,             // E: Staff Name
    staffInfo.email,            // F: Email
    staffInfo.department,       // G: Department
    staffInfo.unit,             // H: Unit
    'Confirmed',                // I: Registration Status
    eventDuration                // J: CPD Hours (optional)
  ]);

  // Update event registration count in CPD sheet
  if (cpdSheet) {
    updateEventRegistrationCount(cpdSheet, eventId);
  }

  return createResponse({
    success: true,
    message: 'Registration successful! You will receive a confirmation email shortly.',
    registrationId: regId,
    staffName: staffInfo.name
  });
}

/**
 * Register several staff members for the same CPD event in one request, so
 * an admin doesn't have to submit the form once per participant.
 *
 * e.parameter.eventId: the event to register everyone for.
 * e.parameter.staffIds: comma-separated Staff IDs. Duplicates within the
 * list are de-duplicated; each ID is validated and checked for an existing
 * registration independently, so one invalid or already-registered ID
 * doesn't block the rest of the batch - it's just reported as skipped in
 * the per-participant results.
 */
function registerMultipleStaff(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var registrationSheet = ss.getSheetByName('registration');
  var listSheet = ss.getSheetByName('List');
  var cpdSheet = ss.getSheetByName('CPD');

  if (!registrationSheet) {
    return createResponse({
      success: false,
      message: 'Registration sheet not found. Please create a sheet named "registration"'
    });
  }

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found. Please create a sheet named "List"'
    });
  }

  var eventId = e.parameter.eventId;
  var staffIdsParam = e.parameter.staffIds;

  if (!eventId || !staffIdsParam) {
    return createResponse({
      success: false,
      message: 'Event ID and at least one Staff ID are required'
    });
  }

  // Parse and de-duplicate the requested Staff IDs, preserving order.
  var seenId = {};
  var staffIds = [];
  staffIdsParam.toString().split(',').forEach(function(raw) {
    var id = raw.toString().trim();
    if (id && !seenId[id]) {
      seenId[id] = true;
      staffIds.push(id);
    }
  });

  if (staffIds.length === 0) {
    return createResponse({
      success: false,
      message: 'At least one valid Staff ID is required'
    });
  }

  // Staff ID -> info lookup from the List sheet.
  var staffData = listSheet.getDataRange().getValues();
  var staffById = {};
  for (var i = 1; i < staffData.length; i++) {
    var sid = staffData[i][0];
    if (sid) {
      staffById[sid.toString()] = {
        name: staffData[i][1] || '',
        email: staffData[i][8] || '',
        department: staffData[i][5] || '',
        unit: staffData[i][6] || ''
      };
    }
  }

  // Existing registrations for this event, to catch duplicates up front.
  var registrationData = registrationSheet.getDataRange().getValues();
  var alreadyRegistered = {};
  for (var i = 1; i < registrationData.length; i++) {
    if (registrationData[i][2] === eventId && registrationData[i][3]) {
      alreadyRegistered[registrationData[i][3].toString()] = true;
    }
  }

  // Event duration, for the CPD hours column.
  var eventDuration = 0;
  if (cpdSheet) {
    var cpdData = cpdSheet.getDataRange().getValues();
    for (var i = 1; i < cpdData.length; i++) {
      if (cpdData[i][0] === eventId) {
        eventDuration = cpdData[i][3] || 0;
        break;
      }
    }
  }

  // regId numbering mirrors registerStaff(): the Nth registration ever made
  // gets regId padLeft(N, 4), and registrationSheet.getLastRow() (before any
  // appends) already equals N for the first new row in this batch.
  var priorLastRow = registrationSheet.getLastRow();
  var rowsToAppend = [];
  var results = [];

  staffIds.forEach(function(staffId) {
    var info = staffById[staffId];
    if (!info) {
      results.push({ staffId: staffId, name: '', status: 'failed', reason: 'Invalid Staff ID' });
      return;
    }
    if (alreadyRegistered[staffId]) {
      results.push({ staffId: staffId, name: info.name, status: 'failed', reason: 'Already registered for this event' });
      return;
    }

    var regId = 'REG' + padLeft(priorLastRow + rowsToAppend.length, 4);
    rowsToAppend.push([
      regId,                  // A: Registration ID
      new Date(),              // B: Timestamp
      eventId,                 // C: Event ID
      staffId,                 // D: Staff ID
      info.name,               // E: Staff Name
      info.email,              // F: Email
      info.department,         // G: Department
      info.unit,               // H: Unit
      'Confirmed',              // I: Registration Status
      eventDuration             // J: CPD Hours
    ]);
    alreadyRegistered[staffId] = true; // guard against the same ID appearing twice in one batch
    results.push({ staffId: staffId, name: info.name, status: 'registered', reason: '' });
  });

  if (rowsToAppend.length > 0) {
    registrationSheet.getRange(priorLastRow + 1, 1, rowsToAppend.length, rowsToAppend[0].length)
      .setValues(rowsToAppend);

    if (cpdSheet) {
      updateEventRegistrationCount(cpdSheet, eventId);
    }
  }

  var registeredCount = rowsToAppend.length;
  var failedCount = results.length - registeredCount;

  return createResponse({
    success: true,
    message: registeredCount + ' of ' + results.length + ' participant(s) registered successfully' +
      (failedCount > 0 ? ', ' + failedCount + ' skipped' : ''),
    registeredCount: registeredCount,
    failedCount: failedCount,
    results: results
  });
}

// Get staff details
function getStaffDetails(staffId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found'
    });
  }

  if (!staffId) {
    return createResponse({
      success: false,
      message: 'Staff ID is required'
    });
  }

  var data = listSheet.getDataRange().getValues();

  for (var i = 1; i < data.length; i++) {
    if (data[i][0].toString() === staffId.toString()) {
      return createResponse({
        success: true,
        staff: {
          staffId: data[i][0],
          name: data[i][1],
          gender: data[i][2],
          designation: data[i][3],
          institution: data[i][4],
          department: data[i][5],
          unit: data[i][6],
          experience: data[i][7],
          email: data[i][8],
          phone: data[i][9] || '',
          dateJoined: data[i][10] || '',
          totalCPDHours: data[i][11] || 0,
          requiredCPDHours: data[i][12] || 20,
          complianceStatus: data[i][13] || 'Unknown',
          isLeader: data[i][14] || 'No'
        }
      });
    }
  }

  return createResponse({
    success: false,
    message: 'Staff ID not found'
  });
}

// Get staff filtered by department (for Leaders)
function getStaffByDepartment(department) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found'
    });
  }

  if (!department) {
    return createResponse({
      success: false,
      message: 'Department is required'
    });
  }

  var data = listSheet.getDataRange().getValues();
  var staffList = [];

  // Filter staff by department (Column F = index 5)
  for (var i = 1; i < data.length; i++) {
    var staffDept = data[i][5];
    if (staffDept && staffDept.toString().trim() === department.toString().trim()) {
      staffList.push({
        staffId: data[i][0],
        name: data[i][1],
        email: data[i][2],
        designation: data[i][4],
        department: data[i][5],
        unit: data[i][6]
      });
    }
  }

  return createResponse({
    success: true,
    count: staffList.length,
    staff: staffList
  });
}

/**
 * Get the full staff roster (Staff ID, name, department, unit, designation),
 * sorted by name. Used to populate the participant picker for bulk CPD
 * registration (admins/moderators see everyone; department-restricted
 * Leaders use getStaffByDepartment instead - see loadRegistrationStaffList
 * in app.js).
 */
function getAllStaff() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found'
    });
  }

  var data = listSheet.getDataRange().getValues();
  var staffList = [];

  for (var i = 1; i < data.length; i++) {
    var staffId = data[i][0];
    if (!staffId) continue;
    staffList.push({
      staffId: staffId,
      name: data[i][1] || '',
      designation: data[i][3] || '',
      department: data[i][5] || '',
      unit: data[i][6] || ''
    });
  }

  staffList.sort(function(a, b) {
    return a.name.toString().localeCompare(b.name.toString());
  });

  return createResponse({
    success: true,
    count: staffList.length,
    staff: staffList
  });
}

/**
 * Adds a single new staff member to the List sheet (Admin/Moderator, via
 * the Add/Import Staff page).
 */
function addStaff(params) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found. Please create a sheet named "List"'
    });
  }

  if (!params.staffId || !params.name || !params.designation || !params.department) {
    return createResponse({
      success: false,
      message: 'Staff ID, Name, Designation, and Department are required'
    });
  }

  var data = listSheet.getDataRange().getValues();
  var normalizedId = normalizeId(params.staffId);
  for (var i = 1; i < data.length; i++) {
    if (normalizeId(data[i][0]) === normalizedId) {
      return createResponse({
        success: false,
        message: 'Staff ID already exists'
      });
    }
  }

  var row = [
    params.staffId,                           // A: Staff ID
    params.name,                               // B: Name
    params.gender || '',                       // C: Gender
    params.designation,                        // D: Designation
    params.institution || '',                  // E: Institution
    params.department,                         // F: Department
    params.unit || '',                         // G: Unit
    parseFloat(params.yearsExperience) || 0,   // H: Years of Experience
    params.email || '',                        // I: Email
    params.phone || '',                        // J: Phone
    params.dateJoined || '',                   // K: Date Joined
    0,                                          // L: Total CPD Hours
    parseFloat(params.requiredCpdHours) || 20, // M: Required CPD Hours
    'Behind',                                   // N: Compliance Status
    params.leadershipRole || ''                 // O: Leadership Role
  ];
  listSheet.appendRow(row);

  return createResponse({
    success: true,
    message: 'Staff member added successfully',
    data: { staffId: params.staffId, name: params.name }
  });
}

/**
 * Bulk-imports staff from CSV text into the List sheet (Admin/Moderator).
 * Expected column order: StaffID, Name, Gender, Designation, Institution,
 * Department, Unit, YearsOfExperience, Email, Phone, DateJoined,
 * RequiredCPDHours - see the downloadable template on the Add/Import Staff
 * page. Rows with a Staff ID that already exists (in the sheet or earlier
 * in the same file) are skipped, not overwritten.
 */
function importStaffCsv(csvText) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found. Please create a sheet named "List"'
    });
  }

  if (!csvText) {
    return createResponse({
      success: false,
      message: 'CSV content is required'
    });
  }

  var rows;
  try {
    rows = Utilities.parseCsv(csvText);
  } catch (err) {
    return createResponse({
      success: false,
      message: 'Invalid CSV content: ' + err.toString()
    });
  }

  if (!rows || rows.length < 2) {
    return createResponse({
      success: false,
      message: 'CSV must include a header row and at least one data row'
    });
  }

  var existingData = listSheet.getDataRange().getValues();
  var existingIds = {};
  for (var i = 1; i < existingData.length; i++) {
    existingIds[normalizeId(existingData[i][0])] = true;
  }

  var priorLastRow = listSheet.getLastRow();
  var rowsToAppend = [];
  var results = [];
  var seenInBatch = {};

  for (var r = 1; r < rows.length; r++) {
    var cols = rows[r];
    if (!cols || cols.every(function(c) { return !c || c.toString().trim() === ''; })) continue; // skip blank lines

    var staffId = (cols[0] || '').toString().trim();
    var name = (cols[1] || '').toString().trim();
    var gender = (cols[2] || '').toString().trim();
    var designation = (cols[3] || '').toString().trim();
    var institution = (cols[4] || '').toString().trim();
    var department = (cols[5] || '').toString().trim();
    var unit = (cols[6] || '').toString().trim();
    var yearsExperience = (cols[7] || '').toString().trim();
    var email = (cols[8] || '').toString().trim();
    var phone = (cols[9] || '').toString().trim();
    var dateJoined = (cols[10] || '').toString().trim();
    var requiredCpdHours = (cols[11] || '').toString().trim();

    if (!staffId || !name || !designation || !department) {
      results.push({ staffId: staffId || '(blank)', name: name, status: 'failed', reason: 'Missing required field (Staff ID, Name, Designation, or Department)' });
      continue;
    }

    var normalizedId = normalizeId(staffId);
    if (existingIds[normalizedId]) {
      results.push({ staffId: staffId, name: name, status: 'failed', reason: 'Staff ID already exists' });
      continue;
    }
    if (seenInBatch[normalizedId]) {
      results.push({ staffId: staffId, name: name, status: 'failed', reason: 'Duplicate Staff ID within this import' });
      continue;
    }
    seenInBatch[normalizedId] = true;

    rowsToAppend.push([
      staffId, name, gender, designation, institution, department, unit,
      parseFloat(yearsExperience) || 0, email, phone, dateJoined,
      0, parseFloat(requiredCpdHours) || 20, 'Behind', ''
    ]);
    results.push({ staffId: staffId, name: name, status: 'imported', reason: '' });
  }

  if (rowsToAppend.length > 0) {
    listSheet.getRange(priorLastRow + 1, 1, rowsToAppend.length, rowsToAppend[0].length).setValues(rowsToAppend);
  }

  var importedCount = rowsToAppend.length;
  var failedCount = results.length - importedCount;

  return createResponse({
    success: true,
    message: importedCount + ' of ' + results.length + ' staff member(s) imported successfully' +
      (failedCount > 0 ? ', ' + failedCount + ' skipped' : ''),
    importedCount: importedCount,
    failedCount: failedCount,
    results: results
  });
}

/**
 * Returns one staff member's own CPD history (events registered for, with
 * attendance status/hours where recorded) for the "My CPD Report" page.
 */
function getMyCpdReport(staffId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var registrationSheet = ss.getSheetByName('registration');
  var cpdSheet = ss.getSheetByName('CPD');

  if (!registrationSheet) {
    return createResponse({
      success: false,
      message: 'Registration sheet not found. Please create a sheet named "registration"'
    });
  }

  if (!staffId) {
    return createResponse({
      success: false,
      message: 'Staff ID is required'
    });
  }

  var normalizedStaffId = normalizeId(staffId);

  var cpdData = cpdSheet ? cpdSheet.getDataRange().getValues() : [];
  var cpdById = {};
  for (var i = 1; i < cpdData.length; i++) {
    var id = cpdData[i][0];
    if (!id) continue;
    cpdById[normalizeId(id)] = {
      eventName: cpdData[i][1] || 'Untitled Event',
      eventDate: cpdData[i][2] ? normalizeDateString(cpdData[i][2]) : '',
      duration: parseFloat(cpdData[i][3]) || 0
    };
  }

  var attendanceSheet = ss.getSheetByName('Attendance');
  var attendanceData = attendanceSheet ? attendanceSheet.getDataRange().getValues() : [];
  var attendanceByKey = {}; // "eventId|date" (normalized) -> { status, hoursAttended }
  for (var j = 1; j < attendanceData.length; j++) {
    var attRow = attendanceData[j];
    if (normalizeId(attRow[3]) !== normalizedStaffId) continue; // Column D: Staff ID
    var attKey = normalizeId(attRow[2]) + '|' + normalizeDateString(attRow[4]);
    attendanceByKey[attKey] = {
      status: attRow[5] || '',
      hoursAttended: parseFloat(attRow[6]) || 0
    };
  }

  var registrationData = registrationSheet.getDataRange().getValues();
  var report = [];
  var totalAttended = 0;
  var totalHoursAttended = 0;

  for (var k = 1; k < registrationData.length; k++) {
    var regRow = registrationData[k];
    if (normalizeId(regRow[3]) !== normalizedStaffId) continue; // Column D: Staff ID

    var eventId = regRow[2]; // Column C: Event ID
    var cpdInfo = cpdById[normalizeId(eventId)] || {};
    var eventName = cpdInfo.eventName || 'Unknown Event';
    var eventDate = cpdInfo.eventDate || '';
    var duration = cpdInfo.duration || parseFloat(regRow[9]) || 0; // Column J: CPD Hours (fallback)

    var recorded = attendanceByKey[normalizeId(eventId) + '|' + eventDate];
    var status = recorded ? recorded.status : 'Registered';
    var hoursAttended = recorded ? recorded.hoursAttended : 0;

    if (status === 'Present') {
      totalAttended++;
      totalHoursAttended += hoursAttended;
    }

    report.push({
      eventId: eventId,
      eventName: eventName,
      eventDate: eventDate,
      duration: duration,
      status: status,
      hoursAttended: hoursAttended
    });
  }

  report.sort(function(a, b) { return a.eventDate < b.eventDate ? 1 : (a.eventDate > b.eventDate ? -1 : 0); });

  return createResponse({
    success: true,
    staffId: staffId,
    summary: {
      totalRegistered: report.length,
      totalAttended: totalAttended,
      totalHoursAttended: totalHoursAttended
    },
    report: report
  });
}

// ===== ATTENDANCE TRACKING =====
// Attendance sheet schema (new, optional sheet - create manually to use this
// feature): A: AttendanceID, B: Timestamp, C: Event ID, D: Staff ID,
// E: Date (yyyy-MM-dd - the CPD sheet's single EventDate, since events only
// span one day), F: Status ("Present"/"Absent"), G: Hours Attended (editable
// number), H: Marked By.

// Returns every distinct year (descending) that has at least one CPD event,
// for the Attendance page's Year dropdown - picking a year there then loads
// that year's events into a second dropdown via searchAttendanceEvents.
function getAttendanceYears() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cpdSheet = ss.getSheetByName('CPD');

  if (!cpdSheet) {
    return createResponse({
      success: false,
      message: 'CPD sheet not found. Please create a sheet named "CPD"'
    });
  }

  var cpdData = cpdSheet.getDataRange().getValues();
  var yearsSet = {};
  for (var i = 1; i < cpdData.length; i++) {
    if (!cpdData[i][2]) continue;
    yearsSet[new Date(cpdData[i][2]).getFullYear()] = true;
  }

  var years = Object.keys(yearsSet).map(function(y) { return parseInt(y); }).sort(function(a, b) { return b - a; });

  return createResponse({
    success: true,
    years: years
  });
}

// Returns today's CPD events (by EventDate, Column C) for the Attendance
// page - "today" per the script's own timezone, matching formatDate's usage
// elsewhere (e.g. getUpcomingEvents).
function getTodaysEventsForAttendance() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cpdSheet = ss.getSheetByName('CPD');
  var registrationSheet = ss.getSheetByName('registration');

  if (!cpdSheet) {
    return createResponse({
      success: false,
      message: 'CPD sheet not found. Please create a sheet named "CPD"'
    });
  }

  var todayStr = formatDate(new Date());

  var cpdData = cpdSheet.getDataRange().getValues();
  var registrationData = registrationSheet ? registrationSheet.getDataRange().getValues() : [];
  var attendanceSheet = ss.getSheetByName('Attendance');
  var attendanceData = attendanceSheet ? attendanceSheet.getDataRange().getValues() : [];

  var registeredCountByEvent = {};
  for (var i = 1; i < registrationData.length; i++) {
    var regEventId = registrationData[i][2]; // Column C: Event ID
    if (regEventId) registeredCountByEvent[regEventId] = (registeredCountByEvent[regEventId] || 0) + 1;
  }

  var markedCountByEvent = {};
  for (var i = 1; i < attendanceData.length; i++) {
    var attEventId = attendanceData[i][2]; // Column C: Event ID
    var attDate = attendanceData[i][4]; // Column E: Date
    if (attEventId && attDate && normalizeDateString(attDate) === todayStr) {
      markedCountByEvent[attEventId] = (markedCountByEvent[attEventId] || 0) + 1;
    }
  }

  var events = [];
  for (var i = 1; i < cpdData.length; i++) {
    var row = cpdData[i];
    if (!row[0] && !row[1]) continue;
    if (!row[2]) continue;
    if (formatDate(new Date(row[2])) !== todayStr) continue;

    events.push({
      eventId: row[0],
      eventName: row[1] || 'Untitled Event',
      eventDate: todayStr,
      duration: parseFloat(row[3]) || 0,
      venue: row[10] || '',
      facilitator: row[11] || '',
      registeredCount: registeredCountByEvent[row[0]] || 0,
      markedCount: markedCountByEvent[row[0]] || 0
    });
  }

  return createResponse({
    success: true,
    date: todayStr,
    events: events
  });
}

// Searches every CPD event (past, today, or future) by name and/or date
// range, for the Attendance page's "previous events" search/filter - unlike
// getTodaysEventsForAttendance, this isn't limited to today. Each event's
// own eventDate is returned (events can have different dates), and
// markedCount is computed against that event's own date rather than a
// single shared "today" so past events' already-recorded attendance counts
// correctly. With no search/date filters given, returns every event,
// most recent first.
function searchAttendanceEvents(search, dateFrom, dateTo) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cpdSheet = ss.getSheetByName('CPD');
  var registrationSheet = ss.getSheetByName('registration');

  if (!cpdSheet) {
    return createResponse({
      success: false,
      message: 'CPD sheet not found. Please create a sheet named "CPD"'
    });
  }

  var searchKey = (search || '').toString().trim().toLowerCase();
  var fromStr = (dateFrom || '').toString().trim();
  var toStr = (dateTo || '').toString().trim();

  var cpdData = cpdSheet.getDataRange().getValues();
  var registrationData = registrationSheet ? registrationSheet.getDataRange().getValues() : [];
  var attendanceSheet = ss.getSheetByName('Attendance');
  var attendanceData = attendanceSheet ? attendanceSheet.getDataRange().getValues() : [];

  var registeredCountByEvent = {};
  for (var i = 1; i < registrationData.length; i++) {
    var regEventId = registrationData[i][2]; // Column C: Event ID
    if (regEventId) registeredCountByEvent[regEventId] = (registeredCountByEvent[regEventId] || 0) + 1;
  }

  // Keyed by "eventId|date" rather than a single shared date, since results
  // here can span many different event dates.
  var markedCountByEventDate = {};
  for (var i = 1; i < attendanceData.length; i++) {
    var attEventId = attendanceData[i][2]; // Column C: Event ID
    var attDate = attendanceData[i][4]; // Column E: Date
    if (!attEventId || !attDate) continue;
    var key = attEventId + '|' + normalizeDateString(attDate);
    markedCountByEventDate[key] = (markedCountByEventDate[key] || 0) + 1;
  }

  var events = [];
  for (var i = 1; i < cpdData.length; i++) {
    var row = cpdData[i];
    if (!row[0] && !row[1]) continue;
    if (!row[2]) continue;

    var eventDateStr = formatDate(new Date(row[2]));
    if (fromStr && eventDateStr < fromStr) continue;
    if (toStr && eventDateStr > toStr) continue;

    var eventName = row[1] || 'Untitled Event';
    if (searchKey) {
      var haystack = (eventName + ' ' + (row[0] || '')).toString().toLowerCase();
      if (haystack.indexOf(searchKey) === -1) continue;
    }

    events.push({
      eventId: row[0],
      eventName: eventName,
      eventDate: eventDateStr,
      endDate: row[12] ? normalizeDateString(row[12]) : eventDateStr,
      duration: parseFloat(row[3]) || 0,
      department: row[4] || '',
      unit: row[5] || '',
      maxCapacity: parseInt(row[6], 10) || 0,
      approvalStatus: row[8] || '',
      description: row[9] || '',
      venue: row[10] || '',
      facilitator: row[11] || '',
      registeredCount: registeredCountByEvent[row[0]] || 0,
      markedCount: markedCountByEventDate[row[0] + '|' + eventDateStr] || 0
    });
  }

  // Most recent event first.
  events.sort(function(a, b) { return a.eventDate < b.eventDate ? 1 : (a.eventDate > b.eventDate ? -1 : 0); });

  return createResponse({
    success: true,
    events: events
  });
}

// Returns the registered participants for one event plus their attendance
// status/hours already recorded for the given date (defaults to today).
function getEventAttendanceRoster(eventId, dateParam) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var registrationSheet = ss.getSheetByName('registration');
  var cpdSheet = ss.getSheetByName('CPD');

  if (!registrationSheet) {
    return createResponse({
      success: false,
      message: 'Registration sheet not found. Please create a sheet named "registration"'
    });
  }

  if (!eventId) {
    return createResponse({
      success: false,
      message: 'Event ID is required'
    });
  }

  var dateStr = dateParam ? dateParam.toString().trim() : formatDate(new Date());

  var scheduledHours = 0;
  if (cpdSheet) {
    var cpdData = cpdSheet.getDataRange().getValues();
    for (var i = 1; i < cpdData.length; i++) {
      if (cpdData[i][0] === eventId) {
        scheduledHours = parseFloat(cpdData[i][3]) || 0;
        break;
      }
    }
  }

  var normalizedEventId = normalizeId(eventId);

  var registrationData = registrationSheet.getDataRange().getValues();
  var roster = [];
  for (var i = 1; i < registrationData.length; i++) {
    if (normalizeId(registrationData[i][2]) !== normalizedEventId) continue; // Column C: Event ID
    roster.push({
      staffId: registrationData[i][3], // Column D: Staff ID
      name: registrationData[i][4] || '', // Column E: Staff Name
      department: registrationData[i][6] || '', // Column G: Department
      unit: registrationData[i][7] || '', // Column H: Unit
      status: '',
      hoursAttended: 0
    });
  }

  var attendanceSheet = ss.getSheetByName('Attendance');
  if (attendanceSheet) {
    var attendanceData = attendanceSheet.getDataRange().getValues();
    var attendanceByStaffId = {};
    for (var i = 1; i < attendanceData.length; i++) {
      var row = attendanceData[i];
      if (normalizeId(row[2]) !== normalizedEventId) continue; // Column C: Event ID
      if (!row[4] || normalizeDateString(row[4]) !== dateStr) continue; // Column E: Date
      attendanceByStaffId[normalizeId(row[3])] = { // Column D: Staff ID
        status: row[5] || '', // Column F: Status
        hoursAttended: parseFloat(row[6]) || 0 // Column G: Hours Attended
      };
    }
    roster.forEach(function(person) {
      var recorded = attendanceByStaffId[normalizeId(person.staffId)];
      if (recorded) {
        person.status = recorded.status;
        person.hoursAttended = recorded.hoursAttended;
      }
    });
  }

  return createResponse({
    success: true,
    eventId: eventId,
    date: dateStr,
    scheduledHours: scheduledHours,
    roster: roster
  });
}

// Saves (inserts or updates) attendance records for one event/date. Expects
// e.parameter.records as a JSON string: [{staffId, status, hours}, ...].
function saveAttendance(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var attendanceSheet = ss.getSheetByName('Attendance');

  if (!attendanceSheet) {
    return createResponse({
      success: false,
      message: 'Attendance sheet not found. Please create a sheet named "Attendance" with columns: ' +
        'AttendanceID, Timestamp, Event ID, Staff ID, Date, Status, Hours Attended, Marked By'
    });
  }

  var eventId = e.parameter.eventId;
  var dateStr = e.parameter.date ? e.parameter.date.toString().trim() : formatDate(new Date());
  var markedBy = e.parameter.markedBy || '';
  var recordsParam = e.parameter.records;

  if (!eventId || !recordsParam) {
    return createResponse({
      success: false,
      message: 'Event ID and attendance records are required'
    });
  }

  var records;
  try {
    records = JSON.parse(recordsParam);
  } catch (err) {
    return createResponse({
      success: false,
      message: 'Invalid records payload'
    });
  }

  if (!records || records.length === 0) {
    return createResponse({
      success: false,
      message: 'At least one attendance record is required'
    });
  }

  var attendanceData = attendanceSheet.getDataRange().getValues();
  var rowIndexByKey = {}; // "eventId|staffId|date" -> 1-based sheet row number
  for (var i = 1; i < attendanceData.length; i++) {
    var row = attendanceData[i];
    var key = normalizeId(row[2]) + '|' + normalizeId(row[3]) + '|' + normalizeDateString(row[4]);
    rowIndexByKey[key] = i + 1; // sheet rows are 1-indexed
  }

  var priorLastRow = attendanceSheet.getLastRow();
  var rowsToAppend = [];
  var now = new Date();
  var savedCount = 0;

  records.forEach(function(record) {
    var staffId = (record.staffId || '').toString().trim();
    if (!staffId) return;
    var status = (record.status || '').toString().trim();
    var hours = parseFloat(record.hours) || 0;
    var key = normalizeId(eventId) + '|' + normalizeId(staffId) + '|' + dateStr;
    var existingRow = rowIndexByKey[key];

    if (existingRow) {
      attendanceSheet.getRange(existingRow, 2, 1, 6).setValues([[now, eventId, staffId, dateStr, status, hours]]);
      attendanceSheet.getRange(existingRow, 8).setValue(markedBy);
    } else {
      var attendanceId = 'ATT' + padLeft(priorLastRow + rowsToAppend.length, 4);
      rowsToAppend.push([attendanceId, now, eventId, staffId, dateStr, status, hours, markedBy]);
    }
    savedCount++;
  });

  if (rowsToAppend.length > 0) {
    attendanceSheet.getRange(priorLastRow + 1, 1, rowsToAppend.length, rowsToAppend[0].length)
      .setValues(rowsToAppend);
  }

  return createResponse({
    success: true,
    message: savedCount + ' attendance record(s) saved',
    savedCount: savedCount
  });
}

/**
 * Strips periods, quote characters (straight and curly), and all whitespace,
 * then upper-cases - so Designation values that only differ in punctuation
 * or spacing (e.g. `MO "A"`, `MO A`, `MO"A"`) all resolve to the same
 * lookup key. The List sheet's Designation column is entered by hand and
 * varies in exactly these ways.
 */
function normalizeDesignationKey(designation) {
  return (designation || '')
    .toString()
    .toUpperCase()
    .replace(/[."'‘’“”]/g, '')
    .replace(/\s+/g, '');
}

function buildDesignationLookup(rawDesignations) {
  var lookup = {};
  rawDesignations.forEach(function(raw) {
    lookup[normalizeDesignationKey(raw)] = true;
  });
  return lookup;
}

// Known Designation values (List sheet Column D) for each staff-category
// filter bucket. Update these lists (not getStaffCategory itself) if new
// designation variants show up in the sheet.
var MEDICAL_ORDERLY_DESIGNATIONS = buildDesignationLookup([
  'MO "A"', 'MO "B"', 'MO', 'SMO "A"', 'SMO "B"'
]);

var HEALTHCARE_ASSISTANT_DESIGNATIONS = buildDesignationLookup([
  'Senior Health Ass.', 'HCA'
]);

var STAFF_NURSE_DESIGNATIONS = buildDesignationLookup([
  'GN', 'GN "B"', 'GN "A"', 'SGN "B"', 'SGN "J"', 'SN', 'SN"A"', 'Spl. N'
]);

/**
 * Categorize a raw Designation (List sheet Column D) into a staff-type
 * bucket used by the Department Summary staff-category filter. Matching is
 * done against a normalized key (see normalizeDesignationKey) rather than a
 * raw string/prefix match, since the sheet's Designation text varies in
 * quoting and spacing.
 * Anything that doesn't match a known designation falls into 'Other' so it
 * is still counted when no filter (or every category) is selected.
 */
function getStaffCategory(designation) {
  var key = normalizeDesignationKey(designation);
  if (!key) return 'Other';
  if (MEDICAL_ORDERLY_DESIGNATIONS[key]) return 'Medical Orderly';
  if (HEALTHCARE_ASSISTANT_DESIGNATIONS[key]) return 'Healthcare Assistant';
  if (STAFF_NURSE_DESIGNATIONS[key]) return 'Staff Nurse';
  return 'Other';
}

// Get dashboard data
function getDashboardData(filterYear, filterDepartment, filterUnit) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');
  var registrationSheet = ss.getSheetByName('registration');
  var cpdSheet = ss.getSheetByName('CPD');

  if (!listSheet || !registrationSheet || !cpdSheet) {
    return createResponse({
      success: false,
      message: 'Required sheets not found. Please ensure CPD, registration, and List sheets exist.'
    });
  }

  var listData = listSheet.getDataRange().getValues();
  var registrationData = registrationSheet.getDataRange().getValues();
  var cpdData = cpdSheet.getDataRange().getValues();

  // Determine filter year (default to current year if not provided)
  var currentYear = new Date().getFullYear();
  var selectedYear = filterYear ? parseInt(filterYear) : currentYear;
  var showAllYears = !filterYear; // If filterYear is null/empty, show all years

  filterDepartment = filterDepartment ? filterDepartment.toString().trim() : '';
  filterUnit = filterUnit ? filterUnit.toString().trim() : '';

  // Get available years from CPD events
  var availableYears = {};
  for (var i = 1; i < cpdData.length; i++) {
    if (cpdData[i][2]) { // Column C: Event Date
      var eventDate = new Date(cpdData[i][2]);
      var year = eventDate.getFullYear();
      availableYears[year] = true;
    }
  }

  // Convert to sorted array
  var yearsArray = Object.keys(availableYears).map(function(y) { return parseInt(y); }).sort(function(a, b) { return b - a; });

  // Get available departments/units from the full staff roster (List sheet),
  // independent of any filter, so the dropdowns always offer every choice.
  var availableDepartmentsSet = {};
  var availableUnitsSet = {};
  for (var i = 1; i < listData.length; i++) {
    var staffDept = listData[i][5]; // Column F: Department
    var staffUnit = listData[i][6]; // Column G: Unit
    if (staffDept) availableDepartmentsSet[staffDept.toString().trim()] = true;
    if (staffUnit) availableUnitsSet[staffUnit.toString().trim()] = true;
  }
  var availableDepartments = Object.keys(availableDepartmentsSet).sort();
  var availableUnits = Object.keys(availableUnitsSet).sort();

  // Get available courses (Event Names, deduped across every year they've
  // run) from the full CPD sheet, independent of any filter - drives the
  // Course Compliance course picker.
  var availableCoursesSet = {};
  for (var i = 1; i < cpdData.length; i++) {
    var courseName = (cpdData[i][1] || '').toString().trim(); // Column B: Event Name
    if (courseName) availableCoursesSet[courseName] = true;
  }
  var availableCourses = Object.keys(availableCoursesSet).sort();

  var hasDeptUnitFilter = !!(filterDepartment || filterUnit);

  // Events in the selected year (or all years). This is the base set for
  // everything event-related; department/unit narrowing happens below via
  // the registrant's own Department/Unit, not the CPD sheet's per-event
  // Department/Unit - those columns are often left blank/inconsistent when
  // events aren't earmarked for one department, so filtering directly on
  // them silently zeroed out almost everything once a department/unit was
  // selected.
  var yearFilteredCpdData = [cpdData[0]]; // Keep headers
  var yearFilteredEventIds = {};
  for (var i = 1; i < cpdData.length; i++) {
    if (!cpdData[i][2]) continue;
    var eventYear = new Date(cpdData[i][2]).getFullYear();
    if (!showAllYears && eventYear !== selectedYear) continue;
    yearFilteredCpdData.push(cpdData[i]);
    yearFilteredEventIds[cpdData[i][0]] = true;
  }

  // Registrations for those events, further filtered by the REGISTRANT's own
  // Department/Unit (registration sheet Columns G/H) - auto-filled from the
  // List sheet at registration time, so reliably populated and consistent
  // with the staff roster's own Department/Unit values.
  var filteredRegistrationData = [registrationData[0]]; // Keep headers
  for (var i = 1; i < registrationData.length; i++) {
    var eventId = registrationData[i][2]; // Column C: Event ID
    if (!yearFilteredEventIds[eventId]) continue;
    var regDept = (registrationData[i][6] || '').toString().trim(); // Column G: Department
    var regUnit = (registrationData[i][7] || '').toString().trim(); // Column H: Unit
    if (filterDepartment && regDept !== filterDepartment) continue;
    if (filterUnit && regUnit !== filterUnit) continue;
    filteredRegistrationData.push(registrationData[i]);
  }

  // Events actually attended by the filtered registrants. With no
  // department/unit filter, every event in the selected year counts
  // (unchanged from before); with a filter, only events that had at least
  // one registrant from that department/unit count - so Events Per Month /
  // Total Events reflect the filter instead of staying blank or unfiltered.
  var attendedEventIds = {};
  for (var i = 1; i < filteredRegistrationData.length; i++) {
    attendedEventIds[filteredRegistrationData[i][2]] = true;
  }
  var cpdDataForEvents = yearFilteredCpdData;
  if (hasDeptUnitFilter) {
    cpdDataForEvents = [cpdData[0]];
    for (var i = 1; i < yearFilteredCpdData.length; i++) {
      if (attendedEventIds[yearFilteredCpdData[i][0]]) cpdDataForEvents.push(yearFilteredCpdData[i]);
    }
  }

  // Use filtered data for calculations
  cpdData = cpdDataForEvents;
  registrationData = filteredRegistrationData;

  // Staff roster filtered by the staff member's own Department/Unit (List
  // sheet Columns F/G) - drives Total Staff/Avg CPD Hours below, and also
  // Staff Distribution / Department Summary further down, so every section
  // reflects the same department/unit selection.
  var filteredListRows = [];
  for (var i = 1; i < listData.length; i++) {
    var staffDept = (listData[i][5] || '').toString().trim(); // Column F: Department
    var staffUnit = (listData[i][6] || '').toString().trim(); // Column G: Unit
    if (filterDepartment && staffDept !== filterDepartment) continue;
    if (filterUnit && staffUnit !== filterUnit) continue;
    filteredListRows.push(listData[i]);
  }

  // Calculate Basic KPIs
  var totalStaff = filteredListRows.length;
  var totalEvents = cpdData.length - 1;
  var totalRegistrations = registrationData.length - 1;

  // Calculate average CPD hours per staff
  var totalCPDHours = 0;
  for (var i = 0; i < filteredListRows.length; i++) {
    var hours = parseFloat(filteredListRows[i][11]) || 0;
    totalCPDHours += hours;
  }
  var avgCPDHours = totalStaff > 0 ? (totalCPDHours / totalStaff).toFixed(2) : 0;

  // Get unique participants (staff who registered at least once)
  var uniqueParticipants = {};
  for (var i = 1; i < registrationData.length; i++) {
    var staffId = registrationData[i][3]; // Column D: Staff ID
    if (staffId) {
      uniqueParticipants[staffId] = true;
    }
  }
  var totalParticipants = Object.keys(uniqueParticipants).length;

  // ===== CPD COMPLIANCE RATE (Staff Nurse category only, hours-based) =====
  // Per the updated KPI formula: Attendance Compliance Rate (%) = Total
  // Actual Attendance Hours / (Number of Registered Employees x Total
  // Scheduled Hours) x 100. Computed as a single ratio of sums across every
  // in-scope event (sum of actual hours over sum of max-possible hours), not
  // an average of per-event percentages. Still Staff Nurse category only,
  // per the KPI's Exclusion Criteria. cpdData/registrationData here are
  // already scoped to the selected Year/Department/Unit, so this KPI
  // composes with the same dashboard filters as everything else in this
  // response.
  var staffCategoryById = {};
  for (var i = 1; i < listData.length; i++) {
    var sId = listData[i][0]; // Column A: Staff ID
    if (sId) staffCategoryById[sId] = getStaffCategory(listData[i][3]); // Column D: Designation
  }

  var eventDurationById = {};
  var inScopeEventIds = {};
  for (var i = 1; i < cpdData.length; i++) {
    var evId = cpdData[i][0]; // Column A: Event ID
    if (!evId) continue;
    eventDurationById[evId] = parseFloat(cpdData[i][3]) || 0; // Column D: Duration (hours)
    inScopeEventIds[evId] = true;
  }

  var registeredNurseCountByEvent = {};
  for (var i = 1; i < registrationData.length; i++) {
    var regStaffId = registrationData[i][3]; // Column D: Staff ID
    var regEventId = registrationData[i][2]; // Column C: Event ID
    if (!regStaffId || !inScopeEventIds[regEventId]) continue;
    if (staffCategoryById[regStaffId] !== 'Staff Nurse') continue;
    registeredNurseCountByEvent[regEventId] = (registeredNurseCountByEvent[regEventId] || 0) + 1;
  }

  var scheduledNurseHours = 0;
  for (var evId in inScopeEventIds) {
    var registeredCount = registeredNurseCountByEvent[evId] || 0;
    scheduledNurseHours += registeredCount * (eventDurationById[evId] || 0);
  }

  var actualNurseHours = 0;
  var attendanceSheet = ss.getSheetByName('Attendance');
  if (attendanceSheet) {
    var attendanceData = attendanceSheet.getDataRange().getValues();
    for (var i = 1; i < attendanceData.length; i++) {
      var attEventId = attendanceData[i][2]; // Column C: Event ID
      var attStaffId = attendanceData[i][3]; // Column D: Staff ID
      if (!inScopeEventIds[attEventId]) continue;
      if (staffCategoryById[attStaffId] !== 'Staff Nurse') continue;
      actualNurseHours += parseFloat(attendanceData[i][6]) || 0; // Column G: Hours Attended
    }
  }

  var cpdComplianceRate = scheduledNurseHours > 0 ? ((actualNurseHours / scheduledNurseHours) * 100).toFixed(1) : 0;

  // ===== EVENTS PER MONTH =====
  var eventsPerMonth = {};
  for (var i = 1; i < cpdData.length; i++) {
    if (!cpdData[i][2]) continue; // Skip if no date
    var eventDate = new Date(cpdData[i][2]);
    var monthKey = Utilities.formatDate(eventDate, Session.getScriptTimeZone(), 'MMM yyyy');
    eventsPerMonth[monthKey] = (eventsPerMonth[monthKey] || 0) + 1;
  }

  var monthLabels = [];
  var monthValues = [];
  for (var month in eventsPerMonth) {
    monthLabels.push(month);
    monthValues.push(eventsPerMonth[month]);
  }

  // ===== PARTICIPANTS PER EVENT =====
  var participantsPerEvent = {};
  var eventNames = {};
  for (var i = 1; i < registrationData.length; i++) {
    var eventId = registrationData[i][2]; // Column C: Event ID
    if (eventId) {
      participantsPerEvent[eventId] = (participantsPerEvent[eventId] || 0) + 1;
    }
  }

  // Get event names
  for (var i = 1; i < cpdData.length; i++) {
    var eventId = cpdData[i][0];
    var eventName = cpdData[i][1];
    if (eventId) {
      eventNames[eventId] = eventName;
    }
  }

  var eventLabels = [];
  var eventParticipants = [];
  for (var eventId in participantsPerEvent) {
    eventLabels.push(eventNames[eventId] || eventId);
    eventParticipants.push(participantsPerEvent[eventId]);
  }

  // ===== PARTICIPANTS PER DEPARTMENT =====
  var participantsByDept = {};
  for (var i = 1; i < registrationData.length; i++) {
    var dept = registrationData[i][6]; // Column G: Department
    if (dept) {
      participantsByDept[dept] = (participantsByDept[dept] || 0) + 1;
    }
  }

  var deptLabels = [];
  var deptParticipants = [];
  for (var dept in participantsByDept) {
    deptLabels.push(dept);
    deptParticipants.push(participantsByDept[dept]);
  }

  // ===== PARTICIPANTS PER UNIT =====
  var participantsByUnit = {};
  for (var i = 1; i < registrationData.length; i++) {
    var unit = registrationData[i][7]; // Column H: Unit
    if (unit) {
      participantsByUnit[unit] = (participantsByUnit[unit] || 0) + 1;
    }
  }

  var unitLabels = [];
  var unitParticipants = [];
  for (var unit in participantsByUnit) {
    unitLabels.push(unit);
    unitParticipants.push(participantsByUnit[unit]);
  }

  // ===== STAFF PER DEPARTMENT (Staff Distribution chart) =====
  // Uses the department/unit-filtered staff roster, so this chart reflects
  // the same selection as the rest of the dashboard.
  var staffPerDept = {};
  for (var i = 0; i < filteredListRows.length; i++) {
    var dept = filteredListRows[i][5]; // Column F: Department
    if (dept) {
      staffPerDept[dept] = (staffPerDept[dept] || 0) + 1;
    }
  }

  var staffDeptLabels = [];
  var staffDeptCounts = [];
  for (var dept in staffPerDept) {
    staffDeptLabels.push(dept);
    staffDeptCounts.push(staffPerDept[dept]);
  }

  // ===== DEPARTMENT SUMMARY TABLE =====
  // Calculate unique participating staff per department, from the same
  // year+department/unit-filtered registrationData used above. The separate
  // staff-category filter (Nurse/MO/HCA) is layered on top of this via the
  // dedicated getDepartmentSummary endpoint, not here.
  var participatingStaffByDept = {};
  for (var i = 1; i < registrationData.length; i++) {
    var staffId = registrationData[i][3]; // Column D: Staff ID
    var dept = registrationData[i][6]; // Column G: Department
    if (staffId && dept) {
      if (!participatingStaffByDept[dept]) {
        participatingStaffByDept[dept] = {};
      }
      participatingStaffByDept[dept][staffId] = true;
    }
  }

  var departmentSummary = [];
  for (var dept in staffPerDept) {
    var totalInDept = staffPerDept[dept];
    var participatingCount = participatingStaffByDept[dept] ? Object.keys(participatingStaffByDept[dept]).length : 0;
    var nonParticipating = totalInDept - participatingCount;
    var participationRate = totalInDept > 0 ? ((participatingCount / totalInDept) * 100).toFixed(1) : 0;

    departmentSummary.push({
      department: dept,
      totalStaff: totalInDept,
      participants: participatingCount,
      participationRate: parseFloat(participationRate),
      nonParticipants: nonParticipating
    });
  }

  // Sort by participation rate (lowest first to highlight problem areas)
  departmentSummary.sort(function(a, b) {
    return a.participationRate - b.participationRate;
  });

  return createResponse({
    success: true,
    kpis: {
      totalStaff: totalStaff,
      totalEvents: totalEvents,
      totalRegistrations: totalRegistrations,
      totalParticipants: totalParticipants,
      avgCPDHours: avgCPDHours,
      actualNurseHours: actualNurseHours,
      scheduledNurseHours: scheduledNurseHours,
      cpdComplianceRate: parseFloat(cpdComplianceRate)
    },
    eventsPerMonth: {
      labels: monthLabels,
      values: monthValues
    },
    participantsPerEvent: {
      labels: eventLabels,
      values: eventParticipants
    },
    participantsPerDept: {
      labels: deptLabels,
      values: deptParticipants
    },
    participantsPerUnit: {
      labels: unitLabels,
      values: unitParticipants
    },
    staffPerDept: {
      labels: staffDeptLabels,
      values: staffDeptCounts
    },
    departmentSummary: departmentSummary,
    filterInfo: {
      selectedYear: showAllYears ? 'All' : selectedYear,
      availableYears: yearsArray,
      currentYear: currentYear,
      showAllYears: showAllYears,
      selectedDepartment: filterDepartment || 'All',
      showAllDepartments: !filterDepartment,
      availableDepartments: availableDepartments,
      selectedUnit: filterUnit || 'All',
      showAllUnits: !filterUnit,
      availableUnits: availableUnits,
      availableCourses: availableCourses
    }
  });
}

/**
 * Get the Department Summary table only, optionally restricted to a set of
 * staff categories (Medical Orderly / Healthcare Assistant / Staff Nurse -
 * see getStaffCategory) AND/OR a Department/Unit (mirrors the dashboard's
 * Department/Unit filter). Used by the Department Summary staff-category
 * filter so toggling it doesn't have to re-fetch and redraw the whole
 * dashboard (KPIs/charts), while still respecting whatever Department/Unit
 * is currently selected there.
 *
 * filterPositions: comma-separated category names (e.g. "Staff Nurse,HCA").
 * Omitted/empty means no filter - every staff member counts, including any
 * designation that doesn't map to a known category - matching the default
 * "show all" behavior of getDashboardData's departmentSummary.
 */
function getDepartmentSummary(filterYear, filterPositions, filterDepartment, filterUnit) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');
  var registrationSheet = ss.getSheetByName('registration');
  var cpdSheet = ss.getSheetByName('CPD');

  if (!listSheet || !registrationSheet || !cpdSheet) {
    return createResponse({
      success: false,
      message: 'Required sheets not found. Please ensure CPD, registration, and List sheets exist.'
    });
  }

  var listData = listSheet.getDataRange().getValues();
  var registrationData = registrationSheet.getDataRange().getValues();
  var cpdData = cpdSheet.getDataRange().getValues();

  // Determine filter year (mirrors getDashboardData's year filter)
  var currentYear = new Date().getFullYear();
  var selectedYear = filterYear ? parseInt(filterYear) : currentYear;
  var showAllYears = !filterYear;

  filterDepartment = filterDepartment ? filterDepartment.toString().trim() : '';
  filterUnit = filterUnit ? filterUnit.toString().trim() : '';

  var filteredEventIds = {};
  for (var i = 1; i < cpdData.length; i++) {
    if (cpdData[i][2]) {
      var eventYear = new Date(cpdData[i][2]).getFullYear();
      if (showAllYears || eventYear === selectedYear) {
        filteredEventIds[cpdData[i][0]] = true;
      }
    }
  }

  // Filter registrations by year and, if selected, by the REGISTRANT's own
  // Department/Unit (Columns G/H) - same approach as getDashboardData.
  var filteredRegistrationData = [registrationData[0]];
  for (var i = 1; i < registrationData.length; i++) {
    if (!filteredEventIds[registrationData[i][2]]) continue;
    var regDept = (registrationData[i][6] || '').toString().trim();
    var regUnit = (registrationData[i][7] || '').toString().trim();
    if (filterDepartment && regDept !== filterDepartment) continue;
    if (filterUnit && regUnit !== filterUnit) continue;
    filteredRegistrationData.push(registrationData[i]);
  }
  registrationData = filteredRegistrationData;

  // Parse the selected staff-category filter
  var selectedCategories = null;
  if (filterPositions) {
    selectedCategories = {};
    filterPositions.toString().split(',').forEach(function(cat) {
      cat = cat.trim();
      if (cat) selectedCategories[cat] = true;
    });
    if (Object.keys(selectedCategories).length === 0) selectedCategories = null;
  }

  function passesFilter(category) {
    return !selectedCategories || selectedCategories[category] === true;
  }

  // Staff ID -> category lookup (built once) and filtered staff-per-department
  // counts - staff must match both the category filter and the Department/Unit
  // filter (their own List sheet Columns F/G).
  var staffCategoryById = {};
  var staffPerDept = {};
  for (var i = 1; i < listData.length; i++) {
    var staffId = listData[i][0];
    var dept = listData[i][5]; // Column F: Department
    var unit = listData[i][6]; // Column G: Unit
    var category = getStaffCategory(listData[i][3]); // Column D: Designation
    if (staffId) staffCategoryById[staffId.toString()] = category;
    if (!dept || !passesFilter(category)) continue;
    if (filterDepartment && dept.toString().trim() !== filterDepartment) continue;
    if (filterUnit && (unit || '').toString().trim() !== filterUnit) continue;
    staffPerDept[dept] = (staffPerDept[dept] || 0) + 1;
  }

  var participatingStaffByDept = {};
  for (var i = 1; i < registrationData.length; i++) {
    var staffId = registrationData[i][3]; // Column D: Staff ID
    var dept = registrationData[i][6]; // Column G: Department
    if (!staffId || !dept) continue;
    var category = staffCategoryById[staffId.toString()] || 'Other';
    if (!passesFilter(category)) continue;
    if (!participatingStaffByDept[dept]) participatingStaffByDept[dept] = {};
    participatingStaffByDept[dept][staffId] = true;
  }

  var departmentSummary = [];
  for (var dept in staffPerDept) {
    var totalInDept = staffPerDept[dept];
    var participatingCount = participatingStaffByDept[dept] ? Object.keys(participatingStaffByDept[dept]).length : 0;
    var nonParticipating = totalInDept - participatingCount;
    var participationRate = totalInDept > 0 ? ((participatingCount / totalInDept) * 100).toFixed(1) : 0;

    departmentSummary.push({
      department: dept,
      totalStaff: totalInDept,
      participants: participatingCount,
      participationRate: parseFloat(participationRate),
      nonParticipants: nonParticipating
    });
  }

  departmentSummary.sort(function(a, b) {
    return a.participationRate - b.participationRate;
  });

  return createResponse({
    success: true,
    departmentSummary: departmentSummary
  });
}

/**
 * Course/Event compliance: for a course selected by Event Name (grouped
 * across every year it has run - e.g. every "Basic Life Support" CPD event
 * regardless of year counts as the same course), reports how many staff have
 * attended it at least once (Compliant) vs never attended (Non-Compliant),
 * optionally scoped to a year range and with staff excluded by Department,
 * Unit, and/or role category.
 *
 * filterCourse: exact Event Name (CPD sheet Column B) to match, case/space
 * insensitive.
 * filterYearFrom/filterYearTo: optional inclusive year bounds on the Event
 * Date (CPD sheet Column C). Omitted means no bound on that side.
 * filterExcludeDepartments/filterExcludeUnits: comma-separated Department/Unit
 * names (List sheet Columns F/G) to drop from the staff roster entirely.
 * filterExcludeCategories: comma-separated staff-category names (see
 * getStaffCategory) to drop from the roster.
 * filterExcludeAdmin: truthy to additionally drop staff whose Designation
 * doesn't map to a known category (the 'Other' bucket - e.g. admin/
 * non-clinical staff).
 * filterExpFrom/filterExpTo: optional inclusive bounds (in years) on the
 * staff member's Years of Experience (List sheet Column H) - lets a report
 * be scoped to a specific experience band, e.g. "5 to 10 years". Staff with
 * a blank/non-numeric Years of Experience are dropped whenever either bound
 * is set, since they can't be placed in the band.
 */
function getCourseCompliance(filterCourse, filterYearFrom, filterYearTo, filterExcludeDepartments, filterExcludeUnits, filterExcludeCategories, filterExcludeAdmin, filterExpFrom, filterExpTo) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');
  var registrationSheet = ss.getSheetByName('registration');
  var cpdSheet = ss.getSheetByName('CPD');

  if (!listSheet || !registrationSheet || !cpdSheet) {
    return createResponse({
      success: false,
      message: 'Required sheets not found. Please ensure CPD, registration, and List sheets exist.'
    });
  }

  filterCourse = (filterCourse || '').toString().trim();
  if (!filterCourse) {
    return createResponse({ success: false, message: 'A course must be selected.' });
  }

  var listData = listSheet.getDataRange().getValues();
  var registrationData = registrationSheet.getDataRange().getValues();
  var cpdData = cpdSheet.getDataRange().getValues();

  var yearFrom = filterYearFrom ? parseInt(filterYearFrom) : null;
  var yearTo = filterYearTo ? parseInt(filterYearTo) : null;
  var courseKey = filterCourse.toUpperCase();

  // Event IDs for every run of the selected course (matched by Event Name,
  // case-insensitive) within the optional year range.
  var matchingEventIds = {};
  for (var i = 1; i < cpdData.length; i++) {
    var eventName = (cpdData[i][1] || '').toString().trim(); // Column B: Event Name
    if (eventName.toUpperCase() !== courseKey) continue;
    if (!cpdData[i][2]) continue; // Column C: Event Date
    var eventYear = new Date(cpdData[i][2]).getFullYear();
    if (yearFrom !== null && eventYear < yearFrom) continue;
    if (yearTo !== null && eventYear > yearTo) continue;
    matchingEventIds[cpdData[i][0]] = true;
  }

  // Staff who attended at least one matching run.
  var compliantStaffIds = {};
  for (var i = 1; i < registrationData.length; i++) {
    var eventId = registrationData[i][2]; // Column C: Event ID
    var staffId = registrationData[i][3]; // Column D: Staff ID
    if (staffId && matchingEventIds[eventId]) {
      compliantStaffIds[staffId.toString()] = true;
    }
  }

  function toSet(csv) {
    var set = {};
    if (!csv) return set;
    csv.toString().split(',').forEach(function(v) {
      v = v.trim();
      if (v) set[v] = true;
    });
    return set;
  }
  var excludeDepartments = toSet(filterExcludeDepartments);
  var excludeUnits = toSet(filterExcludeUnits);
  var excludeCategories = toSet(filterExcludeCategories);
  var excludeAdmin = !!filterExcludeAdmin && filterExcludeAdmin !== '0' && filterExcludeAdmin !== 'false';
  var expFrom = (filterExpFrom !== undefined && filterExpFrom !== null && filterExpFrom !== '') ? parseFloat(filterExpFrom) : null;
  var expTo = (filterExpTo !== undefined && filterExpTo !== null && filterExpTo !== '') ? parseFloat(filterExpTo) : null;

  // Roster after exclusions, grouped by department.
  var complianceByDept = {};
  var totalStaff = 0;
  var totalCompliant = 0;

  for (var i = 1; i < listData.length; i++) {
    var staffId = listData[i][0]; // Column A: Staff ID
    var dept = (listData[i][5] || '').toString().trim(); // Column F: Department
    var unit = (listData[i][6] || '').toString().trim(); // Column G: Unit
    var category = getStaffCategory(listData[i][3]); // Column D: Designation
    var experience = parseFloat(listData[i][7]); // Column H: Years of Experience

    if (!staffId || !dept) continue;
    if (excludeDepartments[dept]) continue;
    if (unit && excludeUnits[unit]) continue;
    if (excludeCategories[category]) continue;
    if (excludeAdmin && category === 'Other') continue;
    if (expFrom !== null || expTo !== null) {
      if (isNaN(experience)) continue;
      if (expFrom !== null && experience < expFrom) continue;
      if (expTo !== null && experience > expTo) continue;
    }

    if (!complianceByDept[dept]) {
      complianceByDept[dept] = { total: 0, compliant: 0 };
    }
    complianceByDept[dept].total++;
    totalStaff++;

    if (compliantStaffIds[staffId.toString()]) {
      complianceByDept[dept].compliant++;
      totalCompliant++;
    }
  }

  var complianceByDepartment = [];
  for (var dept in complianceByDept) {
    var totalInDept = complianceByDept[dept].total;
    var compliantInDept = complianceByDept[dept].compliant;
    var nonCompliantInDept = totalInDept - compliantInDept;
    var complianceRate = totalInDept > 0 ? ((compliantInDept / totalInDept) * 100).toFixed(1) : 0;

    complianceByDepartment.push({
      department: dept,
      totalStaff: totalInDept,
      compliant: compliantInDept,
      nonCompliant: nonCompliantInDept,
      complianceRate: parseFloat(complianceRate)
    });
  }

  complianceByDepartment.sort(function(a, b) {
    return a.complianceRate - b.complianceRate;
  });

  var overallRate = totalStaff > 0 ? ((totalCompliant / totalStaff) * 100).toFixed(1) : 0;

  return createResponse({
    success: true,
    course: filterCourse,
    compliance: {
      totalStaff: totalStaff,
      compliant: totalCompliant,
      nonCompliant: totalStaff - totalCompliant,
      complianceRate: parseFloat(overallRate)
    },
    complianceByDepartment: complianceByDepartment
  });
}

// Get board of leaders
function getBoardOfLeaders() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found'
    });
  }

  var data = listSheet.getDataRange().getValues();
  var leaders = [];

  for (var i = 1; i < data.length; i++) {
    // Column O (index 14) contains Leadership Role
    if (data[i][14] === 'Yes' || data[i][14] === 'YES' || data[i][14] === true) {
      leaders.push({
        name: data[i][1] || '',
        designation: data[i][3] || '',
        department: data[i][5] || '',
        email: data[i][8] || '',
        phone: data[i][9] || ''
      });
    }
  }

  return createResponse({
    success: true,
    leaders: leaders
  });
}

// Get active announcements
function getAnnouncements() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var announcementSheet = ss.getSheetByName('Announcements');

  if (!announcementSheet) {
    return createResponse({
      success: false,
      message: 'Announcements sheet not found'
    });
  }

  var data = announcementSheet.getDataRange().getValues();
  var announcements = [];
  var today = new Date();
  today.setHours(0, 0, 0, 0);

  // Skip header row
  for (var i = 1; i < data.length; i++) {
    var status = data[i][5]; // Column F: Status
    var expiryDate = data[i][4]; // Column E: Expiry Date

    // Only show active announcements that haven't expired
    if (status === 'Active' || status === 'active') {
      var isExpired = false;
      if (expiryDate) {
        var expiry = new Date(expiryDate);
        expiry.setHours(0, 0, 0, 0);
        isExpired = expiry < today;
      }

      if (!isExpired) {
        announcements.push({
          id: data[i][0] || '',
          title: data[i][1] || '',
          message: data[i][2] || '',
          priority: data[i][3] || 'Normal',
          expiryDate: data[i][4] ? formatDate(data[i][4]) : '',
          createdDate: data[i][6] ? formatDate(data[i][6]) : '',
          createdBy: data[i][7] || ''
        });
      }
    }
  }

  // Sort by priority (High first) and then by date (newest first)
  announcements.sort(function(a, b) {
    var priorityOrder = {'High': 1, 'Medium': 2, 'Normal': 3, 'Low': 4};
    var aPriority = priorityOrder[a.priority] || 3;
    var bPriority = priorityOrder[b.priority] || 3;

    if (aPriority !== bPriority) {
      return aPriority - bPriority;
    }
    return new Date(b.createdDate) - new Date(a.createdDate);
  });

  return createResponse({
    success: true,
    count: announcements.length,
    announcements: announcements
  });
}

/**
 * Update staff profile (email and phone only)
 */
function updateProfile(staffId, email, phone) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var listSheet = ss.getSheetByName('List');

    if (!listSheet) {
      return createResponse({
        success: false,
        message: 'List sheet not found'
      });
    }

    // Validation
    if (!staffId || !email || !phone) {
      return createResponse({
        success: false,
        message: 'Staff ID, email, and phone are required'
      });
    }

    // Get all data
    var data = listSheet.getDataRange().getValues();
    var headers = data[0];

    // Find column indices
    var staffIdCol = headers.indexOf('Staff ID');
    var emailCol = headers.indexOf('Email');
    var phoneCol = headers.indexOf('Phone');

    if (staffIdCol === -1 || emailCol === -1 || phoneCol === -1) {
      return createResponse({
        success: false,
        message: 'Required columns not found in List sheet'
      });
    }

    // Find the staff member
    var staffRow = -1;
    for (var i = 1; i < data.length; i++) {
      if (data[i][staffIdCol].toString() === staffId.toString()) {
        staffRow = i;
        break;
      }
    }

    if (staffRow === -1) {
      return createResponse({
        success: false,
        message: 'Staff member not found'
      });
    }

    // Update email and phone (columns are 0-indexed in array, but 1-indexed in sheet)
    listSheet.getRange(staffRow + 1, emailCol + 1).setValue(email);
    listSheet.getRange(staffRow + 1, phoneCol + 1).setValue(phone);

    return createResponse({
      success: true,
      message: 'Profile updated successfully',
      data: {
        staffId: staffId,
        email: email,
        phone: phone
      }
    });

  } catch (error) {
    console.error('Error updating profile:', error);
    return createResponse({
      success: false,
      message: 'Error updating profile: ' + error.toString()
    });
  }
}

/**
 * Create new CPD event
 */
function createEvent(params) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var cpdSheet = ss.getSheetByName('CPD');

    if (!cpdSheet) {
      return createResponse({
        success: false,
        message: 'CPD sheet not found'
      });
    }

    // Validation
    if (!params.eventId || !params.eventName || !params.eventDate ||
        !params.endDate || !params.duration || !params.department ||
        !params.maxCapacity || !params.approvalStatus) {
      return createResponse({
        success: false,
        message: 'Missing required fields'
      });
    }

    if (new Date(params.endDate) < new Date(params.eventDate)) {
      return createResponse({
        success: false,
        message: 'End Date cannot be before Start Date'
      });
    }

    // Check if event ID already exists (normalized, so "EVT500" and
    // "evt500 " are caught as the same ID - this is exactly the kind of
    // duplicate that made two different sessions' attendance mix together).
    var data = cpdSheet.getDataRange().getValues();
    var normalizedNewId = normalizeId(params.eventId);
    for (var i = 1; i < data.length; i++) {
      if (normalizeId(data[i][0]) === normalizedNewId) {
        return createResponse({
          success: false,
          message: 'Event ID already exists. Please use a unique ID.'
        });
      }
    }

    // Prepare new row data (matching CPD sheet structure)
    var newRow = [
      params.eventId,              // Column A: Event ID
      params.eventName,            // Column B: Event Name
      params.eventDate,            // Column C: Event Date
      parseFloat(params.duration), // Column D: Duration
      params.department,           // Column E: Department
      params.unit || '',           // Column F: Unit
      parseInt(params.maxCapacity),// Column G: Max Capacity
      0,                           // Column H: Current Registrations (starts at 0)
      params.approvalStatus,       // Column I: Approval Status
      params.description || '',    // Column J: Description
      params.venue || '',          // Column K: Venue
      params.facilitator || '',    // Column L: Facilitator
      params.endDate               // Column M: End Date
    ];

    // Append new row
    cpdSheet.appendRow(newRow);

    return createResponse({
      success: true,
      message: 'CPD event created successfully',
      data: {
        eventId: params.eventId,
        eventName: params.eventName
      }
    });

  } catch (error) {
    console.error('Error creating event:', error);
    return createResponse({
      success: false,
      message: 'Error creating event: ' + error.toString()
    });
  }
}

/**
 * Updates an existing CPD event in place (Admin/Moderator, via the Manage
 * Events page). Locates the row by params.originalEventId (the Event ID the
 * row had before this edit) so the Event ID itself can be changed - this is
 * the fix path for two sessions that were mistakenly given the same Event
 * ID (see searchAttendanceEvents's duplicate-ID detection): give one of them
 * a new, unique ID here.
 */
function updateEvent(params) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var cpdSheet = ss.getSheetByName('CPD');

    if (!cpdSheet) {
      return createResponse({
        success: false,
        message: 'CPD sheet not found'
      });
    }

    if (!params.originalEventId || !params.eventId || !params.eventName || !params.eventDate ||
        !params.endDate || !params.duration || !params.department ||
        !params.maxCapacity || !params.approvalStatus) {
      return createResponse({
        success: false,
        message: 'Missing required fields'
      });
    }

    if (new Date(params.endDate) < new Date(params.eventDate)) {
      return createResponse({
        success: false,
        message: 'End Date cannot be before Start Date'
      });
    }

    var data = cpdSheet.getDataRange().getValues();
    var normalizedOriginalId = normalizeId(params.originalEventId);
    var normalizedNewId = normalizeId(params.eventId);
    var rowIndex = -1;

    for (var i = 1; i < data.length; i++) {
      if (normalizeId(data[i][0]) === normalizedOriginalId) {
        rowIndex = i;
        break;
      }
    }

    if (rowIndex === -1) {
      return createResponse({
        success: false,
        message: 'Event not found'
      });
    }

    // If the Event ID is being changed, make sure it doesn't collide with
    // a DIFFERENT existing event (the row being edited itself is excluded).
    if (normalizedNewId !== normalizedOriginalId) {
      for (var j = 1; j < data.length; j++) {
        if (j === rowIndex) continue;
        if (normalizeId(data[j][0]) === normalizedNewId) {
          return createResponse({
            success: false,
            message: 'Event ID already exists. Please use a unique ID.'
          });
        }
      }
    }

    var updatedRow = [
      params.eventId,                        // Column A: Event ID
      params.eventName,                      // Column B: Event Name
      params.eventDate,                      // Column C: Event Date
      parseFloat(params.duration),           // Column D: Duration
      params.department,                     // Column E: Department
      params.unit || '',                     // Column F: Unit
      parseInt(params.maxCapacity, 10),      // Column G: Max Capacity
      data[rowIndex][7] || 0,                // Column H: Current Registrations (unchanged)
      params.approvalStatus,                 // Column I: Approval Status
      params.description || '',              // Column J: Description
      params.venue || '',                    // Column K: Venue
      params.facilitator || '',              // Column L: Facilitator
      params.endDate                         // Column M: End Date
    ];

    cpdSheet.getRange(rowIndex + 1, 1, 1, updatedRow.length).setValues([updatedRow]);

    var message = 'CPD event updated successfully';

    // If the Event ID changed, carry registration/attendance rows over to
    // the new ID - but ONLY when it's safe to do so.
    if (normalizedNewId !== normalizedOriginalId) {
      // Was the old ID shared by another CPD row (the exact duplicate-ID
      // situation this rename is likely fixing)? If so, a registration row
      // under the old ID can't be safely attributed to this session vs the
      // other one - registration has no date of its own to disambiguate by -
      // so registrations are left untouched and the admin is told why.
      var oldIdStillSharedByAnotherEvent = false;
      for (var k = 1; k < data.length; k++) {
        if (k === rowIndex) continue;
        if (normalizeId(data[k][0]) === normalizedOriginalId) {
          oldIdStillSharedByAnotherEvent = true;
          break;
        }
      }

      if (!oldIdStillSharedByAnotherEvent) {
        var registrationSheet = ss.getSheetByName('registration');
        if (registrationSheet) {
          var regData = registrationSheet.getDataRange().getValues();
          for (var r = 1; r < regData.length; r++) {
            if (normalizeId(regData[r][2]) === normalizedOriginalId) {
              registrationSheet.getRange(r + 1, 3).setValue(params.eventId);
            }
          }
        }
      } else {
        message += '. Note: the old Event ID was shared by another session, so existing registrations were NOT moved automatically (there is no way to tell which session each registrant belongs to) - please review the "registration" sheet manually if needed.';
      }

      // Attendance rows DO carry their own date, so they can always be
      // safely scoped to just this event's date - even when the old ID was
      // shared by another session, only that OTHER session's attendance
      // (a different date) is left alone.
      var attendanceSheet = ss.getSheetByName('Attendance');
      if (attendanceSheet) {
        var attData = attendanceSheet.getDataRange().getValues();
        var thisEventDate = normalizeDateString(params.eventDate);
        for (var a = 1; a < attData.length; a++) {
          if (normalizeId(attData[a][2]) === normalizedOriginalId && normalizeDateString(attData[a][4]) === thisEventDate) {
            attendanceSheet.getRange(a + 1, 3).setValue(params.eventId);
          }
        }
      }
    }

    return createResponse({
      success: true,
      message: message,
      data: {
        eventId: params.eventId,
        eventName: params.eventName
      }
    });

  } catch (error) {
    console.error('Error updating event:', error);
    return createResponse({
      success: false,
      message: 'Error updating event: ' + error.toString()
    });
  }
}

/**
 * Create new announcement
 */
function createAnnouncement(params) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var announcementSheet = ss.getSheetByName('Announcements');

    if (!announcementSheet) {
      return createResponse({
        success: false,
        message: 'Announcements sheet not found. Please create it first.'
      });
    }

    // Validation
    if (!params.id || !params.title || !params.message ||
        !params.priority || !params.expiryDate || !params.status) {
      return createResponse({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Check if announcement ID already exists
    var data = announcementSheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === params.id) {
        return createResponse({
          success: false,
          message: 'Announcement ID already exists. Please use a unique ID.'
        });
      }
    }

    // Prepare new row data (matching Announcements sheet structure)
    var today = new Date();
    var newRow = [
      params.id,                   // Column A: ID
      params.title,                // Column B: Title
      params.message,              // Column C: Message
      params.priority,             // Column D: Priority
      params.expiryDate,           // Column E: Expiry Date
      params.status,               // Column F: Status
      today.toISOString().split('T')[0], // Column G: Created Date
      params.createdBy || 'Admin'  // Column H: Created By
    ];

    // Append new row
    announcementSheet.appendRow(newRow);

    return createResponse({
      success: true,
      message: 'Announcement created successfully',
      data: {
        id: params.id,
        title: params.title
      }
    });

  } catch (error) {
    console.error('Error creating announcement:', error);
    return createResponse({
      success: false,
      message: 'Error creating announcement: ' + error.toString()
    });
  }
}

// Helper function to update event registration count
function updateEventRegistrationCount(cpdSheet, eventId) {
  var data = cpdSheet.getDataRange().getValues();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var registrationSheet = ss.getSheetByName('registration');

  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === eventId) {
      // Count registrations for this event
      var regData = registrationSheet.getDataRange().getValues();
      var count = 0;
      for (var j = 1; j < regData.length; j++) {
        if (regData[j][2] === eventId) {
          count++;
        }
      }

      // Update the count in column H (index 7)
      cpdSheet.getRange(i + 1, 8).setValue(count);
      break;
    }
  }
}

// Helper function to create JSON response
// ===== AUTHENTICATION & AUTHORIZATION =====

/**
 * Login function - Authenticates user by Staff ID
 * Returns user data and role from List sheet
 */
function login(staffId) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var listSheet = ss.getSheetByName('List');

  if (!listSheet) {
    return createResponse({
      success: false,
      message: 'List sheet not found'
    });
  }

  if (!staffId) {
    return createResponse({
      success: false,
      message: 'Staff ID is required'
    });
  }

  var data = listSheet.getDataRange().getValues();

  // Find staff by ID (Column A)
  for (var i = 1; i < data.length; i++) {
    if (data[i][0].toString() === staffId.toString()) {
      var leadershipRole = data[i][14] || ''; // Column O: Leadership Role
      var role = determineRole(leadershipRole);

      return createResponse({
        success: true,
        user: {
          staffId: data[i][0],        // Column A: Staff ID
          name: data[i][1],            // Column B: Name
          email: data[i][8],           // Column I: Email (index 8)
          phone: data[i][9],           // Column J: Phone (index 9)
          designation: data[i][4],     // Column E: Designation
          department: data[i][5],      // Column F: Department
          unit: data[i][6],            // Column G: Unit
          leadershipRole: leadershipRole,
          role: role,
          permissions: getPermissions(role)
        }
      });
    }
  }

  return createResponse({
    success: false,
    message: 'Staff ID not found. Please check your ID and try again.'
  });
}

/**
 * Determine role based on Leadership Role column
 * Admin, Moderator, Leader, or User (default)
 */
function determineRole(leadershipRole) {
  if (!leadershipRole) return 'User';

  var role = leadershipRole.toString().trim().toLowerCase();

  if (role === 'admin') return 'Admin';
  if (role === 'moderator') return 'Moderator';
  if (role === 'leader') return 'Leader';

  return 'User';
}

/**
 * Get permissions for each role
 */
function getPermissions(role) {
  var permissions = {
    'Admin': {
      canViewMainPage: true,
      canViewDashboard: true,
      canViewCalendar: true,
      canRegister: true,
      canEdit: true,
      canModify: true,
      canViewReports: true,
      canViewLeaders: true,
      canTrackAttendance: true,
      canManageEvents: true,
      canManageStaff: true,
      canViewMyCpdReport: true,
      departmentRestricted: false,
      description: 'Full access to all features'
    },
    'Moderator': {
      canViewMainPage: true,
      canViewDashboard: true,
      canViewCalendar: true,
      canRegister: false,
      canEdit: false,
      canModify: false,
      canViewReports: true,
      canViewLeaders: true,
      canTrackAttendance: true,
      canManageEvents: true,
      canManageStaff: true,
      canViewMyCpdReport: true,
      departmentRestricted: false,
      description: 'Can review Main Page, Dashboard, and Calendar only'
    },
    'Leader': {
      canViewMainPage: true,
      canViewDashboard: false,
      canViewCalendar: true,
      canRegister: true,
      canEdit: false,
      canModify: false,
      canViewReports: false,
      canViewLeaders: true,
      canTrackAttendance: false,
      canManageEvents: false,
      canManageStaff: false,
      canViewMyCpdReport: true,
      departmentRestricted: true,
      description: 'Can view Main Page, Calendar, and register staff from own department only'
    },
    'User': {
      canViewMainPage: true,
      canViewDashboard: false,
      canViewCalendar: false,
      canRegister: false,
      canEdit: false,
      canModify: false,
      canViewReports: false,
      canViewLeaders: false,
      canTrackAttendance: false,
      canManageEvents: false,
      canManageStaff: false,
      canViewMyCpdReport: true,
      description: 'Can only view Main Page'
    }
  };

  return permissions[role] || permissions['User'];
}

// ===== END AUTHENTICATION =====

function createResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// Helper function to format date
function formatDate(date) {
  if (!date) return '';
  var year = date.getFullYear();
  var month = padLeft(date.getMonth() + 1, 2);
  var day = padLeft(date.getDate(), 2);
  return year + '-' + month + '-' + day;
}

/**
 * Normalizes any value from the Attendance sheet's Date column (or a date
 * param passed into these functions) to a plain 'yyyy-MM-dd' string, so
 * matching never depends on exactly how the cell was written. A cell typed
 * by hand in Sheets is auto-converted to a real Date object (whose
 * toString() looks like "Sat Jun 29 2024 00:00:00 GMT..." - never equal to
 * a 'yyyy-MM-dd' string), while a cell written by saveAttendance() is a
 * plain 'yyyy-MM-dd' string already. Without this, attendance recorded by
 * hand (or any value Date-wrapped by Sheets) would silently fail to match
 * and appear as if it had never been filled in.
 */
function normalizeDateString(value) {
  if (!value) return '';
  if (Object.prototype.toString.call(value) === '[object Date]') {
    return formatDate(value);
  }
  var str = value.toString().trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.substring(0, 10);
  var parsed = new Date(str);
  if (!isNaN(parsed.getTime())) return formatDate(parsed);
  return str;
}

/**
 * Normalizes an ID-like value (Event ID, Staff ID) for comparison/keying -
 * stringifies, trims, and lowercases it. IDs are typed by hand into Sheets
 * in various places, so a stray trailing space or a different letter case
 * between where an ID was first entered (List/CPD sheet) and where it was
 * typed again (a manually-filled Attendance row) is enough for a strict
 * `===`/object-key match to silently miss, making already-recorded
 * attendance look blank even though the row is really there.
 */
function normalizeId(value) {
  return (value === null || value === undefined) ? '' : value.toString().trim().toLowerCase();
}

// Helper function to pad numbers with leading zeros
function padLeft(num, size) {
  var s = num + '';
  while (s.length < size) s = '0' + s;
  return s;
}

// Test function - Run this to verify setup
function testSetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var requiredSheets = ['CPD', 'registration', 'List'];
  var missing = [];

  requiredSheets.forEach(function(sheetName) {
    if (!ss.getSheetByName(sheetName)) {
      missing.push(sheetName);
    }
  });

  if (missing.length > 0) {
    Logger.log('⚠️ Missing sheets: ' + missing.join(', '));
    Logger.log('Please create these sheets before deploying the web app.');
  } else {
    Logger.log('✅ All required sheets found!');
    Logger.log('You can now deploy this as a Web App.');
  }
}
