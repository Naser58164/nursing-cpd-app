// Configuration File
// Replace the API_URL with your deployed Google Apps Script Web App URL

const CONFIG = {
    // 🔧 IMPORTANT: Replace this with your Google Apps Script deployment URL
    API_URL: 'https://script.google.com/macros/s/AKfycbwcJ-1cte2dNAvQXrMGjFjM34Wka373mb5MGotbw1Wyn2a_3i-d5GcIziiNzFHbPWC4uQ/exec',
    
    // Application Settings
    APP_NAME: 'Nursing CPD Portal',
    HOSPITAL_NAME: 'Nizwa Hospital',
    
    // Feature Flags
    FEATURES: {
        EVENT_REGISTRATION: true,
        DASHBOARD_ANALYTICS: true,
        BOARD_OF_LEADERS: true,
        EMAIL_NOTIFICATIONS: false, // Enable when email functionality is added
    },
    
    // UI Settings
    UI: {
        EVENTS_PER_PAGE: 50,
        DEFAULT_DEPARTMENT: '',
        CALENDAR_VIEW: 'dayGridMonth', // dayGridMonth, timeGridWeek, timeGridDay
    },
    
    // Validation Rules
    VALIDATION: {
        STAFF_ID_MIN_LENGTH: 2,
        STAFF_ID_MAX_LENGTH: 10,
    },
    
    // API Endpoints (actions)
    ENDPOINTS: {
        LOGIN: 'login',
        GET_EVENTS: 'getUpcomingEvents',
        REGISTER_STAFF: 'registerStaff',
        REGISTER_MULTIPLE_STAFF: 'registerMultipleStaff',
        GET_DASHBOARD: 'getDashboardData',
        GET_DEPARTMENT_SUMMARY: 'getDepartmentSummary',
        GET_COURSE_COMPLIANCE: 'getCourseCompliance',
        GET_STAFF: 'getStaffDetails',
        GET_STAFF_BY_DEPARTMENT: 'getStaffByDepartment',
        GET_ALL_STAFF: 'getAllStaff',
        GET_ATTENDANCE_YEARS: 'getAttendanceYears',
        GET_TODAYS_ATTENDANCE_EVENTS: 'getTodaysEventsForAttendance',
        SEARCH_ATTENDANCE_EVENTS: 'searchAttendanceEvents',
        GET_EVENT_ATTENDANCE_ROSTER: 'getEventAttendanceRoster',
        SAVE_ATTENDANCE: 'saveAttendance',
        GET_MY_CPD_REPORT: 'getMyCpdReport',
        ADD_STAFF: 'addStaff',
        IMPORT_STAFF_CSV: 'importStaffCsv',
        GET_LEADERS: 'getBoardOfLeaders',
        GET_ANNOUNCEMENTS: 'getAnnouncements',
        UPDATE_PROFILE: 'updateProfile',
        CREATE_EVENT: 'createEvent',
        UPDATE_EVENT: 'updateEvent',
        CREATE_ANNOUNCEMENT: 'createAnnouncement'
    }
};

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG;
}
