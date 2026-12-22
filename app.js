// Main Application Logic
class NursingCPDApp {
    constructor() {
        this.currentSection = 'main-page';
        this.events = [];
        this.calendar = null;
        this.charts = {};
        this.eventModal = null;
        this.attendanceYearAllEvents = [];
        this.attendanceYearEventsList = [];
        this.manageEventsAllEvents = [];
        this.manageEventsCurrentList = [];
        this.init();
    }

    init() {
        console.log('🚀 Initializing Nursing CPD Portal...');
        this.setupEventListeners();
        this.loadInitialData();
        this.initBootstrapComponents();
    }

    initBootstrapComponents() {
        // Initialize Bootstrap modal
        const modalElement = document.getElementById('eventModal');
        if (modalElement && typeof bootstrap !== 'undefined') {
            this.eventModal = new bootstrap.Modal(modalElement);
        }
    }

    setupEventListeners() {
        // Registration form
        const regForm = document.getElementById('cpd-registration-form');
        if (regForm) {
            regForm.addEventListener('submit', (e) => this.handleRegistration(e));
        }

        // Add Staff form
        const addStaffForm = document.getElementById('add-staff-form');
        if (addStaffForm) {
            addStaffForm.addEventListener('submit', (e) => this.handleAddStaff(e));
        }

        // Search and filters
        const searchInput = document.getElementById('search-events');
        if (searchInput) {
            searchInput.addEventListener('input', () => this.filterEvents());
        }

        const deptFilter = document.getElementById('filter-department');
        if (deptFilter) {
            deptFilter.addEventListener('change', () => this.filterEvents());
        }

        const statusFilter = document.getElementById('filter-status');
        if (statusFilter) {
            statusFilter.addEventListener('change', () => this.filterEvents());
        }
    }

    async loadInitialData() {
        await this.loadEvents();
        // Load announcements and leaders on main page
        this.loadAnnouncements();
        this.loadLeaders();
    }

    // Navigation
    showSection(sectionId) {
        // Map old section IDs to Bootstrap section IDs
        const sectionMap = {
            'events': 'main-page',
            'register': 'registration',
            'calendar': 'calendar',
            'dashboard': 'dashboard',
            'leaders': 'leaders'
        };
        
        const targetSection = sectionMap[sectionId] || sectionId;
        
        // Update active section
        document.querySelectorAll('main section').forEach(section => {
            section.classList.remove('active');
        });
        
        const sectionElement = document.getElementById(targetSection);
        if (sectionElement) {
            sectionElement.classList.add('active');
        }

        // Update active nav button in sidebar
        document.querySelectorAll('.sidebar .nav-link').forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('data-section') === targetSection) {
                link.classList.add('active');
            }
        });

        this.currentSection = targetSection;

        // Load section-specific data
        if (targetSection === 'calendar' && !window.calendarInitialized) {
            this.initCalendar();
        } else if (targetSection === 'dashboard') {
            this.loadDashboard();
        } else if (targetSection === 'leaders') {
            this.loadLeaders();
        } else if (targetSection === 'announcements') {
            this.loadAnnouncements();
        }
    }

    toggleMobileMenu() {
        const menu = document.getElementById('mobileMenu');
        if (menu) {
            menu.classList.toggle('active');
        }
    }

    // Events Management
    async loadEvents() {
        const loadingEl = document.getElementById('events-loading');
        const gridEl = document.getElementById('event-list');
        const noEventsEl = document.getElementById('no-events');

        try {
            if (loadingEl) loadingEl.style.display = 'block';
            if (noEventsEl) noEventsEl.style.display = 'none';

            const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_EVENTS}`);
            const data = await response.json();

            if (data.success && data.events) {
                // Filter to show only today and future events
                const today = new Date();
                today.setHours(0, 0, 0, 0); // Set to start of day for comparison
                
                const upcomingEvents = data.events.filter(event => {
                    const eventDate = new Date(event.eventDate);
                    eventDate.setHours(0, 0, 0, 0);
                    return eventDate >= today; // Only events from today onwards
                });

                this.events = upcomingEvents;
                this.displayEvents(upcomingEvents);
                this.populateEventDropdown(upcomingEvents);
                this.populateDepartmentFilter(upcomingEvents);
            } else {
                throw new Error(data.message || 'Failed to load events');
            }
        } catch (error) {
            console.error('Error loading events:', error);
            if (gridEl) {
                gridEl.innerHTML = `
                    <div class="col-12">
                        <div class="alert alert-danger" role="alert">
                            <i class="fas fa-exclamation-triangle"></i>
                            <strong>Error loading events.</strong> Please check your API configuration and try again.
                        </div>
                    </div>
                `;
            }
        } finally {
            if (loadingEl) loadingEl.style.display = 'none';
        }
    }

    displayEvents(events) {
        const gridEl = document.getElementById('event-list');
        const noEventsEl = document.getElementById('no-events');

        if (!gridEl) return;

        gridEl.innerHTML = '';

        if (!events || events.length === 0) {
            if (noEventsEl) noEventsEl.style.display = 'block';
            return;
        }

        if (noEventsEl) noEventsEl.style.display = 'none';

        events.forEach(event => {
            const card = this.createEventCard(event);
            gridEl.appendChild(card);
        });
    }

    createEventCard(event) {
        const card = document.createElement('div');
        card.className = 'col-md-4 mb-3';

        const availability = (event.maxCapacity || 0) - (event.currentRegistrations || 0);
        const statusClass = event.approvalStatus === 'Approved' ? 'success' : 'warning';
        const availabilityColor = availability > 10 ? 'success' : availability > 0 ? 'warning' : 'danger';

        card.innerHTML = `
            <div class="card card-cpd shadow-sm h-100">
                <div class="card-body">
                    <h5 class="card-title">${this.escapeHtml(event.eventName || 'Untitled Event')}</h5>
                    <h6 class="card-subtitle mb-3 text-muted">
                        <i class="fas fa-calendar"></i> ${this.formatDate(event.eventDate)} | 
                        <i class="fas fa-clock"></i> ${event.duration || 'TBA'} hours
                    </h6>
                    <p class="card-text">
                        <strong><i class="fas fa-map-marker-alt"></i> Venue:</strong> ${this.escapeHtml(event.venue || 'TBA')}<br>
                        <strong><i class="fas fa-chalkboard-teacher"></i> Facilitator:</strong> ${this.escapeHtml(event.facilitator || 'TBA')}<br>
                        <strong><i class="fas fa-building"></i> Department:</strong> ${this.escapeHtml(event.department || 'All')}<br>
                        <strong><i class="fas fa-users"></i> Available:</strong> 
                        <span class="badge bg-${availabilityColor}">${availability} / ${event.maxCapacity || 'Unlimited'}</span>
                    </p>
                    <p class="card-text">
                        Status: <span class="badge bg-${statusClass}">${this.escapeHtml(event.approvalStatus || 'Pending')}</span>
                    </p>
                    <div class="d-grid gap-2">
                        <button class="btn btn-primary btn-sm" onclick="app.quickRegister('${event.eventId}')">
                            <i class="fas fa-user-plus"></i> Register Now
                        </button>
                        <button class="btn btn-outline-secondary btn-sm" onclick="app.showEventDetails('${event.eventId}')">
                            <i class="fas fa-info-circle"></i> View Details
                        </button>
                    </div>
                </div>
            </div>
        `;

        return card;
    }

    populateEventDropdown(events) {
        const select = document.getElementById('cpdEvent');
        if (!select) return;

        select.innerHTML = '<option value="">Select an upcoming event...</option>';

        events.forEach(event => {
            const option = document.createElement('option');
            option.value = event.eventId;
            option.textContent = `${event.eventName} - ${this.formatDate(event.eventDate)}`;
            option.dataset.eventData = JSON.stringify(event);
            select.appendChild(option);
        });
    }

    populateDepartmentFilter(events) {
        const filter = document.getElementById('filter-department');
        if (!filter) return;

        const departments = [...new Set(events.map(e => e.department).filter(d => d))];
        
        filter.innerHTML = '<option value="">All Departments</option>';
        departments.forEach(dept => {
            const option = document.createElement('option');
            option.value = dept;
            option.textContent = dept;
            filter.appendChild(option);
        });
    }

    filterEvents() {
        const searchTerm = document.getElementById('search-events')?.value.toLowerCase() || '';
        const deptFilter = document.getElementById('filter-department')?.value || '';
        const statusFilter = document.getElementById('filter-status')?.value || '';

        const filtered = this.events.filter(event => {
            const matchesSearch = !searchTerm || 
                (event.eventName || '').toLowerCase().includes(searchTerm) ||
                (event.description || '').toLowerCase().includes(searchTerm) ||
                (event.facilitator || '').toLowerCase().includes(searchTerm);

            const matchesDept = !deptFilter || event.department === deptFilter;
            const matchesStatus = !statusFilter || event.approvalStatus === statusFilter;

            return matchesSearch && matchesDept && matchesStatus;
        });

        this.displayEvents(filtered);
    }

    quickRegister(eventId) {
        // Switch to registration section
        document.querySelectorAll('.sidebar .nav-link').forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('data-section') === 'registration') {
                link.classList.add('active');
            }
        });
        
        document.querySelectorAll('main section').forEach(section => {
            section.classList.remove('active');
        });
        document.getElementById('registration').classList.add('active');
        
        // Set the event
        const select = document.getElementById('cpdEvent');
        if (select) {
            select.value = eventId;
        }

        // Load the participant checklist if this is the first time the
        // Registration section has been shown (mirrors the sidebar nav-link
        // handlers in index.html, which this shortcut bypasses).
        if (!window.registrationStaffListLoaded) {
            window.registrationStaffListLoaded = true;
            this.loadRegistrationStaffList();
        }

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    showEventDetails(eventId) {
        const event = this.events.find(e => e.eventId === eventId);
        if (!event) return;

        const content = document.getElementById('event-modal-content');
        const availability = (event.maxCapacity || 0) - (event.currentRegistrations || 0);
        const statusClass = event.approvalStatus === 'Approved' ? 'success' : 'warning';

        content.innerHTML = `
            <h4>${this.escapeHtml(event.eventName)}</h4>
            <div class="mb-3">
                <span class="badge bg-${statusClass} fs-6">
                    ${this.escapeHtml(event.approvalStatus || 'Pending')}
                </span>
            </div>
            
            <div class="row">
                <div class="col-md-6">
                    <p><strong><i class="fas fa-calendar text-primary"></i> Date:</strong><br>${this.formatDate(event.eventDate)}</p>
                    <p><strong><i class="fas fa-clock text-primary"></i> Duration:</strong><br>${event.duration || 'TBA'} hours</p>
                    <p><strong><i class="fas fa-map-marker-alt text-primary"></i> Venue:</strong><br>${this.escapeHtml(event.venue || 'TBA')}</p>
                </div>
                <div class="col-md-6">
                    <p><strong><i class="fas fa-chalkboard-teacher text-primary"></i> Facilitator:</strong><br>${this.escapeHtml(event.facilitator || 'TBA')}</p>
                    <p><strong><i class="fas fa-building text-primary"></i> Department:</strong><br>${this.escapeHtml(event.department || 'All Departments')}</p>
                    <p><strong><i class="fas fa-hospital text-primary"></i> Unit:</strong><br>${this.escapeHtml(event.unit || 'All Units')}</p>
                </div>
            </div>

            <hr>

            <div class="alert alert-info">
                <p class="mb-1"><strong><i class="fas fa-users"></i> Capacity:</strong> ${event.currentRegistrations || 0} / ${event.maxCapacity || 'Unlimited'} registered</p>
                <p class="mb-0"><strong><i class="fas fa-check-circle"></i> Available Seats:</strong> ${availability > 0 ? availability : 'Full'}</p>
            </div>

            ${event.description ? `
                <div class="mt-3">
                    <h5><i class="fas fa-info-circle"></i> Description</h5>
                    <p>${this.escapeHtml(event.description)}</p>
                </div>
            ` : ''}

            <div class="d-grid gap-2 mt-4">
                <button class="btn btn-primary btn-lg" onclick="app.quickRegister('${event.eventId}'); app.closeEventModal();">
                    <i class="fas fa-user-plus"></i> Register for This Event
                </button>
            </div>
        `;

        if (this.eventModal) {
            this.eventModal.show();
        }
    }

    closeEventModal() {
        if (this.eventModal) {
            this.eventModal.hide();
        }
    }

    // Registration
    // ===== Bulk CPD Registration =====
    // Lets an admin register several participants for the same event in one
    // submission, via a searchable checklist of staff and/or a free-text
    // list of Staff IDs - either or both can be used together.

    async loadRegistrationStaffList() {
        const container = document.getElementById('staff-checklist');
        if (!container) return;

        const currentUser = authManager.getUser();
        const isRestricted = !!(currentUser && currentUser.permissions && currentUser.permissions.departmentRestricted);

        try {
            let staffList = [];
            if (isRestricted && currentUser.department) {
                const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_STAFF_BY_DEPARTMENT}&department=${encodeURIComponent(currentUser.department)}`);
                const data = await response.json();
                if (data.success && data.staff) staffList = data.staff;
            } else {
                const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_ALL_STAFF}`);
                const data = await response.json();
                if (data.success && data.staff) staffList = data.staff;
            }

            this.renderRegistrationStaffChecklist(staffList);
        } catch (error) {
            console.error('Error loading staff list:', error);
            container.innerHTML = '<div class="text-danger small">Failed to load staff list. You can still enter Staff IDs manually below.</div>';
        }
    }

    renderRegistrationStaffChecklist(staffList) {
        const container = document.getElementById('staff-checklist');
        if (!container) return;

        if (!staffList || staffList.length === 0) {
            container.innerHTML = '<div class="text-muted small">No staff available.</div>';
            return;
        }

        container.innerHTML = staffList.map((staff, index) => {
            const searchKey = `${staff.name || ''} ${staff.staffId || ''}`.toLowerCase();
            const deptSuffix = staff.department ? ` \u2013 ${this.escapeHtml(staff.department)}` : '';
            return `
                <div class="form-check registration-staff-row" data-search="${this.escapeHtml(searchKey)}">
                    <input class="form-check-input registration-staff-checkbox" type="checkbox" value="${this.escapeHtml(staff.staffId)}" id="reg-staff-${index}" onchange="app.updateSelectedParticipantsCount()">
                    <label class="form-check-label small" for="reg-staff-${index}">
                        ${this.escapeHtml(staff.name)} <span class="text-muted">(${this.escapeHtml(staff.staffId)}${deptSuffix})</span>
                    </label>
                </div>
            `;
        }).join('');
    }

    filterRegistrationStaffList() {
        const searchTerm = (document.getElementById('staff-search')?.value || '').toLowerCase().trim();
        document.querySelectorAll('.registration-staff-row').forEach(row => {
            const matches = !searchTerm || row.getAttribute('data-search').includes(searchTerm);
            row.style.display = matches ? '' : 'none';
        });
    }

    // Combines checked boxes with manually-typed Staff IDs (comma/newline/
    // space separated), de-duplicated, preserving the order picked.
    getSelectedParticipantIds() {
        const checked = Array.from(document.querySelectorAll('.registration-staff-checkbox:checked')).map(box => box.value);
        const typed = (document.getElementById('staffIdsText')?.value || '')
            .split(/[\s,]+/)
            .map(id => id.trim())
            .filter(id => id);

        const seen = new Set();
        const combined = [];
        [...checked, ...typed].forEach(id => {
            if (!seen.has(id)) {
                seen.add(id);
                combined.push(id);
            }
        });
        return combined;
    }

    updateSelectedParticipantsCount() {
        const countEl = document.getElementById('participants-selected-count');
        if (!countEl) return;

        const count = this.getSelectedParticipantIds().length;
        if (count === 0) {
            countEl.style.display = 'none';
        } else {
            countEl.style.display = 'block';
            countEl.innerHTML = `<i class="fas fa-users"></i> ${count} participant${count === 1 ? '' : 's'} selected`;
        }
    }

    async handleRegistration(e) {
        e.preventDefault();

        const eventId = document.getElementById('cpdEvent').value;
        const messageDiv = document.getElementById('form-message');
        const submitBtn = e.target.querySelector('button[type="submit"]');

        if (!eventId) {
            this.showMessage(messageDiv, '<i class="fas fa-exclamation-circle"></i> Please select an event', 'danger');
            return;
        }

        let staffIds = this.getSelectedParticipantIds();
        if (staffIds.length === 0) {
            this.showMessage(messageDiv, '<i class="fas fa-exclamation-circle"></i> Please select or enter at least one participant', 'danger');
            return;
        }

        // Department restriction for Leaders: drop any staff outside their
        // department (with a warning), rather than blocking the whole batch.
        const currentUser = authManager.getUser();
        let skippedOutsideDept = [];
        if (currentUser && currentUser.permissions && currentUser.permissions.departmentRestricted) {
            try {
                const checks = await Promise.all(staffIds.map(async (id) => {
                    const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_STAFF}&staffId=${id}`);
                    const data = await response.json();
                    const allowed = !(data.success && data.staff && data.staff.department !== currentUser.department);
                    return { id, allowed };
                }));
                skippedOutsideDept = checks.filter(c => !c.allowed).map(c => c.id);
                staffIds = checks.filter(c => c.allowed).map(c => c.id);
            } catch (error) {
                console.error('Error verifying staff departments:', error);
                this.showMessage(messageDiv, '<i class="fas fa-times-circle"></i> Error validating staff information', 'danger');
                return;
            }
        }

        if (staffIds.length === 0) {
            this.showMessage(messageDiv,
                `<i class="fas fa-exclamation-triangle"></i> <strong>Access Denied:</strong> All selected staff are outside your department (${this.escapeHtml(currentUser.department)}).`,
                'danger');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Submitting...';

        try {
            const formData = new URLSearchParams();
            formData.append('action', CONFIG.ENDPOINTS.REGISTER_MULTIPLE_STAFF);
            formData.append('eventId', eventId);
            formData.append('staffIds', staffIds.join(','));

            const response = await fetch(CONFIG.API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                body: formData.toString()
            });

            const data = await response.json();

            if (data.success) {
                this.displayRegistrationResults(messageDiv, data, skippedOutsideDept, currentUser);
                e.target.reset();
                document.querySelectorAll('.registration-staff-checkbox:checked').forEach(box => box.checked = false);
                this.updateSelectedParticipantsCount();

                // Refresh events to update counts
                setTimeout(() => {
                    this.loadEvents();
                }, 1000);
            } else {
                this.showMessage(messageDiv, `<i class="fas fa-times-circle"></i> ${data.message || 'Registration failed'}`, 'danger');
            }
        } catch (error) {
            console.error('Registration error:', error);
            this.showMessage(messageDiv, '<i class="fas fa-times-circle"></i> Registration failed. Please try again.', 'danger');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Register Selected Participants';
        }
    }

    // Shows a per-participant results table (registered / failed with
    // reason), since a bulk submission can have mixed outcomes.
    displayRegistrationResults(container, data, skippedOutsideDept, currentUser) {
        const rows = (data.results || []).map(r => `
            <tr class="${r.status === 'registered' ? 'table-success' : 'table-danger'}">
                <td>${this.escapeHtml(r.staffId)}</td>
                <td>${this.escapeHtml(r.name || '-')}</td>
                <td>${r.status === 'registered'
                    ? '<i class="fas fa-check-circle text-success"></i> Registered'
                    : `<i class="fas fa-times-circle text-danger"></i> ${this.escapeHtml(r.reason)}`}</td>
            </tr>
        `).join('');

        const skippedRows = (skippedOutsideDept || []).map(id => `
            <tr class="table-warning">
                <td>${this.escapeHtml(id)}</td>
                <td>-</td>
                <td><i class="fas fa-exclamation-triangle text-warning"></i> Outside your department (${this.escapeHtml(currentUser.department)})</td>
            </tr>
        `).join('');

        const hasIssues = data.failedCount > 0 || (skippedOutsideDept && skippedOutsideDept.length > 0);

        container.innerHTML = `
            <div class="alert alert-${hasIssues ? 'warning' : 'success'}">
                <i class="fas fa-info-circle"></i> ${this.escapeHtml(data.message)}
            </div>
            <div class="table-responsive">
                <table class="table table-sm">
                    <thead><tr><th>Staff ID</th><th>Name</th><th>Result</th></tr></thead>
                    <tbody>${rows}${skippedRows}</tbody>
                </table>
            </div>
        `;
    }

    // Calendar
    async initCalendar() {
        try {
            const calendarEl = document.getElementById('full-calendar-container');
            if (!calendarEl) return;

            const events = this.events.map(event => ({
                title: event.eventName,
                start: event.eventDate,
                color: event.approvalStatus === 'Approved' ? '#28a745' : '#ffc107',
                extendedProps: {
                    eventId: event.eventId,
                    venue: event.venue,
                    facilitator: event.facilitator,
                    duration: event.duration,
                    description: event.description
                }
            }));

            this.calendar = new FullCalendar.Calendar(calendarEl, {
                initialView: CONFIG.UI.CALENDAR_VIEW,
                headerToolbar: {
                    left: 'prev,next today',
                    center: 'title',
                    right: 'dayGridMonth,timeGridWeek,listWeek'
                },
                events: events,
                eventClick: (info) => {
                    this.showEventDetails(info.event.extendedProps.eventId);
                },
                height: 'auto',
                eventTimeFormat: {
                    hour: '2-digit',
                    minute: '2-digit',
                    meridiem: true
                }
            });

            this.calendar.render();
            window.calendarInitialized = true;
        } catch (error) {
            console.error('Error initializing calendar:', error);
        }
    }

    // Dashboard
    async loadDashboard(selectedYear = null, selectedDepartment = null, selectedUnit = null) {
        const loadingEl = document.getElementById('dashboard-loading');
        const contentEl = document.getElementById('dashboard-content');

        try {
            if (loadingEl) loadingEl.style.display = 'block';
            if (contentEl) contentEl.style.display = 'none';

            // Check if API URL is configured
            if (!CONFIG.API_URL || CONFIG.API_URL.includes('YOUR_DEPLOYMENT_ID')) {
                throw new Error('API URL not configured. Please update config.js with your Google Apps Script URL.');
            }

            // Build URL with optional year/department/unit parameters
            let url = `${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_DASHBOARD}`;
            if (selectedYear) {
                url += `&year=${selectedYear}`;
            }
            if (selectedDepartment) {
                url += `&department=${encodeURIComponent(selectedDepartment)}`;
            }
            if (selectedUnit) {
                url += `&unit=${encodeURIComponent(selectedUnit)}`;
            }

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            console.log('Dashboard data received:', data); // Debug log

            if (data.success) {
                // Populate filter dropdowns if not already done
                if (data.filterInfo && data.filterInfo.availableYears) {
                    this.populateYearFilter(data.filterInfo);
                }
                if (data.filterInfo && data.filterInfo.availableDepartments) {
                    this.populateDashboardDepartmentFilter(data.filterInfo);
                }
                if (data.filterInfo && data.filterInfo.availableUnits) {
                    this.populateDashboardUnitFilter(data.filterInfo);
                }
                if (data.filterInfo) {
                    this.populateCourseComplianceFilters(data.filterInfo);
                }

                // Update filter info display
                if (data.filterInfo) {
                    const infoEl = document.getElementById('dashboard-filter-info');
                    if (infoEl) {
                        const parts = [];

                        if (data.filterInfo.showAllYears) {
                            parts.push(`all years (${data.filterInfo.availableYears.join(', ')})`);
                        } else {
                            const year = data.filterInfo.selectedYear;
                            const isCurrent = year === data.filterInfo.currentYear;
                            parts.push(isCurrent ? `current year (<strong>${year}</strong>)` : `year <strong>${year}</strong>`);
                        }

                        if (!data.filterInfo.showAllDepartments) {
                            parts.push(`department <strong>${this.escapeHtml(data.filterInfo.selectedDepartment)}</strong>`);
                        }
                        if (!data.filterInfo.showAllUnits) {
                            parts.push(`unit <strong>${this.escapeHtml(data.filterInfo.selectedUnit)}</strong>`);
                        }

                        infoEl.innerHTML = `<i class="fas fa-filter"></i> Showing data for ${parts.join(', ')}`;
                    }
                }

                // Update KPIs
                this.displayKPIs(data.kpis);
                
                // Render all charts
                this.displayEventsPerMonthChart(data.eventsPerMonth);
                this.displayParticipantsPerEventChart(data.participantsPerEvent);
                this.displayParticipantsPerDeptChart(data.participantsPerDept);
                this.displayParticipantsPerUnitChart(data.participantsPerUnit);
                this.displayStaffPerDeptChart(data.staffPerDept);
                this.displayDepartmentSummaryTable(data.departmentSummary);
                
                if (contentEl) contentEl.style.display = 'block';
            } else {
                throw new Error(data.message || 'Failed to load dashboard');
            }
        } catch (error) {
            console.error('Error loading dashboard:', error);
            if (loadingEl) {
                let errorMessage = 'Failed to load dashboard data.';
                
                if (error.message.includes('API URL not configured')) {
                    errorMessage = `
                        <div class="alert alert-warning" role="alert">
                            <h5><i class="fas fa-exclamation-triangle"></i> API Not Configured</h5>
                            <p>Please configure your Google Apps Script API URL in <code>config.js</code></p>
                            <hr>
                            <p class="mb-0">
                                <strong>Steps:</strong><br>
                                1. Deploy your Google Apps Script<br>
                                2. Copy the deployment URL<br>
                                3. Update <code>config.js</code> with the URL
                            </p>
                        </div>
                    `;
                } else if (error.message.includes('HTTP error')) {
                    errorMessage = `
                        <div class="alert alert-danger" role="alert">
                            <h5><i class="fas fa-times-circle"></i> Connection Error</h5>
                            <p>${error.message}</p>
                            <p class="mb-0">Please check your API URL and deployment settings.</p>
                        </div>
                    `;
                } else {
                    errorMessage = `
                        <div class="alert alert-danger" role="alert">
                            <h5><i class="fas fa-times-circle"></i> Error Loading Dashboard</h5>
                            <p>${error.message}</p>
                            <p class="mb-0">Please check the browser console for more details.</p>
                        </div>
                    `;
                }
                
                loadingEl.innerHTML = errorMessage;
                loadingEl.style.display = 'block';
            }
        }
    }

    populateYearFilter(filterInfo) {
        const yearSelect = document.getElementById('year-filter');
        if (!yearSelect) return;

        // Only populate once
        if (yearSelect.options.length > 0) {
            // Update selected value
            yearSelect.value = filterInfo.selectedYear.toString();
            return;
        }

        // Add "All Years" option
        const allOption = document.createElement('option');
        allOption.value = '';
        allOption.textContent = 'All Years';
        yearSelect.appendChild(allOption);

        // Add year options
        filterInfo.availableYears.forEach(year => {
            const option = document.createElement('option');
            option.value = year;
            option.textContent = year;
            if (year === filterInfo.selectedYear) {
                option.selected = true;
            }
            yearSelect.appendChild(option);
        });
    }

    populateDashboardDepartmentFilter(filterInfo) {
        this.populateNameFilter('dashboard-department-filter', 'All Departments', filterInfo.availableDepartments, filterInfo.selectedDepartment);
    }

    populateDashboardUnitFilter(filterInfo) {
        this.populateNameFilter('dashboard-unit-filter', 'All Units', filterInfo.availableUnits, filterInfo.selectedUnit);
    }

    // Shared by populateDashboardDepartmentFilter/populateDashboardUnitFilter:
    // fills a <select> with an "All ..." option plus one option per name,
    // populating only once.
    populateNameFilter(selectId, allLabel, names, selectedName) {
        const select = document.getElementById(selectId);
        if (!select) return;

        // Only populate once
        if (select.options.length > 0) {
            select.value = (!selectedName || selectedName === 'All') ? '' : selectedName;
            return;
        }

        const allOption = document.createElement('option');
        allOption.value = '';
        allOption.textContent = allLabel;
        select.appendChild(allOption);

        names.forEach(name => {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            if (name === selectedName) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    }

    // Reads the Year/Department/Unit dropdowns and reloads the dashboard
    // (KPIs, Events & Participation Analysis, Department & Unit Analysis
    // charts) scoped to the current selection. Staff Distribution and
    // Department Summary Report are intentionally not affected - the latter
    // has its own separate staff-category filter, re-applied below.
    async applyDashboardFilters() {
        const yearSelect = document.getElementById('year-filter');
        const deptSelect = document.getElementById('dashboard-department-filter');
        const unitSelect = document.getElementById('dashboard-unit-filter');

        const selectedYear = yearSelect ? yearSelect.value : '';
        const selectedDepartment = deptSelect ? deptSelect.value : '';
        const selectedUnit = unitSelect ? unitSelect.value : '';

        console.log('Filtering dashboard by:', {
            year: selectedYear || 'All Years',
            department: selectedDepartment || 'All Departments',
            unit: selectedUnit || 'All Units'
        });

        // Update info message immediately, before the fetch resolves
        const infoEl = document.getElementById('dashboard-filter-info');
        if (infoEl) {
            const parts = [selectedYear ? `year <strong>${this.escapeHtml(selectedYear)}</strong>` : 'all years'];
            if (selectedDepartment) parts.push(`department <strong>${this.escapeHtml(selectedDepartment)}</strong>`);
            if (selectedUnit) parts.push(`unit <strong>${this.escapeHtml(selectedUnit)}</strong>`);
            infoEl.innerHTML = `<i class="fas fa-filter"></i> Filtering data for ${parts.join(', ')}...`;
        }

        // Reload dashboard with the selected filters
        await this.loadDashboard(selectedYear || null, selectedDepartment || null, selectedUnit || null);

        // loadDashboard() just redrew the summary table with all staff categories;
        // re-apply the staff-category filter (if the user has one active) on top of it.
        const allCategories = this.getAllStaffCategories();
        const selectedCategories = this.getSelectedStaffCategories();
        if (selectedCategories.length !== allCategories.length) {
            this.refreshDepartmentSummary(selectedCategories, allCategories);
        }
    }

    // ===== Department Summary staff-category filter =====

    getAllStaffCategories() {
        return Array.from(document.querySelectorAll('.staff-category-checkbox')).map(box => box.value);
    }

    getSelectedStaffCategories() {
        return Array.from(document.querySelectorAll('.staff-category-checkbox'))
            .filter(box => box.checked)
            .map(box => box.value);
    }

    selectAllStaffCategories() {
        document.querySelectorAll('.staff-category-checkbox').forEach(box => box.checked = true);
        this.onStaffCategoryFilterChange();
    }

    onStaffCategoryFilterChange() {
        const allCategories = this.getAllStaffCategories();
        const selectedCategories = this.getSelectedStaffCategories();

        const labelEl = document.getElementById('staff-category-filter-label');
        if (labelEl) {
            if (selectedCategories.length === 0) {
                labelEl.textContent = 'None';
            } else if (selectedCategories.length === allCategories.length) {
                labelEl.textContent = 'All';
            } else {
                labelEl.textContent = selectedCategories.join(', ');
            }
        }

        this.refreshDepartmentSummary(selectedCategories, allCategories);
    }

    async refreshDepartmentSummary(selectedCategories, allCategories) {
        const tableBody = document.getElementById('departmentSummaryTable')?.querySelector('tbody');
        if (!tableBody) return;

        if (selectedCategories.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Select at least one staff category to view data.</td></tr>';
            return;
        }

        tableBody.innerHTML = '<tr><td colspan="6" class="text-center"><span class="spinner-border spinner-border-sm"></span> Loading...</td></tr>';

        try {
            const yearSelect = document.getElementById('year-filter');
            const deptSelect = document.getElementById('dashboard-department-filter');
            const unitSelect = document.getElementById('dashboard-unit-filter');
            const selectedYear = yearSelect ? yearSelect.value : '';
            const selectedDepartment = deptSelect ? deptSelect.value : '';
            const selectedUnit = unitSelect ? unitSelect.value : '';

            let url = `${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_DEPARTMENT_SUMMARY}`;
            if (selectedYear) url += `&year=${selectedYear}`;
            if (selectedDepartment) url += `&department=${encodeURIComponent(selectedDepartment)}`;
            if (selectedUnit) url += `&unit=${encodeURIComponent(selectedUnit)}`;
            // Omitting "positions" when every category is selected keeps the default
            // "show all staff" behavior exactly as before (including any designation
            // that doesn't map to a known category).
            if (selectedCategories.length < allCategories.length) {
                url += `&positions=${encodeURIComponent(selectedCategories.join(','))}`;
            }

            const response = await fetch(url);
            const data = await response.json();

            if (data.success) {
                this.displayDepartmentSummaryTable(data.departmentSummary);
            } else {
                tableBody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">${this.escapeHtml(data.message || 'Failed to load data')}</td></tr>`;
            }
        } catch (error) {
            console.error('Error loading department summary:', error);
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">Failed to load data</td></tr>';
        }
    }

    // ===== Course Compliance report =====
    // Independent of the main Year/Department/Unit filter bar and the
    // Department Summary staff-category filter above - it has its own
    // course/year-range picker and its own exclusion filters.

    populateCourseComplianceFilters(filterInfo) {
        // Unlike populateNameFilter (used by the main Year/Department/Unit
        // filter bar), these selects have no filterInfo-tracked "selected"
        // value to restore on repeat calls, so we populate options once and
        // never touch .value afterwards - otherwise reloading the dashboard
        // (e.g. changing the main Year/Department/Unit filter) would silently
        // reset whatever course/year-range the user picked here.
        this.populateSelectOnce('compliance-course-filter', 'Select a course...', filterInfo.availableCourses || []);
        this.populateSelectOnce('compliance-year-from', 'Any', filterInfo.availableYears || []);
        this.populateSelectOnce('compliance-year-to', 'Any', filterInfo.availableYears || []);
        this.populateCheckboxGroup('compliance-exclude-departments-list', filterInfo.availableDepartments || [], 'compliance-exclude-department');
        this.populateCheckboxGroup('compliance-exclude-units-list', filterInfo.availableUnits || [], 'compliance-exclude-unit');
    }

    // Fills a <select> with a placeholder option plus one option per name,
    // populating only once and never resetting the current selection on
    // repeat calls (see populateCourseComplianceFilters).
    populateSelectOnce(selectId, placeholderLabel, names) {
        const select = document.getElementById(selectId);
        if (!select || select.options.length > 0) return;

        const placeholderOption = document.createElement('option');
        placeholderOption.value = '';
        placeholderOption.textContent = placeholderLabel;
        select.appendChild(placeholderOption);

        names.forEach(name => {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            select.appendChild(option);
        });
    }

    // Fills a container with one checkbox per name (so excluding several
    // departments/units is a plain click each, no ctrl/cmd-click needed),
    // populating only once.
    populateCheckboxGroup(containerId, names, checkboxClass) {
        const container = document.getElementById(containerId);
        if (!container || container.children.length > 0) return;

        if (names.length === 0) {
            container.innerHTML = '<span class="text-muted small">None available</span>';
            return;
        }

        names.forEach((name, index) => {
            const id = `${checkboxClass}-${index}`;
            const wrapper = document.createElement('div');
            wrapper.className = 'form-check';
            wrapper.innerHTML = `
                <input class="form-check-input ${checkboxClass}" type="checkbox" value="${this.escapeHtml(name)}" id="${id}" onchange="app.updateComplianceExclusionLabel()">
                <label class="form-check-label small" for="${id}">${this.escapeHtml(name)}</label>
            `;
            container.appendChild(wrapper);
        });
    }

    // Bulk-checks or bulk-unchecks every checkbox in a compliance exclusion
    // checkbox group (the "All"/"None" links above each list).
    setCheckboxGroup(containerId, checked) {
        document.querySelectorAll(`#${containerId} input[type="checkbox"]`).forEach(box => box.checked = checked);
        this.updateComplianceExclusionLabel();
    }

    // Refreshes the "Exclusions" button label with a live count as checkboxes
    // are toggled, without re-fetching (the user still has to hit Apply).
    updateComplianceExclusionLabel() {
        const labelEl = document.getElementById('compliance-exclude-label');
        if (!labelEl) return;
        const excludedCount = this.getCheckedValues('compliance-exclude-department').length
            + this.getCheckedValues('compliance-exclude-unit').length
            + this.getCheckedValues('compliance-exclude-category').length
            + (document.getElementById('compliance-exclude-admin')?.checked ? 1 : 0);
        labelEl.textContent = excludedCount === 0 ? 'None' : `${excludedCount} active`;
    }

    getCheckedValues(checkboxClass) {
        return Array.from(document.querySelectorAll(`.${checkboxClass}:checked`)).map(box => box.value);
    }

    async applyCourseComplianceFilter() {
        const courseSelect = document.getElementById('compliance-course-filter');
        const course = courseSelect ? courseSelect.value : '';

        const emptyStateEl = document.getElementById('compliance-empty-state');
        const resultsEl = document.getElementById('compliance-results');

        const excludeDepartments = this.getCheckedValues('compliance-exclude-department');
        const excludeUnits = this.getCheckedValues('compliance-exclude-unit');
        const excludeCategories = this.getCheckedValues('compliance-exclude-category');
        const excludeAdmin = document.getElementById('compliance-exclude-admin')?.checked;

        this.updateComplianceExclusionLabel();

        if (!course) {
            if (resultsEl) resultsEl.style.display = 'none';
            if (emptyStateEl) {
                emptyStateEl.style.display = 'block';
                emptyStateEl.innerHTML = '<i class="fas fa-info-circle"></i> Select a course above to view compliance.';
            }
            return;
        }

        if (emptyStateEl) emptyStateEl.style.display = 'none';
        if (resultsEl) resultsEl.style.display = 'block';

        const tableBody = document.getElementById('complianceByDeptTable')?.querySelector('tbody');
        if (tableBody) tableBody.innerHTML = '<tr><td colspan="5" class="text-center"><span class="spinner-border spinner-border-sm"></span> Loading...</td></tr>';

        try {
            const yearFrom = document.getElementById('compliance-year-from')?.value || '';
            const yearTo = document.getElementById('compliance-year-to')?.value || '';
            const expFrom = document.getElementById('compliance-exp-from')?.value || '';
            const expTo = document.getElementById('compliance-exp-to')?.value || '';

            let url = `${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_COURSE_COMPLIANCE}&course=${encodeURIComponent(course)}`;
            if (yearFrom) url += `&yearFrom=${encodeURIComponent(yearFrom)}`;
            if (yearTo) url += `&yearTo=${encodeURIComponent(yearTo)}`;
            if (expFrom) url += `&expFrom=${encodeURIComponent(expFrom)}`;
            if (expTo) url += `&expTo=${encodeURIComponent(expTo)}`;
            if (excludeDepartments.length) url += `&excludeDepartments=${encodeURIComponent(excludeDepartments.join(','))}`;
            if (excludeUnits.length) url += `&excludeUnits=${encodeURIComponent(excludeUnits.join(','))}`;
            if (excludeCategories.length) url += `&excludeCategories=${encodeURIComponent(excludeCategories.join(','))}`;
            if (excludeAdmin) url += `&excludeAdmin=1`;

            const response = await fetch(url);
            const data = await response.json();

            if (data.success) {
                this.displayCourseCompliance(data);
            } else if (tableBody) {
                tableBody.innerHTML = `<tr><td colspan="5" class="text-center text-danger">${this.escapeHtml(data.message || 'Failed to load data')}</td></tr>`;
            }
        } catch (error) {
            console.error('Error loading course compliance:', error);
            if (tableBody) tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-danger">Failed to load data</td></tr>';
        }
    }

    displayCourseCompliance(data) {
        const compliantEl = document.getElementById('compliance-kpi-compliant');
        const nonCompliantEl = document.getElementById('compliance-kpi-noncompliant');
        const rateEl = document.getElementById('compliance-kpi-rate');
        if (compliantEl) compliantEl.textContent = data.compliance.compliant;
        if (nonCompliantEl) nonCompliantEl.textContent = data.compliance.nonCompliant;
        if (rateEl) rateEl.textContent = `${data.compliance.complianceRate}%`;

        const tableBody = document.getElementById('complianceByDeptTable')?.querySelector('tbody');
        if (!tableBody) return;

        tableBody.innerHTML = '';

        if (!data.complianceByDepartment || data.complianceByDepartment.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center">No data available</td></tr>';
            return;
        }

        data.complianceByDepartment.forEach(dept => {
            const row = document.createElement('tr');
            const rateClass = dept.complianceRate >= 75 ? 'success' :
                             dept.complianceRate >= 50 ? 'warning' : 'danger';

            row.innerHTML = `
                <td><strong>${this.escapeHtml(dept.department)}</strong></td>
                <td>${dept.totalStaff}</td>
                <td>${dept.compliant}</td>
                <td>${dept.nonCompliant}</td>
                <td><span class="badge bg-${rateClass}">${dept.complianceRate}%</span></td>
            `;
            tableBody.appendChild(row);
        });
    }

    displayKPIs(kpis) {
        // Update individual KPI cards
        const totalStaffEl = document.getElementById('kpi-total-staff');
        const uniqueParticipantsEl = document.getElementById('kpi-unique-participants');
        const totalRegistrationsEl = document.getElementById('kpi-total-registrations');
        const totalEventsEl = document.getElementById('kpi-total-events');
        const avgHoursEl = document.getElementById('kpi-avg-hours');
        const complianceRateEl = document.getElementById('kpi-compliance-rate');
        const actualNurseHoursEl = document.getElementById('kpi-actual-nurse-hours');
        const scheduledNurseHoursEl = document.getElementById('kpi-scheduled-nurse-hours');

        if (totalStaffEl) totalStaffEl.textContent = kpis.totalStaff || 0;
        if (uniqueParticipantsEl) uniqueParticipantsEl.textContent = kpis.totalParticipants || 0;
        if (totalRegistrationsEl) totalRegistrationsEl.textContent = kpis.totalRegistrations || 0;
        if (totalEventsEl) totalEventsEl.textContent = kpis.totalEvents || 0;
        if (avgHoursEl) avgHoursEl.textContent = kpis.avgCPDHours || 0;
        if (complianceRateEl) complianceRateEl.textContent = `${kpis.cpdComplianceRate || 0}%`;
        if (actualNurseHoursEl) actualNurseHoursEl.textContent = kpis.actualNurseHours || 0;
        if (scheduledNurseHoursEl) scheduledNurseHoursEl.textContent = kpis.scheduledNurseHours || 0;
    }

    displayDepartmentChart(deptStats) {
        const ctx = document.getElementById('deptChart');
        if (!ctx) return;

        if (this.charts.department) {
            this.charts.department.destroy();
        }

        this.charts.department = new Chart(ctx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: deptStats.labels || [],
                datasets: [{
                    label: 'Staff per Department',
                    data: deptStats.values || [],
                    backgroundColor: 'rgba(102, 126, 234, 0.8)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 2,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }

    displayComplianceChart(kpis) {
        const ctx = document.getElementById('complianceChart');
        if (!ctx) return;

        if (this.charts.compliance) {
            this.charts.compliance.destroy();
        }

        const compliantPercent = parseFloat(kpis.complianceRate) || 0;
        const nonCompliantPercent = 100 - compliantPercent;

        this.charts.compliance = new Chart(ctx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Compliant', 'Non-Compliant'],
                datasets: [{
                    data: [compliantPercent, nonCompliantPercent],
                    backgroundColor: [
                        'rgba(72, 187, 120, 0.8)',
                        'rgba(237, 137, 54, 0.8)'
                    ],
                    borderColor: [
                        'rgba(72, 187, 120, 1)',
                        'rgba(237, 137, 54, 1)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    // New Dashboard Chart Functions
    displayEventsPerMonthChart(data) {
        const ctx = document.getElementById('eventsPerMonthChart');
        if (!ctx) return;

        if (this.charts.eventsPerMonth) {
            this.charts.eventsPerMonth.destroy();
        }

        this.charts.eventsPerMonth = new Chart(ctx.getContext('2d'), {
            type: 'line',
            data: {
                labels: data.labels || [],
                datasets: [{
                    label: 'Events',
                    data: data.values || [],
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    borderColor: 'rgba(54, 162, 235, 1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }

    displayParticipantsPerEventChart(data) {
        const ctx = document.getElementById('participantsPerEventChart');
        if (!ctx) return;

        if (this.charts.participantsPerEvent) {
            this.charts.participantsPerEvent.destroy();
        }

        this.charts.participantsPerEvent = new Chart(ctx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: data.labels || [],
                datasets: [{
                    label: 'Participants',
                    data: data.values || [],
                    backgroundColor: 'rgba(75, 192, 192, 0.8)',
                    borderColor: 'rgba(75, 192, 192, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }

    displayParticipantsPerDeptChart(data) {
        const ctx = document.getElementById('participantsPerDeptChart');
        if (!ctx) return;

        if (this.charts.participantsPerDept) {
            this.charts.participantsPerDept.destroy();
        }

        this.charts.participantsPerDept = new Chart(ctx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: data.labels || [],
                datasets: [{
                    label: 'Participants',
                    data: data.values || [],
                    backgroundColor: [
                        'rgba(255, 99, 132, 0.8)',
                        'rgba(54, 162, 235, 0.8)',
                        'rgba(255, 206, 86, 0.8)',
                        'rgba(75, 192, 192, 0.8)',
                        'rgba(153, 102, 255, 0.8)',
                        'rgba(255, 159, 64, 0.8)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right'
                    }
                }
            }
        });
    }

    displayParticipantsPerUnitChart(data) {
        const ctx = document.getElementById('participantsPerUnitChart');
        if (!ctx) return;

        if (this.charts.participantsPerUnit) {
            this.charts.participantsPerUnit.destroy();
        }

        this.charts.participantsPerUnit = new Chart(ctx.getContext('2d'), {
            type: 'bar',
            data: {
                labels: data.labels || [],
                datasets: [{
                    label: 'Participants',
                    data: data.values || [],
                    backgroundColor: 'rgba(153, 102, 255, 0.8)',
                    borderColor: 'rgba(153, 102, 255, 1)',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
    }

    displayStaffPerDeptChart(data) {
        const ctx = document.getElementById('staffPerDeptChart');
        if (!ctx) return;

        if (this.charts.staffPerDept) {
            this.charts.staffPerDept.destroy();
        }

        this.charts.staffPerDept = new Chart(ctx.getContext('2d'), {
            type: 'pie',
            data: {
                labels: data.labels || [],
                datasets: [{
                    label: 'Staff Count',
                    data: data.values || [],
                    backgroundColor: [
                        'rgba(255, 99, 132, 0.8)',
                        'rgba(54, 162, 235, 0.8)',
                        'rgba(255, 206, 86, 0.8)',
                        'rgba(75, 192, 192, 0.8)',
                        'rgba(153, 102, 255, 0.8)',
                        'rgba(255, 159, 64, 0.8)',
                        'rgba(199, 199, 199, 0.8)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right'
                    }
                }
            }
        });
    }

    displayDepartmentSummaryTable(departments) {
        const tableBody = document.getElementById('departmentSummaryTable')?.querySelector('tbody');
        if (!tableBody) return;

        tableBody.innerHTML = '';

        if (!departments || departments.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center">No data available</td></tr>';
            return;
        }

        departments.forEach(dept => {
            const row = document.createElement('tr');
            const rateClass = dept.participationRate >= 75 ? 'success' : 
                             dept.participationRate >= 50 ? 'warning' : 'danger';
            
            row.innerHTML = `
                <td><strong>${this.escapeHtml(dept.department)}</strong></td>
                <td>${dept.totalStaff}</td>
                <td>${dept.participants}</td>
                <td><span class="badge bg-${rateClass}">${dept.participationRate}%</span></td>
                <td>${dept.nonParticipants}</td>
            `;
            tableBody.appendChild(row);
        });
    }

    // Board of Leaders
    async loadLeaders() {
        const loadingEl = document.getElementById('leaders-loading');
        const gridEl = document.getElementById('leaders-grid');
        const noLeadersEl = document.getElementById('no-leaders');

        try {
            loadingEl.style.display = 'block';
            gridEl.innerHTML = '';
            noLeadersEl.style.display = 'none';

            const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_LEADERS}`);
            const data = await response.json();

            if (data.success && data.leaders) {
                this.displayLeaders(data.leaders);
            } else {
                noLeadersEl.style.display = 'block';
            }
        } catch (error) {
            console.error('Error loading leaders:', error);
            noLeadersEl.style.display = 'block';
        } finally {
            loadingEl.style.display = 'none';
        }
    }

    displayLeaders(leaders) {
        const gridEl = document.getElementById('leader-list');
        const noLeadersEl = document.getElementById('no-leaders');

        if (!leaders || leaders.length === 0) {
            gridEl.innerHTML = '';
            noLeadersEl.style.display = 'block';
            return;
        }

        gridEl.innerHTML = '';
        noLeadersEl.style.display = 'none';

        leaders.forEach(leader => {
            const item = document.createElement('li');
            item.className = 'list-group-item';
            item.innerHTML = `
                <div class="d-flex w-100 justify-content-between align-items-start">
                    <div>
                        <h5 class="mb-1"><i class="fas fa-user-tie text-primary"></i> ${this.escapeHtml(leader.name)}</h5>
                        <p class="mb-1"><strong>Position:</strong> ${this.escapeHtml(leader.designation)}</p>
                        <p class="mb-1"><strong>Department:</strong> ${this.escapeHtml(leader.department)}</p>
                        <p class="mb-1"><i class="fas fa-envelope text-primary"></i> ${this.escapeHtml(leader.email)}</p>
                        ${leader.phone ? `<p class="mb-0"><i class="fas fa-phone text-primary"></i> ${this.escapeHtml(leader.phone)}</p>` : ''}
                    </div>
                </div>
            `;
            gridEl.appendChild(item);
        });
    }

    // Announcements
    async loadAnnouncements() {
        const loadingEl = document.getElementById('announcements-loading');
        const listEl = document.getElementById('announcements-list');
        const noAnnouncementsEl = document.getElementById('no-announcements');

        try {
            if (loadingEl) loadingEl.style.display = 'block';
            if (listEl) listEl.innerHTML = '';
            if (noAnnouncementsEl) noAnnouncementsEl.style.display = 'none';

            const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_ANNOUNCEMENTS}`);
            const data = await response.json();

            if (data.success && data.announcements && data.announcements.length > 0) {
                this.displayAnnouncements(data.announcements);
            } else {
                if (noAnnouncementsEl) noAnnouncementsEl.style.display = 'block';
            }
        } catch (error) {
            console.error('Error loading announcements:', error);
            if (noAnnouncementsEl) noAnnouncementsEl.style.display = 'block';
        } finally {
            if (loadingEl) loadingEl.style.display = 'none';
        }
    }

    displayAnnouncements(announcements) {
        const listEl = document.getElementById('announcements-list');
        const noAnnouncementsEl = document.getElementById('no-announcements');

        if (!announcements || announcements.length === 0) {
            if (listEl) listEl.innerHTML = '';
            if (noAnnouncementsEl) noAnnouncementsEl.style.display = 'block';
            return;
        }

        if (listEl) listEl.innerHTML = '';
        if (noAnnouncementsEl) noAnnouncementsEl.style.display = 'none';

        announcements.forEach(announcement => {
            const priorityClass = {
                'High': 'danger',
                'Medium': 'warning',
                'Normal': 'info',
                'Low': 'secondary'
            }[announcement.priority] || 'info';

            const priorityIcon = {
                'High': 'exclamation-triangle',
                'Medium': 'exclamation-circle',
                'Normal': 'info-circle',
                'Low': 'info-circle'
            }[announcement.priority] || 'info-circle';

            const card = document.createElement('div');
            card.className = `alert alert-${priorityClass} border-start border-5 border-${priorityClass}`;
            card.innerHTML = `
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <h5 class="alert-heading mb-0">
                        <i class="fas fa-${priorityIcon}"></i> ${this.escapeHtml(announcement.title)}
                    </h5>
                    <span class="badge bg-${priorityClass}">${this.escapeHtml(announcement.priority)}</span>
                </div>
                <p class="mb-2">${this.escapeHtml(announcement.message)}</p>
                <hr>
                <small class="d-flex justify-content-between">
                    <span><i class="fas fa-calendar"></i> ${this.formatDate(announcement.createdDate)}</span>
                    ${announcement.expiryDate ? `<span><i class="fas fa-clock"></i> Expires: ${this.formatDate(announcement.expiryDate)}</span>` : ''}
                </small>
            `;
            listEl.appendChild(card);
        });
    }

    // ===== Attendance Tracking =====

    async loadAttendancePage() {
        const loadingEl = document.getElementById('attendance-loading');
        const listEl = document.getElementById('attendance-events-list');
        const noEventsEl = document.getElementById('no-attendance-events');
        if (!listEl) return;

        if (loadingEl) {
            loadingEl.querySelector('p').textContent = "Loading today's events...";
            loadingEl.style.display = 'block';
        }
        if (noEventsEl) noEventsEl.style.display = 'none';
        listEl.innerHTML = '';

        this.loadAttendanceYears();

        try {
            const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_TODAYS_ATTENDANCE_EVENTS}`);
            const data = await response.json();

            if (loadingEl) loadingEl.style.display = 'none';

            if (!data.success) {
                listEl.innerHTML = `<div class="alert alert-danger"><i class="fas fa-times-circle"></i> ${this.escapeHtml(data.message || "Failed to load today's events.")}</div>`;
                return;
            }

            const dateEl = document.getElementById('attendance-today-date');
            if (dateEl) dateEl.textContent = this.formatDate(data.date);

            if (!data.events || data.events.length === 0) {
                if (noEventsEl) {
                    noEventsEl.innerHTML = '<i class="fas fa-info-circle"></i> No CPD events are scheduled for today.';
                    noEventsEl.style.display = 'block';
                }
                return;
            }

            this.renderAttendanceEventsList(data.events);
        } catch (error) {
            console.error("Error loading today's events for attendance:", error);
            if (loadingEl) loadingEl.style.display = 'none';
            listEl.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Failed to load today\'s events.</div>';
        }
    }

    resetAttendanceToToday() {
        const yearSelect = document.getElementById('attendance-year-select');
        const eventSelect = document.getElementById('attendance-event-select');
        const filterInput = document.getElementById('attendance-event-filter');
        const warningEl = document.getElementById('attendance-duplicate-id-warning');
        if (yearSelect) yearSelect.value = '';
        if (eventSelect) {
            eventSelect.innerHTML = '<option value="">Select a year first...</option>';
            eventSelect.disabled = true;
        }
        if (filterInput) {
            filterInput.value = '';
            filterInput.disabled = true;
        }
        if (warningEl) warningEl.style.display = 'none';
        this.attendanceYearAllEvents = [];
        this.attendanceYearEventsList = [];
        this.loadAttendancePage();
    }

    // Shared by the Attendance and Manage Events Year dropdowns. Tries the
    // dedicated getAttendanceYears endpoint first, then falls back to
    // deriving years from the full event list (searchAttendanceEvents with
    // no filters) if that endpoint isn't deployed yet or simply found none -
    // so a Year dropdown never looks silently empty with no explanation.
    async fetchAvailableYears() {
        let years = [];

        try {
            const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_ATTENDANCE_YEARS}`);
            const data = await response.json();
            if (data.success && data.years && data.years.length > 0) {
                years = data.years;
            }
        } catch (error) {
            console.error('Error loading years:', error);
        }

        if (years.length === 0) {
            try {
                const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.SEARCH_ATTENDANCE_EVENTS}`);
                const data = await response.json();
                if (data.success && data.events) {
                    const yearsSet = new Set();
                    data.events.forEach(event => {
                        if (event.eventDate) yearsSet.add(parseInt(event.eventDate.toString().substring(0, 4), 10));
                    });
                    years = Array.from(yearsSet).sort((a, b) => b - a);
                }
            } catch (error) {
                console.error('Error loading years (fallback):', error);
            }
        }

        return years;
    }

    async loadAttendanceYears() {
        const yearSelect = document.getElementById('attendance-year-select');
        if (!yearSelect) return;

        const years = await this.fetchAvailableYears();
        const currentValue = yearSelect.value;
        yearSelect.innerHTML = years.length > 0
            ? '<option value="">Select Year...</option>' + years.map(y => `<option value="${y}">${y}</option>`).join('')
            : '<option value="">No years found - check that the CPD sheet has events</option>';
        yearSelect.value = currentValue;
    }

    // Loads every event in the chosen year into the Event dropdown, so
    // Admin/Moderator can go back and correct attendance already recorded
    // for a previous event without relying on free-text search.
    async onAttendanceYearChange() {
        const year = document.getElementById('attendance-year-select')?.value || '';
        const eventSelect = document.getElementById('attendance-event-select');
        const filterInput = document.getElementById('attendance-event-filter');
        const warningEl = document.getElementById('attendance-duplicate-id-warning');
        if (!eventSelect) return;

        this.attendanceYearAllEvents = [];
        this.attendanceYearEventsList = [];
        if (warningEl) warningEl.style.display = 'none';

        if (!year) {
            eventSelect.innerHTML = '<option value="">Select a year first...</option>';
            eventSelect.disabled = true;
            if (filterInput) { filterInput.value = ''; filterInput.disabled = true; }
            return;
        }

        eventSelect.disabled = true;
        eventSelect.innerHTML = '<option value="">Loading events...</option>';

        try {
            const params = new URLSearchParams({
                action: CONFIG.ENDPOINTS.SEARCH_ATTENDANCE_EVENTS,
                dateFrom: `${year}-01-01`,
                dateTo: `${year}-12-31`
            });
            const response = await fetch(`${CONFIG.API_URL}?${params.toString()}`);
            const data = await response.json();

            if (!data.success || !data.events || data.events.length === 0) {
                eventSelect.innerHTML = '<option value="">No events found for this year</option>';
                if (filterInput) filterInput.disabled = true;
                return;
            }

            this.attendanceYearAllEvents = data.events;
            this.populateAttendanceEventOptions(data.events);
            this.showAttendanceDuplicateIdWarning(data.events);
            eventSelect.disabled = false;
            if (filterInput) { filterInput.value = ''; filterInput.disabled = false; }
        } catch (error) {
            console.error('Error loading events for year:', error);
            eventSelect.innerHTML = '<option value="">Failed to load events</option>';
        }
    }

    // Some CPD events share the same Event ID across different sessions of
    // the same recurring course (e.g. a quarterly course re-entered with the
    // same code). Since registrations/attendance are tied to Event ID, two
    // sessions sharing one ID will have their registrant lists and
    // marked-count mixed together - this warns the admin so they know to
    // give each session its own unique ID via Edit Event.
    showAttendanceDuplicateIdWarning(events) {
        const warningEl = document.getElementById('attendance-duplicate-id-warning');
        if (!warningEl) return;

        const byId = {};
        events.forEach(e => {
            const key = (e.eventId || '').toString().trim().toLowerCase();
            if (!byId[key]) byId[key] = [];
            byId[key].push(e);
        });

        const duplicateGroups = Object.values(byId).filter(group => group.length > 1);
        if (duplicateGroups.length === 0) {
            warningEl.style.display = 'none';
            return;
        }

        const details = duplicateGroups.map(group =>
            `<li><strong>${this.escapeHtml(group[0].eventId)}</strong>: ${group.map(e => `${this.escapeHtml(e.eventName)} (${this.formatDate(e.eventDate)})`).join(', ')}</li>`
        ).join('');
        warningEl.innerHTML = `
            <i class="fas fa-exclamation-triangle"></i> The following Event ID(s) are shared by more than one session this year - their registrant lists and marked counts may be mixed together. Use <strong>Manage Events</strong> to give each session a unique Event ID:
            <ul class="mb-0 mt-1">${details}</ul>
        `;
        warningEl.style.display = 'block';
    }

    populateAttendanceEventOptions(events) {
        const eventSelect = document.getElementById('attendance-event-select');
        if (!eventSelect) return;

        this.attendanceYearEventsList = events || [];

        if (!events || events.length === 0) {
            eventSelect.innerHTML = '<option value="">No events match that filter</option>';
            return;
        }

        // Selection is by array INDEX, not Event ID - two sessions can
        // legitimately (if messily) share the same Event ID, and keying by
        // ID would make picking one silently resolve to whichever session
        // was cached last under that ID.
        eventSelect.innerHTML = '<option value="">Select an event...</option>' +
            events.map((event, index) => `<option value="${index}">${this.escapeHtml(event.eventName)} (${this.formatDate(event.eventDate)})</option>`).join('');
    }

    // Client-side filter over the already-loaded year's events, so narrowing
    // the Event dropdown by name never depends on another network call.
    filterAttendanceEventOptions() {
        const filterTerm = (document.getElementById('attendance-event-filter')?.value || '').trim().toLowerCase();
        const allEvents = this.attendanceYearAllEvents || [];
        const filtered = filterTerm
            ? allEvents.filter(e => (e.eventName || '').toLowerCase().includes(filterTerm))
            : allEvents;
        this.populateAttendanceEventOptions(filtered);
    }

    // Selecting an event jumps straight to its attendance roster (pre-filled
    // with whatever was already recorded for that event's own date).
    onAttendanceEventChange() {
        const index = document.getElementById('attendance-event-select')?.value;
        if (index === '' || index === undefined || index === null) return;

        const event = (this.attendanceYearEventsList || [])[parseInt(index, 10)];
        if (!event) return;

        this.renderAttendanceEventsList([event], true);

        const eventId = event.eventId;
        const panel = document.getElementById(`attendance-panel-${this.escapeHtml(eventId)}`);
        if (panel) {
            panel.style.display = 'block';
            panel.dataset.eventDate = event.eventDate;
            this.loadEventAttendanceRoster(eventId, event.duration || 0, event.eventDate);
        }
    }

    renderAttendanceEventsList(events, showDate) {
        const listEl = document.getElementById('attendance-events-list');
        if (!listEl) return;

        listEl.innerHTML = events.map(event => {
            const safeId = this.escapeHtml(event.eventId);
            const safeDate = this.escapeHtml(event.eventDate || '');
            return `
                <div class="card mb-3">
                    <div class="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div>
                            <strong>${this.escapeHtml(event.eventName)}</strong>
                            <div class="text-muted small">
                                ${showDate ? `<i class="fas fa-calendar"></i> ${this.formatDate(event.eventDate)} &middot; ` : ''}
                                <i class="fas fa-clock"></i> ${event.duration || 0} hrs
                                ${event.venue ? ` &middot; <i class="fas fa-map-marker-alt"></i> ${this.escapeHtml(event.venue)}` : ''}
                                ${event.facilitator ? ` &middot; <i class="fas fa-user"></i> ${this.escapeHtml(event.facilitator)}` : ''}
                            </div>
                        </div>
                        <div class="d-flex align-items-center gap-2">
                            <span class="badge bg-secondary">${event.markedCount || 0} / ${event.registeredCount || 0} marked</span>
                            <button type="button" class="btn btn-sm btn-primary" onclick="app.toggleAttendanceEventPanel('${safeId}', ${event.duration || 0}, '${safeDate}')">
                                <i class="fas fa-clipboard-check"></i> Mark Attendance
                            </button>
                        </div>
                    </div>
                    <div class="card-body" id="attendance-panel-${safeId}" style="display: none;">
                        <div class="text-muted small">Loading participants...</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    toggleAttendanceEventPanel(eventId, scheduledHours, eventDate) {
        const panel = document.getElementById(`attendance-panel-${eventId}`);
        if (!panel) return;

        const isHidden = panel.style.display === 'none';
        panel.style.display = isHidden ? 'block' : 'none';
        if (eventDate) panel.dataset.eventDate = eventDate;

        if (isHidden && panel.dataset.loaded !== 'true') {
            this.loadEventAttendanceRoster(eventId, scheduledHours, eventDate);
        }
    }

    async loadEventAttendanceRoster(eventId, scheduledHours, eventDate) {
        const panel = document.getElementById(`attendance-panel-${eventId}`);
        if (!panel) return;

        try {
            let url = `${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_EVENT_ATTENDANCE_ROSTER}&eventId=${encodeURIComponent(eventId)}`;
            if (eventDate) url += `&date=${encodeURIComponent(eventDate)}`;

            const response = await fetch(url);
            const data = await response.json();

            if (!data.success) {
                panel.innerHTML = `<div class="alert alert-danger mb-0"><i class="fas fa-times-circle"></i> ${this.escapeHtml(data.message || 'Failed to load participants.')}</div>`;
                return;
            }

            panel.dataset.loaded = 'true';
            panel.dataset.eventDate = data.date || eventDate || '';
            this.renderEventAttendanceRoster(eventId, data.roster || [], data.scheduledHours || scheduledHours || 0);
        } catch (error) {
            console.error('Error loading attendance roster:', error);
            panel.innerHTML = '<div class="alert alert-danger mb-0"><i class="fas fa-times-circle"></i> Failed to load participants.</div>';
        }
    }

    renderEventAttendanceRoster(eventId, roster, scheduledHours) {
        const panel = document.getElementById(`attendance-panel-${eventId}`);
        if (!panel) return;

        if (!roster || roster.length === 0) {
            panel.innerHTML = '<div class="text-muted small mb-0">No confirmed participants for this event yet.</div>';
            return;
        }

        const rows = roster.map(person => {
            const safeStaffId = this.escapeHtml(person.staffId);
            const status = person.status || '';
            const hours = (person.hoursAttended && person.hoursAttended !== 0)
                ? person.hoursAttended
                : (status === 'Present' ? scheduledHours : 0);

            return `
                <tr data-staff-id="${safeStaffId}">
                    <td>${this.escapeHtml(person.name)}</td>
                    <td class="text-muted small">${this.escapeHtml(person.department)}${person.unit ? ' - ' + this.escapeHtml(person.unit) : ''}</td>
                    <td>
                        <div class="btn-group btn-group-sm" role="group">
                            <button type="button" class="btn btn-outline-success attendance-btn-present ${status === 'Present' ? 'active' : ''}"
                                onclick="app.setAttendanceStatus('${eventId}', '${safeStaffId}', 'Present', ${scheduledHours})" title="Present">
                                <i class="fas fa-check"></i>
                            </button>
                            <button type="button" class="btn btn-outline-danger attendance-btn-absent ${status === 'Absent' ? 'active' : ''}"
                                onclick="app.setAttendanceStatus('${eventId}', '${safeStaffId}', 'Absent', ${scheduledHours})" title="Absent">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <input type="hidden" class="attendance-status-value" id="attendance-status-${eventId}-${safeStaffId}" value="${status}">
                    </td>
                    <td style="max-width: 110px;">
                        <input type="number" class="form-control form-control-sm attendance-hours-input" id="attendance-hours-${eventId}-${safeStaffId}"
                            min="0" step="0.5" value="${hours}"
                            oninput="app.onAttendanceHoursInput('${eventId}', '${safeStaffId}', ${scheduledHours})">
                    </td>
                </tr>
            `;
        }).join('');

        panel.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-2">
                <button type="button" class="btn btn-outline-success btn-sm" onclick="app.markAllPresent('${eventId}', ${scheduledHours})">
                    <i class="fas fa-check-double"></i> Mark All Present
                </button>
            </div>
            <div class="table-responsive">
                <table class="table table-sm align-middle">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Department / Unit</th>
                            <th>Status</th>
                            <th>Hours Attended</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
            <div id="attendance-save-message-${eventId}"></div>
            <button type="button" class="btn btn-success btn-sm" onclick="app.saveEventAttendance('${eventId}')">
                <i class="fas fa-save"></i> Save Attendance
            </button>
        `;

        roster.forEach(person => {
            this.applyAttendanceHoursStyle(eventId, this.escapeHtml(person.staffId), scheduledHours);
        });
    }

    setAttendanceStatus(eventId, staffId, status, scheduledHours) {
        const statusInput = document.getElementById(`attendance-status-${eventId}-${staffId}`);
        const hoursInput = document.getElementById(`attendance-hours-${eventId}-${staffId}`);
        if (!statusInput || !hoursInput) return;

        const cell = statusInput.parentElement;
        const presentBtn = cell ? cell.querySelector('.attendance-btn-present') : null;
        const absentBtn = cell ? cell.querySelector('.attendance-btn-absent') : null;

        statusInput.value = status;
        if (presentBtn) presentBtn.classList.toggle('active', status === 'Present');
        if (absentBtn) absentBtn.classList.toggle('active', status === 'Absent');

        hoursInput.value = status === 'Present' ? scheduledHours : 0;
        this.applyAttendanceHoursStyle(eventId, staffId, scheduledHours);
    }

    onAttendanceHoursInput(eventId, staffId, scheduledHours) {
        this.applyAttendanceHoursStyle(eventId, staffId, scheduledHours);
    }

    // Colors the hours input red/yellow/green (absent / present-but-incomplete
    // / present-with-full-hours) based on the row's current status and hours,
    // so a moderator can scan a whole roster at a glance.
    applyAttendanceHoursStyle(eventId, staffId, scheduledHours) {
        const statusInput = document.getElementById(`attendance-status-${eventId}-${staffId}`);
        const hoursInput = document.getElementById(`attendance-hours-${eventId}-${staffId}`);
        if (!statusInput || !hoursInput) return;

        const status = statusInput.value;
        const hours = parseFloat(hoursInput.value) || 0;

        hoursInput.classList.remove('attendance-hours-absent', 'attendance-hours-partial', 'attendance-hours-full');

        if (status === 'Absent') {
            hoursInput.classList.add('attendance-hours-absent');
        } else if (status === 'Present') {
            if (hours <= 0) {
                hoursInput.classList.add('attendance-hours-absent');
            } else if (hours >= scheduledHours) {
                hoursInput.classList.add('attendance-hours-full');
            } else {
                hoursInput.classList.add('attendance-hours-partial');
            }
        }
    }

    markAllPresent(eventId, scheduledHours) {
        const panel = document.getElementById(`attendance-panel-${eventId}`);
        if (!panel) return;
        panel.querySelectorAll('tr[data-staff-id]').forEach(row => {
            const staffId = row.getAttribute('data-staff-id');
            this.setAttendanceStatus(eventId, staffId, 'Present', scheduledHours);
        });
    }

    async saveEventAttendance(eventId) {
        const panel = document.getElementById(`attendance-panel-${eventId}`);
        const messageDiv = document.getElementById(`attendance-save-message-${eventId}`);
        if (!panel) return;

        const records = [];
        panel.querySelectorAll('tr[data-staff-id]').forEach(row => {
            const staffId = row.getAttribute('data-staff-id');
            const statusInput = row.querySelector('.attendance-status-value');
            const hoursInput = row.querySelector('.attendance-hours-input');
            const status = statusInput ? statusInput.value : '';
            if (!status) return; // skip rows left as "Not Marked"
            records.push({
                staffId,
                status,
                hours: hoursInput ? parseFloat(hoursInput.value) || 0 : 0
            });
        });

        if (records.length === 0) {
            if (messageDiv) this.showMessage(messageDiv, '<i class="fas fa-exclamation-circle"></i> Mark at least one participant as Present or Absent before saving.', 'warning');
            return;
        }

        const currentUser = authManager.getUser();

        try {
            const formData = new URLSearchParams();
            formData.append('action', CONFIG.ENDPOINTS.SAVE_ATTENDANCE);
            formData.append('eventId', eventId);
            if (panel.dataset.eventDate) formData.append('date', panel.dataset.eventDate);
            formData.append('records', JSON.stringify(records));
            formData.append('markedBy', currentUser ? (currentUser.name || currentUser.staffId || '') : '');

            const response = await fetch(CONFIG.API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: formData.toString()
            });

            const data = await response.json();

            if (data.success) {
                if (messageDiv) this.showMessage(messageDiv, `<i class="fas fa-check-circle"></i> ${this.escapeHtml(data.message)}`, 'success');
            } else if (messageDiv) {
                this.showMessage(messageDiv, `<i class="fas fa-times-circle"></i> ${this.escapeHtml(data.message || 'Failed to save attendance.')}`, 'danger');
            }
        } catch (error) {
            console.error('Error saving attendance:', error);
            if (messageDiv) this.showMessage(messageDiv, '<i class="fas fa-times-circle"></i> Failed to save attendance.', 'danger');
        }
    }

    // ===== Manage Events (Admin/Moderator) =====

    async loadManageEventsPage() {
        const yearSelect = document.getElementById('manage-events-year-select');
        const filterInput = document.getElementById('manage-events-filter');
        if (!yearSelect) return;

        const years = await this.fetchAvailableYears();
        const currentValue = yearSelect.value;
        yearSelect.innerHTML = years.length > 0
            ? '<option value="">Select Year...</option>' + years.map(y => `<option value="${y}">${y}</option>`).join('')
            : '<option value="">No years found</option>';
        yearSelect.value = currentValue;

        if (!currentValue) {
            this.manageEventsAllEvents = [];
            this.manageEventsCurrentList = [];
            document.getElementById('manage-events-tbody').innerHTML = '';
            document.getElementById('no-manage-events').style.display = 'block';
            if (filterInput) { filterInput.value = ''; filterInput.disabled = true; }
        }
    }

    async onManageEventsYearChange() {
        const year = document.getElementById('manage-events-year-select')?.value || '';
        const loadingEl = document.getElementById('manage-events-loading');
        const noEventsEl = document.getElementById('no-manage-events');
        const filterInput = document.getElementById('manage-events-filter');
        const tbody = document.getElementById('manage-events-tbody');
        if (!tbody) return;

        this.manageEventsAllEvents = [];
        tbody.innerHTML = '';
        if (noEventsEl) noEventsEl.style.display = 'none';

        if (!year) {
            if (noEventsEl) {
                noEventsEl.innerHTML = '<i class="fas fa-info-circle"></i> Select a year to see its events.';
                noEventsEl.style.display = 'block';
            }
            if (filterInput) { filterInput.value = ''; filterInput.disabled = true; }
            return;
        }

        if (loadingEl) loadingEl.style.display = 'block';

        try {
            const params = new URLSearchParams({
                action: CONFIG.ENDPOINTS.SEARCH_ATTENDANCE_EVENTS,
                dateFrom: `${year}-01-01`,
                dateTo: `${year}-12-31`
            });
            const response = await fetch(`${CONFIG.API_URL}?${params.toString()}`);
            const data = await response.json();
            if (loadingEl) loadingEl.style.display = 'none';

            if (!data.success || !data.events || data.events.length === 0) {
                if (noEventsEl) {
                    noEventsEl.innerHTML = '<i class="fas fa-info-circle"></i> No events found for this year.';
                    noEventsEl.style.display = 'block';
                }
                if (filterInput) filterInput.disabled = true;
                return;
            }

            this.manageEventsAllEvents = data.events;
            this.renderManageEventsTable(data.events);
            if (filterInput) { filterInput.value = ''; filterInput.disabled = false; }
        } catch (error) {
            console.error('Error loading events for management:', error);
            if (loadingEl) loadingEl.style.display = 'none';
            if (noEventsEl) {
                noEventsEl.innerHTML = '<i class="fas fa-times-circle"></i> Failed to load events.';
                noEventsEl.style.display = 'block';
            }
        }
    }

    filterManageEventsTable() {
        const filterTerm = (document.getElementById('manage-events-filter')?.value || '').trim().toLowerCase();
        const allEvents = this.manageEventsAllEvents || [];
        const filtered = filterTerm
            ? allEvents.filter(e => (e.eventName || '').toLowerCase().includes(filterTerm))
            : allEvents;
        this.renderManageEventsTable(filtered);
    }

    renderManageEventsTable(events) {
        const tbody = document.getElementById('manage-events-tbody');
        const noEventsEl = document.getElementById('no-manage-events');
        if (!tbody) return;

        this.manageEventsCurrentList = events || [];

        if (!events || events.length === 0) {
            tbody.innerHTML = '';
            if (noEventsEl) {
                noEventsEl.innerHTML = '<i class="fas fa-info-circle"></i> No events match that filter.';
                noEventsEl.style.display = 'block';
            }
            return;
        }
        if (noEventsEl) noEventsEl.style.display = 'none';

        // Flag any Event ID shared by more than one event in this list -
        // the same root cause that made two sessions' attendance mix
        // together on the Attendance page.
        const idCounts = {};
        events.forEach(e => {
            const key = (e.eventId || '').toString().trim().toLowerCase();
            idCounts[key] = (idCounts[key] || 0) + 1;
        });

        tbody.innerHTML = events.map((event, index) => {
            const isDuplicateId = idCounts[(event.eventId || '').toString().trim().toLowerCase()] > 1;
            const dateRange = event.endDate && event.endDate !== event.eventDate
                ? `${this.formatDate(event.eventDate)} - ${this.formatDate(event.endDate)}`
                : this.formatDate(event.eventDate);
            return `
                <tr>
                    <td>${this.escapeHtml(event.eventId)}${isDuplicateId ? ' <span class="badge bg-warning text-dark" title="This Event ID is shared by more than one event">Duplicate ID</span>' : ''}</td>
                    <td>${this.escapeHtml(event.eventName)}</td>
                    <td>${dateRange}</td>
                    <td>${event.duration || 0} hrs</td>
                    <td>${this.escapeHtml(event.department)}${event.unit ? ' / ' + this.escapeHtml(event.unit) : ''}</td>
                    <td>${this.escapeHtml(event.approvalStatus)}</td>
                    <td>${event.registeredCount || 0}</td>
                    <td>
                        <button type="button" class="btn btn-sm btn-outline-primary" onclick="app.openEditEventModal(${index})">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    openEditEventModal(index) {
        const event = (this.manageEventsCurrentList || [])[index];
        if (!event) return;

        document.getElementById('edit-event-message').innerHTML = '';
        document.getElementById('edit-event-original-id').value = event.eventId;
        document.getElementById('edit-event-id').value = event.eventId;
        document.getElementById('edit-event-name').value = event.eventName || '';
        document.getElementById('edit-event-start-date').value = event.eventDate || '';
        document.getElementById('edit-event-end-date').value = event.endDate || event.eventDate || '';
        document.getElementById('edit-event-duration').value = event.duration || '';
        document.getElementById('edit-event-hours-per-day').value = 5;
        document.getElementById('edit-event-department').value = event.department || '';
        document.getElementById('edit-event-unit').value = event.unit || '';
        document.getElementById('edit-event-capacity').value = event.maxCapacity || '';
        document.getElementById('edit-event-status').value = event.approvalStatus || 'Approved';
        document.getElementById('edit-event-description').value = event.description || '';
        document.getElementById('edit-event-venue').value = event.venue || '';
        document.getElementById('edit-event-facilitator').value = event.facilitator || '';

        const modal = new bootstrap.Modal(document.getElementById('editEventModal'));
        modal.show();
    }

    // Same auto-calc as Create Event's updateEventDuration(), for the Edit
    // Event modal's own Start/End Date + Hours per Day fields.
    updateEditEventDuration() {
        const startVal = document.getElementById('edit-event-start-date').value;
        const endVal = document.getElementById('edit-event-end-date').value;
        const durationInput = document.getElementById('edit-event-duration');
        const hoursPerDayInput = document.getElementById('edit-event-hours-per-day');
        if (!startVal || !endVal || !durationInput) return;

        const start = new Date(startVal);
        const end = new Date(endVal);
        if (end < start) return;

        const days = Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1;
        const hoursPerDay = parseFloat(hoursPerDayInput ? hoursPerDayInput.value : 5) || 5;
        durationInput.value = days * hoursPerDay;
    }

    async saveEditedEvent() {
        const messageDiv = document.getElementById('edit-event-message');

        const eventData = {
            originalEventId: document.getElementById('edit-event-original-id').value,
            eventId: document.getElementById('edit-event-id').value.trim(),
            eventName: document.getElementById('edit-event-name').value.trim(),
            eventDate: document.getElementById('edit-event-start-date').value,
            endDate: document.getElementById('edit-event-end-date').value,
            duration: document.getElementById('edit-event-duration').value,
            department: document.getElementById('edit-event-department').value.trim(),
            unit: document.getElementById('edit-event-unit').value.trim(),
            maxCapacity: document.getElementById('edit-event-capacity').value,
            approvalStatus: document.getElementById('edit-event-status').value,
            description: document.getElementById('edit-event-description').value.trim(),
            venue: document.getElementById('edit-event-venue').value.trim(),
            facilitator: document.getElementById('edit-event-facilitator').value.trim()
        };

        if (!eventData.eventId || !eventData.eventName || !eventData.eventDate || !eventData.endDate ||
            !eventData.duration || !eventData.department || !eventData.maxCapacity || !eventData.approvalStatus) {
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Please fill in all required fields</div>';
            return;
        }

        if (new Date(eventData.endDate) < new Date(eventData.eventDate)) {
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> End Date cannot be before Start Date</div>';
            return;
        }

        messageDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Saving changes...</div>';

        try {
            const params = new URLSearchParams({ action: CONFIG.ENDPOINTS.UPDATE_EVENT, ...eventData });
            const response = await fetch(`${CONFIG.API_URL}?${params.toString()}`);
            const data = await response.json();

            if (data.success) {
                messageDiv.innerHTML = `<div class="alert alert-success"><i class="fas fa-check-circle"></i> ${this.escapeHtml(data.message)}</div>`;
                setTimeout(() => {
                    const modal = bootstrap.Modal.getInstance(document.getElementById('editEventModal'));
                    if (modal) modal.hide();
                    messageDiv.innerHTML = '';
                    this.onManageEventsYearChange(); // refresh the table
                }, 1500);
            } else {
                messageDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-times-circle"></i> ${this.escapeHtml(data.message || 'Failed to update event')}</div>`;
            }
        } catch (error) {
            console.error('Error updating event:', error);
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Error updating event. Please try again.</div>';
        }
    }

    // ===== Add/Import Staff (Admin/Moderator) =====

    async handleAddStaff(e) {
        e.preventDefault();
        const messageDiv = document.getElementById('add-staff-message');

        const staffData = {
            staffId: document.getElementById('add-staff-id').value.trim(),
            name: document.getElementById('add-staff-name').value.trim(),
            gender: document.getElementById('add-staff-gender').value,
            designation: document.getElementById('add-staff-designation').value.trim(),
            department: document.getElementById('add-staff-department').value.trim(),
            unit: document.getElementById('add-staff-unit').value.trim(),
            institution: document.getElementById('add-staff-institution').value.trim(),
            yearsExperience: document.getElementById('add-staff-experience').value,
            email: document.getElementById('add-staff-email').value.trim(),
            phone: document.getElementById('add-staff-phone').value.trim(),
            dateJoined: document.getElementById('add-staff-date-joined').value,
            requiredCpdHours: document.getElementById('add-staff-required-hours').value
        };

        if (!staffData.staffId || !staffData.name || !staffData.designation || !staffData.department) {
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Staff ID, Name, Designation, and Department are required</div>';
            return;
        }

        messageDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Adding employee...</div>';

        try {
            const formData = new URLSearchParams();
            formData.append('action', CONFIG.ENDPOINTS.ADD_STAFF);
            Object.keys(staffData).forEach(key => formData.append(key, staffData[key]));

            const response = await fetch(CONFIG.API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: formData.toString()
            });
            const data = await response.json();

            if (data.success) {
                messageDiv.innerHTML = `<div class="alert alert-success"><i class="fas fa-check-circle"></i> ${this.escapeHtml(data.message)}</div>`;
                e.target.reset();
                document.getElementById('add-staff-required-hours').value = 20;
            } else {
                messageDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-times-circle"></i> ${this.escapeHtml(data.message || 'Failed to add employee')}</div>`;
            }
        } catch (error) {
            console.error('Error adding staff:', error);
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Error adding employee. Please try again.</div>';
        }
    }

    downloadStaffCsvTemplate() {
        const header = 'StaffID,Name,Gender,Designation,Institution,Department,Unit,YearsOfExperience,Email,Phone,DateJoined,RequiredCPDHours';
        const sampleRow = 'N1234,Jane Doe,Female,GN,Nizwa Hospital,Nursing Department,Emergency Department,3,jane.doe@example.com,99999999,2024-01-15,20';
        const csvContent = header + '\n' + sampleRow + '\n';

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'staff_import_template.csv';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    async uploadStaffCsv() {
        const fileInput = document.getElementById('staff-csv-file');
        const messageDiv = document.getElementById('staff-csv-message');
        const resultsDiv = document.getElementById('staff-csv-results');
        resultsDiv.innerHTML = '';

        if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Please choose a CSV file first</div>';
            return;
        }

        const file = fileInput.files[0];
        messageDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Importing...</div>';

        try {
            const csvText = await file.text();
            const formData = new URLSearchParams();
            formData.append('action', CONFIG.ENDPOINTS.IMPORT_STAFF_CSV);
            formData.append('csv', csvText);

            const response = await fetch(CONFIG.API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: formData.toString()
            });
            const data = await response.json();

            if (data.success) {
                messageDiv.innerHTML = `<div class="alert alert-success"><i class="fas fa-check-circle"></i> ${this.escapeHtml(data.message)}</div>`;
                if (data.results && data.results.length > 0) {
                    const rows = data.results.map(r => `
                        <tr>
                            <td>${this.escapeHtml(r.staffId)}</td>
                            <td>${this.escapeHtml(r.name)}</td>
                            <td>${r.status === 'imported' ? '<span class="badge bg-success">Imported</span>' : '<span class="badge bg-danger">Skipped</span>'}</td>
                            <td>${this.escapeHtml(r.reason)}</td>
                        </tr>
                    `).join('');
                    resultsDiv.innerHTML = `
                        <div class="table-responsive">
                            <table class="table table-sm">
                                <thead><tr><th>Staff ID</th><th>Name</th><th>Result</th><th>Reason</th></tr></thead>
                                <tbody>${rows}</tbody>
                            </table>
                        </div>
                    `;
                }
                fileInput.value = '';
            } else {
                messageDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-times-circle"></i> ${this.escapeHtml(data.message || 'Failed to import CSV')}</div>`;
            }
        } catch (error) {
            console.error('Error importing staff CSV:', error);
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Error reading or importing the CSV file.</div>';
        }
    }

    // ===== My CPD Report (every logged-in user) =====

    async loadMyCpdReportPage() {
        const loadingEl = document.getElementById('my-cpd-report-loading');
        const tbody = document.getElementById('my-cpd-report-tbody');
        const noDataEl = document.getElementById('no-my-cpd-report');
        if (!tbody) return;

        const currentUser = authManager.getUser();
        if (!currentUser || !currentUser.staffId) return;

        if (loadingEl) loadingEl.style.display = 'block';
        if (noDataEl) noDataEl.style.display = 'none';
        tbody.innerHTML = '';

        try {
            const response = await fetch(`${CONFIG.API_URL}?action=${CONFIG.ENDPOINTS.GET_MY_CPD_REPORT}&staffId=${encodeURIComponent(currentUser.staffId)}`);
            const data = await response.json();
            if (loadingEl) loadingEl.style.display = 'none';

            if (!data.success) {
                if (noDataEl) {
                    noDataEl.innerHTML = `<i class="fas fa-times-circle"></i> ${this.escapeHtml(data.message || 'Failed to load your CPD report.')}`;
                    noDataEl.style.display = 'block';
                }
                return;
            }

            document.getElementById('my-cpd-total-registered').textContent = data.summary.totalRegistered || 0;
            document.getElementById('my-cpd-total-attended').textContent = data.summary.totalAttended || 0;
            document.getElementById('my-cpd-total-hours').textContent = data.summary.totalHoursAttended || 0;

            if (!data.report || data.report.length === 0) {
                if (noDataEl) noDataEl.style.display = 'block';
                return;
            }

            const statusBadge = (status) => {
                if (status === 'Present') return '<span class="badge bg-success">Attended</span>';
                if (status === 'Absent') return '<span class="badge bg-danger">Absent</span>';
                return '<span class="badge bg-secondary">Registered</span>';
            };

            tbody.innerHTML = data.report.map(entry => `
                <tr>
                    <td>${this.escapeHtml(entry.eventName)}</td>
                    <td>${this.formatDate(entry.eventDate)}</td>
                    <td>${statusBadge(entry.status)}</td>
                    <td>${entry.hoursAttended || 0}</td>
                </tr>
            `).join('');
        } catch (error) {
            console.error('Error loading My CPD Report:', error);
            if (loadingEl) loadingEl.style.display = 'none';
            if (noDataEl) {
                noDataEl.innerHTML = '<i class="fas fa-times-circle"></i> Failed to load your CPD report.';
                noDataEl.style.display = 'block';
            }
        }
    }

    // Utility Functions
    showMessage(element, message, type) {
        // Map old types to Bootstrap alert classes
        const typeMap = {
            'error': 'danger',
            'success': 'success',
            'info': 'info',
            'warning': 'warning'
        };
        
        const alertType = typeMap[type] || type;
        element.innerHTML = `<div class="alert alert-${alertType} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>`;
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            element.innerHTML = '';
        }, 5000);
    }

    formatDate(dateString) {
        if (!dateString) return 'TBA';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    /**
     * Open Create Event Modal (Admin only)
     */
    openCreateEventModal() {
        // Clear form
        document.getElementById('create-event-form').reset();
        document.getElementById('create-event-message').innerHTML = '';
        
        // Set default Start/End Date to tomorrow (one-day event) and
        // recompute Duration from the default 5 hrs/day.
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        document.getElementById('event-start-date').valueAsDate = tomorrow;
        document.getElementById('event-end-date').valueAsDate = tomorrow;
        document.getElementById('event-hours-per-day').value = 5;
        this.updateEventDuration();

        // Set default expiry date (30 days from now) if exists
        const expiryInput = document.getElementById('announcement-expiry');
        if (expiryInput) {
            const expiry = new Date();
            expiry.setDate(expiry.getDate() + 30);
            expiryInput.valueAsDate = expiry;
        }
        
        // Open modal
        const modal = new bootstrap.Modal(document.getElementById('createEventModal'));
        modal.show();
    }

    // Recomputes Duration (Hours) from Start/End Date and Hours per Day:
    // (days inclusive) x hoursPerDay. Admin can still edit the result by hand
    // afterwards - this only runs again if a date or hours/day field changes.
    updateEventDuration() {
        const startVal = document.getElementById('event-start-date').value;
        const endVal = document.getElementById('event-end-date').value;
        const durationInput = document.getElementById('event-duration');
        const hoursPerDayInput = document.getElementById('event-hours-per-day');
        if (!startVal || !endVal || !durationInput) return;

        const start = new Date(startVal);
        const end = new Date(endVal);
        if (end < start) return;

        const days = Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1;
        const hoursPerDay = parseFloat(hoursPerDayInput ? hoursPerDayInput.value : 5) || 5;
        durationInput.value = days * hoursPerDay;
    }

    /**
     * Create new CPD event
     */
    async createEvent() {
        const messageDiv = document.getElementById('create-event-message');
        
        // Get form values
        const startDate = document.getElementById('event-start-date').value;
        const endDate = document.getElementById('event-end-date').value;
        const eventData = {
            eventId: document.getElementById('event-id').value.trim(),
            eventName: document.getElementById('event-name').value.trim(),
            eventDate: startDate,
            endDate: endDate,
            duration: document.getElementById('event-duration').value,
            department: document.getElementById('event-department').value.trim(),
            unit: document.getElementById('event-unit').value.trim(),
            maxCapacity: document.getElementById('event-capacity').value,
            approvalStatus: document.getElementById('event-status').value,
            description: document.getElementById('event-description').value.trim(),
            venue: document.getElementById('event-venue').value.trim(),
            facilitator: document.getElementById('event-facilitator').value.trim()
        };

        // Validation
        if (!eventData.eventId || !eventData.eventName || !eventData.eventDate ||
            !eventData.endDate || !eventData.duration || !eventData.department ||
            !eventData.maxCapacity || !eventData.approvalStatus) {
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Please fill in all required fields</div>';
            return;
        }

        if (new Date(eventData.endDate) < new Date(eventData.eventDate)) {
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> End Date cannot be before Start Date</div>';
            return;
        }

        // Show loading
        messageDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Creating event...</div>';
        
        try {
            // Build query string
            const params = new URLSearchParams({
                action: 'createEvent',
                ...eventData
            });
            
            const response = await fetch(`${CONFIG.API_URL}?${params.toString()}`);
            const data = await response.json();
            
            if (data.success) {
                messageDiv.innerHTML = '<div class="alert alert-success"><i class="fas fa-check-circle"></i> Event created successfully!</div>';
                
                // Close modal after 2 seconds and reload events
                setTimeout(() => {
                    const modal = bootstrap.Modal.getInstance(document.getElementById('createEventModal'));
                    if (modal) modal.hide();
                    messageDiv.innerHTML = '';
                    this.loadEvents(); // Reload events list
                }, 2000);
            } else {
                messageDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-times-circle"></i> ${data.message || 'Failed to create event'}</div>`;
            }
        } catch (error) {
            console.error('Create event error:', error);
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Error creating event. Please try again.</div>';
        }
    }
    
    /**
     * Open Create Announcement Modal (Admin only)
     */
    openCreateAnnouncementModal() {
        // Clear form
        document.getElementById('create-announcement-form').reset();
        document.getElementById('create-announcement-message').innerHTML = '';
        
        // Set default expiry date (30 days from now)
        const expiry = new Date();
        expiry.setDate(expiry.getDate() + 30);
        document.getElementById('announcement-expiry').valueAsDate = expiry;
        
        // Set default status to Active
        document.getElementById('announcement-status').value = 'Active';
        
        // Open modal
        const modal = new bootstrap.Modal(document.getElementById('createAnnouncementModal'));
        modal.show();
    }
    
    /**
     * Create new announcement
     */
    async createAnnouncement() {
        const messageDiv = document.getElementById('create-announcement-message');
        
        // Get form values
        const announcementData = {
            id: document.getElementById('announcement-id').value.trim(),
            title: document.getElementById('announcement-title').value.trim(),
            message: document.getElementById('announcement-message').value.trim(),
            priority: document.getElementById('announcement-priority').value,
            expiryDate: document.getElementById('announcement-expiry').value,
            status: document.getElementById('announcement-status').value
        };
        
        // Validation
        if (!announcementData.id || !announcementData.title || !announcementData.message || 
            !announcementData.priority || !announcementData.expiryDate || !announcementData.status) {
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Please fill in all required fields</div>';
            return;
        }
        
        // Show loading
        messageDiv.innerHTML = '<div class="alert alert-info"><i class="fas fa-spinner fa-spin"></i> Creating announcement...</div>';
        
        try {
            // Build query string
            const params = new URLSearchParams({
                action: 'createAnnouncement',
                ...announcementData,
                createdBy: authManager.currentUser ? authManager.currentUser.name : 'Admin'
            });
            
            const response = await fetch(`${CONFIG.API_URL}?${params.toString()}`);
            const data = await response.json();
            
            if (data.success) {
                messageDiv.innerHTML = '<div class="alert alert-success"><i class="fas fa-check-circle"></i> Announcement created successfully!</div>';
                
                // Close modal after 2 seconds and reload announcements
                setTimeout(() => {
                    const modal = bootstrap.Modal.getInstance(document.getElementById('createAnnouncementModal'));
                    if (modal) modal.hide();
                    messageDiv.innerHTML = '';
                    this.loadAnnouncements(); // Reload announcements list
                }, 2000);
            } else {
                messageDiv.innerHTML = `<div class="alert alert-danger"><i class="fas fa-times-circle"></i> ${data.message || 'Failed to create announcement'}</div>`;
            }
        } catch (error) {
            console.error('Create announcement error:', error);
            messageDiv.innerHTML = '<div class="alert alert-danger"><i class="fas fa-times-circle"></i> Error creating announcement. Please try again.</div>';
        }
    }
}

// Initialize app when DOM is ready
let app;
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        app = new NursingCPDApp();
    });
} else {
    app = new NursingCPDApp();
}
