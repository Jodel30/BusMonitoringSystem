

/* USER MANAGEMENT*/
function openAccountModal() {
    document.getElementById('accountModalOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeAccountModal() {
    document.getElementById('accountModalOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}

function closeAccountModalOutside(e) {
    if (e.target.id === "accountModalOverlay") closeAccountModal();
}

function openAccountUpdateModal(username, password , isActive) {
    // 1. Fill the hidden field and the visible input
    document.getElementById('upd-original-username').value = username;
    document.getElementById('upd-new-username').value = username;
    document.getElementById('upd-is-active').value = isActive;
    // 2. Open the modal using the CORRECT ID from your HTML
    const modal = document.getElementById('accountUpdateOverlay');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

/* --- FIX: Matches the close button in your HTML --- */
function closeAccountUpdateModal() {
    const modal = document.getElementById('accountUpdateOverlay');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}
function updateRoleFields() {
    const role = document.getElementById('roleSelector').value;

    // 1. Get all containers
    const sections = {
        'lgu': document.getElementById('fields-lgu'),
        'school': document.getElementById('fields-school'),
        'driver': document.getElementById('fields-driver')
    };

    // 2. Hide everything and DISABLE all internal inputs
    for (let key in sections) {
        if (sections[key]) {
            sections[key].style.display = 'none';
            // Disable all inputs inside this section so they don't send empty data
            const inputs = sections[key].querySelectorAll('input');
            inputs.forEach(input => input.disabled = true);
        }
    }

    // 3. Show the selected section and ENABLE its inputs
    if (sections[role]) {
        sections[role].style.display = 'block';
        const activeInputs = sections[role].querySelectorAll('input');
        activeInputs.forEach(input => input.disabled = false);
    }
}

let currentStudentLogs = [];

/*STUDENT REGISTRY MODULE (WITH ALERTS)*/

function toggleStudentReports() {
    const container = document.getElementById('stu-filter-area');
    const btn = document.getElementById('stu-toggle-btn');
    const badge = document.getElementById('stu-badge-wrapper');

    if (container.style.display === 'none' || container.style.display === '') {
        // 1. OPEN MODE: Show filters
        container.style.display = 'flex';
        if (badge) badge.style.display = 'none';

        btn.innerHTML = 'Generate Report <i class="fa-solid fa-check"></i>';
        btn.style.background = '#102a43'; // Navy Blue
    }
    else {
        // 2. GENERATE MODE: 
        // Run the filter logic. It returns the number of students found.
        const foundCount = applyStudentTableFilters();

        if (foundCount > 0) {
            // SUCCESS: Students found, close the bar
            container.style.display = 'none';
            if (badge) badge.style.display = 'flex';
            btn.innerHTML = 'View Trip Summary <i class="fa-solid fa-arrow-right"></i>';
            btn.style.background = ''; // Reverts to CSS gradient
            console.log(`Success: Found ${foundCount} students.`);
        }
        else {
            // ERROR: No students found, show modal and KEEP bar open
            stu_showSystemAlert("No Records Found", "No students match the selected Address and Grade. Try a different combination.");

            // Optional: Reset table to show everyone again so it's not blank
            const rows = document.querySelectorAll("#lguStudentTable tbody tr");
            rows.forEach(row => row.style.display = "");
        }
    }
}

// THE FILTER LOGIC 
function applyStudentTableFilters() {
   
    const addrEl = document.getElementById('stu-filter-address');
    const gradeEl = document.getElementById('stu-filter-grade');

   
    if (!addrEl || !gradeEl) {
        console.error("Filter elements not found! Check your HTML IDs.");
        return 0;
    }

    const selectedAddr = addrEl.value.toUpperCase();
    const selectedGrade = gradeEl.value.toUpperCase();

    
    const rows = document.querySelectorAll("#lguStudentTable tbody tr");
    let matchCount = 0;

    rows.forEach(row => {
        
        if (row.cells.length < 4) return;

       
        const rowGradeText = row.cells[2].innerText.toUpperCase().trim();
        const rowAddrText = row.cells[3].innerText.toUpperCase().trim();

       
        const matchesGrade = (selectedGrade === "ALL" || rowGradeText.includes(selectedGrade));
        const matchesAddr = (selectedAddr === "ALL" || rowAddrText.includes(selectedAddr));

       
        if (matchesGrade && matchesAddr) {
            row.style.display = "";
            matchCount++;
        } else {
            row.style.display = "none";
        }
    });

    return matchCount;
}

/* --- STUDENT ALERT MODAL HELPERS --- */
function stu_showSystemAlert(title, message) {
    const modal = document.getElementById('stuAlertOverlay');
    if (document.getElementById('stu-alert-title')) document.getElementById('stu-alert-title').innerText = title;
    if (document.getElementById('stu-alert-message')) document.getElementById('stu-alert-message').innerText = message;

    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden'; // Stop background scroll
    }
}

function stu_closeAlert() {
    const modal = document.getElementById('stuAlertOverlay');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto'; // Restore scroll
    }
}

// EXISTING SEARCH BAR LOGIC
function filterLguTable() {
    const input = document.getElementById("lguStudentSearch").value.toUpperCase();
    const rows = document.querySelectorAll("#lguStudentTable tbody tr");
    rows.forEach(row => {
        row.style.display = row.innerText.toUpperCase().includes(input) ? "" : "none";
    });
}
// --- STUDENT PROFILE MODAL ---
function viewStudentInfo(photo, name, lrn, grade, section, address, parent, contact, sid) {
    // 1. Reset UI
    const historyBody = document.getElementById('boarding-history-body');
    const totalTripsEl = document.getElementById('info-total-trips');
    const manualCountEl = document.getElementById('info-manual-scans');

    if (historyBody) historyBody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">Fetching logs...</td></tr>';
    if (totalTripsEl) totalTripsEl.innerText = "0";
    if (manualCountEl) manualCountEl.innerText = "0";

    // 2. SET STATIC INFO
    document.getElementById('info-name').innerText = name;
    document.getElementById('info-lrn').innerText = lrn;
    document.getElementById('info-grade').innerText = grade;
    document.getElementById('info-section').innerText = section;
    document.getElementById('info-address').innerText = address || "N/A";
    document.getElementById('info-parent').innerText = parent || "N/A";
    document.getElementById('info-contact').innerText = contact || "N/A";
    document.getElementById('info-id').innerText = sid || "N/A";

    const photoEl = document.getElementById('info-photo');
    if (photoEl) photoEl.src = (photo && photo !== '') ? photo : '/lib/default-avatar.png';

    // 3. Show the modal
    document.getElementById('studentInfoOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';

    // 4. FETCH DATA
   
    fetch(`/SchoolDashboard/GetStudentData?lrn=${encodeURIComponent(lrn)}`)
        .then(response => {
            if (!response.ok) throw new Error("Server Error: " + response.status);
            return response.json();
        })
        .then(data => {
            if (data.success) {
                // Update the Pills
                document.getElementById('info-reg-date').innerText = data.regDate; 
                if (totalTripsEl) totalTripsEl.innerText = data.totalTrips || "0";
                if (manualCountEl) manualCountEl.innerText = data.manualCount || "0";

                // Populate Table
                if (historyBody) {
                    historyBody.innerHTML = "";
                    if (data.tripHistory && data.tripHistory.length > 0) {
                        data.tripHistory.forEach(log => {
                            // Match badge colors
                            const isManual = log.status === "Manual";
                            const badgeStyle = isManual
                                ? "background:#fffbeb; color:#d97706; border: 1px solid #fde68a;"
                                : "background:#dcfce7; color:#15803d; border: 1px solid #bbf7d0;";

                            historyBody.innerHTML += `
                                <tr>
                                    <td>${log.date}</td>
                                    <td><span class="id-tag">${log.tripId}</span></td>
                                    <td style="font-weight:700; color:#0077b6;">${log.scanTime}</td>
                                      <td style="font-weight:700; color:#0891b2;">${log.dropTime}</td>
                                    <td>
                                        <span class="status" style="font-size:10px; padding:4px 10px; border-radius:50px; font-weight:800; ${badgeStyle}">
                                            ${log.status}
                                        </span>
                                    </td>
                                </tr>`;
                        });
                    } else {
                        historyBody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:30px; color:#94a3b8;">No records found.</td></tr>';
                    }
                }
            } else {
                if (historyBody) historyBody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:orange; padding:20px;">${data.message || 'Student not found.'}</td></tr>`;
            }
        })
        .catch(err => {
            console.error("Critical Fetch Error:", err);
            if (historyBody) historyBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:#ef4444; padding:20px;">Failed to load data. Please check connection.</td></tr>';
        });
}  
// --- NEW: MODAL FILTER LOGIC ---

// 1. Toggle visibility of inputs (Date/Month)
function toggleStuInput(mode, btn) {
    document.querySelectorAll('.stu-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const weeklyBox = document.getElementById('stu-weekly-box');
    const monthlyBox = document.getElementById('stu-monthly-box');

    if (mode === 'weekly') {
        weeklyBox.style.display = 'block';
        monthlyBox.style.display = 'none';
    } else if (mode === 'monthly') {
        weeklyBox.style.display = 'none';
        monthlyBox.style.display = 'block';
    } else {
        // "All" mode
        weeklyBox.style.display = 'none';
        monthlyBox.style.display = 'none';
        renderStudentHistoryTable(currentStudentLogs);
        document.getElementById('info-total-trips').innerText = currentStudentLogs.length;
    }
}

// 2. Filter the data based on selection
function applyStuFilter(mode) {
    let filtered = [];

    if (mode === 'weekly') {
        const selectedDate = document.getElementById('stu-date-input').value;
        if (!selectedDate) return;

        // Convert YYYY-MM-DD to MMM DD, YYYY to match backend format
        const dateObj = new Date(selectedDate);
        const formattedDate = dateObj.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

        filtered = currentStudentLogs.filter(log => log.date === formattedDate);
    }
    else if (mode === 'monthly') {
        const selectedMonth = document.getElementById('stu-month-input').value; // Format: YYYY-MM
        if (!selectedMonth) return;

        const dateObj = new Date(selectedMonth + "-01");
        const monthYear = dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

        filtered = currentStudentLogs.filter(log => log.date.includes(monthYear));
    }

    renderStudentHistoryTable(filtered);
    document.getElementById('info-total-trips').innerText = filtered.length;
}

function renderStudentHistoryTable(logs) {
    const historyBody = document.getElementById('boarding-history-body');
    historyBody.innerHTML = "";
    if (logs && logs.length > 0) {
        logs.forEach(log => {
            historyBody.innerHTML += `<tr><td>${log.date}</td><td><span class="id-tag">${log.tripId}</span></td><td>${log.scanTime}</td><td><span class="status success">${log.status}</span></td></tr>`;
        });
    } else {
        historyBody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">No records found.</td></tr>';
    }
}

function closeInfoView() {
    document.getElementById('studentInfoOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}

/*4. TRANSPORT ACTIVITY (REPORTS) MODULE*/
function showAdminAlert(title, message, isError = true) {
    const modal = document.getElementById('adminAlertOverlay');
    const iconBox = document.getElementById('admin-alert-icon-box');
    const icon = document.getElementById('admin-alert-icon');

    document.getElementById('admin-alert-title').innerText = title;
    document.getElementById('admin-alert-message').innerText = message;

    // Change color based on success or error
    if (isError) {
        iconBox.style.background = "#fee2e2";
        iconBox.style.color = "#ef4444";
        icon.className = "fa-solid fa-circle-xmark";
    } else {
        iconBox.style.background = "#dcfce7";
        iconBox.style.color = "#15803d";
        icon.className = "fa-solid fa-circle-check";
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeAdminAlert() {
    document.getElementById('adminAlertOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}
function rp_handleMainToggle() {
    const area = document.getElementById('rp-filter-area');
    const badge = document.getElementById('rp-visual-badge');
    const btn = document.getElementById('rp-toggle-btn');

    // 1. IF HIDDEN -> SHOW FILTERS
    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'flex';
        if (badge) badge.style.display = 'none';
        btn.innerHTML = 'Generate Report <i class="fa-solid fa-check"></i>';
        btn.style.background = '#102a43'; // Dark Navy
    }
    // 2. IF VISIBLE -> RUN FILTER AND GO BACK
    else {
        if (runTripFilter()) {
            area.style.display = 'none';
            if (badge) badge.style.display = 'flex';
            btn.innerHTML = 'View Transport Activity <i class="fa-solid fa-arrow-right"></i>';
            btn.style.background = '';
        }
    }
}

function runTripFilter() {
    
    const isDaily = document.getElementById('rp-daily-box').style.display !== 'none';
    const dateInput = document.getElementById('rp-date-input');
    const monthInput = document.getElementById('rp-month-input');

    if (isDaily && !dateInput.value) {
        showAdminAlert("Missing Date", "Please select a specific day to generate the report.");
        return false;
    }
    if (!isDaily && !monthInput.value) {
        showAdminAlert("Missing Month", "Please select a month to view the summary.");
        return false;
    }

    let filterText = "";

   
    if (isDaily) {
        const d = new Date(dateInput.value);
       
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const yyyy = d.getFullYear();
        filterText = mm + "/" + dd + "/" + yyyy;
    } else {
        const d = new Date(monthInput.value + "-01");
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yyyy = d.getFullYear();
       
        filterText = mm + "/" + yyyy;
    }

    console.log("Filtering LGU Trips for: " + filterText);

    // C. Loop through the rows in the Transport Activity table
    const rows = document.querySelectorAll('.report-results tbody tr');
    let foundCount = 0;

    rows.forEach(row => {
        // Skip the "No records" row if it exists
        if (row.cells.length < 3) return;

        // Index 2 is the 'DATE' column
        const dateCell = row.cells[2].innerText.trim();

        if (dateCell.includes(filterText)) {
            row.style.display = ""; // Show
            foundCount++;
        } else {
            row.style.display = "none"; // Hide
        }
    });

    if (foundCount === 0) {
        showAdminAlert("No Data Found", `There are no transport logs recorded for ${filterText}.`);
        // Reset table to show everything so it's not permanently empty
        rows.forEach(r => r.style.display = "");
        return false;
    }

    return true;
}
/* --- SUB-TOGGLE: Daily vs Monthly --- */
function lgu_switchReport(type, clickedBtn) {
    const dailyBox = document.getElementById('rp-daily-box');
    const monthlyBox = document.getElementById('rp-monthly-box');
    const parentContainer = clickedBtn.parentElement;
    const btns = parentContainer.querySelectorAll('.toggle-btn');

    btns.forEach(btn => btn.classList.remove('active'));
    clickedBtn.classList.add('active');

    if (type === 'daily') {
        if (dailyBox) dailyBox.style.display = 'block';
        if (monthlyBox) monthlyBox.style.display = 'none';
    } else {
        if (dailyBox) dailyBox.style.display = 'none';
        if (monthlyBox) monthlyBox.style.display = 'block';
    }
}
// --- TRIP DETAILS MODAL & MANIFEST ---
function viewTripDetails(id, date, driver, start, end, count, shift, busNumber, driverName) {
    // 1. Fill Header and Basic Info
    document.getElementById('det-trip-id').innerText = id;
    document.getElementById('det-date').innerText = date || "N/A";
    document.getElementById('det-driver').innerText = driver || "N/A"; // Bus Aide (Scanner)

    // 2. Fill the specific Bus/Driver fields
    document.getElementById('det-bus-used').innerText = busNumber || "No Bus Assigned";
    document.getElementById('det-main-driver').innerText = driverName || "Unassigned";

    // 3. Fill Times and Counts
    document.getElementById('det-start').innerText = start || "N/A";
    document.getElementById('det-end').innerText = end || "N/A";
    document.getElementById('det-count').innerText = count || "0";

    // 4. Fetch Student Manifest
    const tbody = document.querySelector('#tripManifestTable tbody');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:30px;">Loading manifest...</td></tr>';

    fetch(`/SchoolDashboard/GetTripManifest?tripId=${id}`)
        .then(res => res.json())
        .then(data => {
            tbody.innerHTML = "";
            if (data.students && data.students.length > 0) {
                data.students.forEach(stu => {
                    tbody.innerHTML += `
                        <tr>
                            <td style="padding:15px;"><strong>${stu.name}</strong></td>
                            <td>${stu.level} - ${stu.section}</td>
                            <td>${stu.address}</td>
                            <td>${stu.time}</td>
                            <td style="color:#0077b6; font-weight:bold;">${stu.exitTime}</td> 
                            <td style="text-align:center;"><span class="status success">${stu.status}</span></td>
                        </tr>`;
                });
            } else {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:30px;">No students scanned.</td></tr>';
            }
        });

    // 5. Show Modal
    document.getElementById('tripDetailOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeTripView() {
    document.getElementById('tripDetailOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}
function toggleNotifModal() {
    const modal = document.getElementById('notifModal');
    if (modal.style.display === "block") {
        modal.style.display = "none";
    } else {
        modal.style.display = "block";
        // Animation trigger
        modal.style.animation = "notifFadeDown 0.3s ease-out forwards";
    }
}

// Close when clicking anywhere outside the modal
window.addEventListener('click', function (e) {
    const modal = document.getElementById('notifModal');
    const wrapper = document.querySelector('.notif-wrapper');
    if (!wrapper.contains(e.target) && !modal.contains(e.target)) {
        modal.style.display = 'none';
    }
});

function openLowUsageModal() {
    document.getElementById('lowUsageModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeLowUsageModal() {
    document.getElementById('lowUsageModal').classList.remove('active');
    document.body.style.overflow = 'auto';
}

function reviewLowUsage(lrn) {
    // 1. Resolve alert in backend
    fetch(`/LguDashboard/ResolveLowUsageAlert?lrn=${lrn}`, { method: 'POST' })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                //  REMOVE STUDENT FROM ALERT LIST ---
               
                const alertRows = document.querySelectorAll('#lowUsageModal tbody tr');
                alertRows.forEach(row => {
                    if (row.innerText.includes(lrn)) {
                        row.style.transition = "0.3s";
                        row.style.opacity = "0";
                        setTimeout(() => row.remove(), 300); // Delete from HTML
                    }
                });

                // --- DECREASE NOTIFICATION BADGE ---
                const badge = document.querySelector('.notif-badge');
                if (badge) {
                    let currentCount = parseInt(badge.innerText);
                    if (currentCount > 1) {
                        badge.innerText = currentCount - 1;
                    } else {
                        badge.remove(); // Hide the red circle if it was the last one
                    }
                }

                // 2. Standard flow: Close modal and Navigate
                closeLowUsageModal();
                window.location.hash = 'students';

                // 3. Open the actual profile for review
                setTimeout(() => {
                    const rows = document.querySelectorAll('#lguStudentTable tbody tr');
                    rows.forEach(row => {
                        if (row.innerText.includes(lrn)) {
                            const infoBtn = row.querySelector('.btn-view-info');
                            if (infoBtn) infoBtn.click();
                        }
                    });
                }, 600);
            }
        });
}
/* --- UPDATED VIEW ACCOUNT DETAILS (8 Parameters) --- */
function viewAccountDetails(name, user, role, address, schoolId, contact, email, password) {
   
    console.log("Opening details for:", name);

    
    document.getElementById('acc-display-name').innerText = name || "User";
    document.getElementById('acc-username').innerText = "@" + (user || "unknown");

   
    document.getElementById('acc-password').innerText = "••••••••";

    document.getElementById('acc-contact').innerText = contact || "N/A";
    document.getElementById('acc-email').innerText = email || "N/A";
    document.getElementById('acc-address').innerText = address || "N/A";

    
    const schoolIdContainer = document.getElementById('acc-school-id-container');
    const emailContainer = document.getElementById('acc-email-container');
    const addressContainer = document.getElementById('acc-address-container');
    const roleBadge = document.getElementById('acc-display-role');

    
    if (schoolIdContainer) schoolIdContainer.style.display = 'none';
    if (emailContainer) emailContainer.style.display = 'none';
    if (addressContainer) addressContainer.style.display = 'block';

    
    if (role === 'lgu') {
        roleBadge.innerText = "LGU SUPERVISOR";
        roleBadge.style.background = "#fee2e2";
        roleBadge.style.color = "#991b1b";
    }
    else if (role === 'school') {
        roleBadge.innerText = "SCHOOL AIDE";
        roleBadge.style.background = "#e0f2fe";
        roleBadge.style.color = "#075985";

        if (schoolIdContainer) {
            schoolIdContainer.style.display = 'block';
            document.getElementById('acc-school-id').innerText = schoolId || "N/A";
        }
        if (emailContainer) emailContainer.style.display = 'block';
    }
    else if (role === 'driver') {
        roleBadge.innerText = "BUS AIDE";
        roleBadge.style.background = "#f1f5f9";
        roleBadge.style.color = "#475569";
    }

    
    document.getElementById('accountInfoOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeAccountInfo() {
    document.getElementById('accountInfoOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}

// --- SCROLL SPY LOGIC ---
window.addEventListener('scroll', () => {
    let current = "";
    const sections = document.querySelectorAll('section.main-content');
    const navLinks = document.querySelectorAll('.top-nav a');

    // 1. Get the current section ID
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if (pageYOffset >= (sectionTop - 250)) { // Adjusted offset for better accuracy
            current = section.getAttribute('id');
        }
    });

    // 2. Update the navbar links
    navLinks.forEach(link => {
        link.classList.remove('active');

        // FIX: Only add 'active' if 'current' is NOT an empty string
        // and if it matches the link's href
        if (current !== "" && link.getAttribute('href').includes(current)) {
            link.classList.add('active');
        }
    });

    // 3. AUTO-FIX: If at the very top of the page, force the first link (Dashboard) to be active
    if (pageYOffset < 150) {
        navLinks.forEach(link => link.classList.remove('active'));
        if (navLinks.length > 0) {
            navLinks[0].classList.add('active');
        }
    }
});

    function toggleSidebar() {
        document.getElementById('mobileSidebar').classList.toggle('active');
    document.getElementById('sidebarOverlay').classList.toggle('active');
    }

   

window.onclick = function (event) {
    // 1. If clicking outside Admin Profile
    if (!event.target.matches('.profile-btn') && !event.target.closest('.user-dropdown-modal')) {
        const adminModal = document.getElementById('userModal');
        const schoolModal = document.getElementById('lgu_profileBox');

        if (adminModal && adminModal.style.display === 'block') adminModal.style.display = 'none';
        if (schoolModal && schoolModal.style.display === 'block') schoolModal.style.display = 'none';
    }
}

async function exportTransportReport() {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4'); // Portrait Mode

        const dailyBox = document.getElementById('rp-daily-box');
        const isDaily = dailyBox && dailyBox.style.display !== 'none';
        const selectedDate = document.getElementById('rp-date-input').value;

        // 1. Header Styling
        doc.setFontSize(18);
        doc.setTextColor(0, 119, 182);
        doc.text("Libreng Sakay Monitoring System", 14, 15);
        doc.setFontSize(11);
        doc.setTextColor(100);
        doc.text(`Official Transport Report - Generated: ${new Date().toLocaleString()}`, 14, 22);

        // 2. Find the Summary Table
        const table = document.querySelector('.report-results table');
        const visibleRows = Array.from(table.querySelectorAll('tbody tr')).filter(tr => tr.style.display !== 'none');

        if (visibleRows.length === 0) {
            alert("No data visible to export. Please generate a report first.");
            return;
        }

        // 3. THE FIX: Build Summary Data with Bus and Driver info
        const summaryHeaders = [['ID', 'Shift', 'Date', 'Bus Aide', 'Vehicle', 'Driver', 'Total']];
        const summaryBody = visibleRows.map(row => [
            row.cells[0].innerText.trim(),
            row.cells[1].innerText.trim(),
            row.cells[2].innerText.trim(),
            row.cells[3].innerText.trim(),
            // Pull the hidden data from the row attributes
            row.getAttribute('data-bus') || 'N/A',
            row.getAttribute('data-driver') || 'N/A',
            row.cells[4].innerText.trim()
        ]);

        // Draw the Summary Table
        doc.autoTable({
            head: summaryHeaders,
            body: summaryBody,
            startY: 30,
            theme: 'striped',
            headStyles: { fillColor: [16, 42, 67] }, // Navy Header
            styles: { fontSize: 8 }
        });

        // 4. IF DAILY MODE: Fetch Student Manifests
        if (isDaily && selectedDate) {
            let currentY = doc.lastAutoTable.finalY + 15;

            for (const row of visibleRows) {
                const tripId = row.cells[0].innerText.trim();
                const schedule = row.cells[1].innerText.trim();
                const aideName = row.cells[3].innerText.trim();

                const response = await fetch(`/SchoolDashboard/GetTripManifest?tripId=${tripId}`);
                const data = await response.json();

                if (data.success && data.students.length > 0) {
                    if (currentY > 240) { doc.addPage(); currentY = 20; }

                    doc.setFontSize(11);
                    doc.setTextColor(0);
                    doc.setFont(undefined, 'bold');
                    doc.text(`Trip ${tripId} (${schedule}) - Bus Aide: ${aideName}`, 14, currentY);
                    currentY += 5;

                    doc.autoTable({
                        head: [['Student Name', 'Grade/Section', 'Home Address', 'Time', 'Entry Method']],
                        body: data.students.map(s => [s.name, s.level + " - " + s.section, s.address, s.time, s.status]),
                        startY: currentY,
                        theme: 'grid',
                        headStyles: { fillColor: [0, 119, 182] },
                        styles: { fontSize: 8 }
                    });

                    currentY = doc.lastAutoTable.finalY + 15;
                }
            }
        }

        doc.save(`STMS_Detailed_Report_${new Date().getTime()}.pdf`);

    } catch (err) {
        console.error("PDF Error:", err);
        alert("Could not generate PDF. Check console (F12) for details.");
    }
}
function toggleSidebar() {
    const sidebar = document.getElementById('mobileSidebar');
    const overlay = document.getElementById('sidebarOverlay');

    sidebar.classList.toggle('active');
    overlay.classList.toggle('active');
}

function dismissAllNotifications() {
    if (confirm("Mark all notifications as read?")) {
        fetch('/LguDashboard/DismissAllNotifications', { method: 'POST' })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    window.location.reload(); // Refresh to clear the Bell Icon
                }
            });
    }
}

function openAddDriverModal() {
    const modal = document.getElementById('addDriverModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('active');
        document.body.style.overflow = 'hidden'; 
    }
}

function closeAddDriverModal() {
    const modal = document.getElementById('addDriverModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

function closeAddDriverModalOutside(event) {
    if (event.target.id === 'addDriverModal') {
        closeAddDriverModal();
    }
}

//  LIST OF DRIVERS
function openDriverListModal() {
    const modal = document.getElementById('driverListModal');

    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('active');
    }

   
    fetch('/LguDashboard/GetDriverList')
        .then(res => res.json())
        .then(result => {
            const tbody = document.getElementById('driverTableBody');
            tbody.innerHTML = "";

            if (result.success && result.data.length > 0) {
                result.data.forEach(d => {
                    
                    tbody.innerHTML += `
                        <tr>
                            <td><strong>${d.fname} ${d.lName}</strong></td>
                            <td>${d.contactNumber || 'N/A'}</td>
                            <td>${d.address || 'N/A'}</td>
                            <td style="text-align:center;">
                               <div style="display:flex; gap:10px; justify-content:center;">
                    
                    <button class="btn-icon-sm" style="color:#0077b6; border:none; background:none; cursor:pointer;"
                            onclick="openEditDriverModal('${d.driverId}', '${d.fname}', '${d.mName || ''}', '${d.lName}', '${d.contactNumber}', '${d.address}')">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                  
                   <button class="btn-icon-sm" style="color:#ef4444;" onclick="confirmDeleteDriver('${d.driverId}', '${d.fname} ${d.lName}')">
                <i class="fa-solid fa-trash"></i>
            </button>
                </div>
                            </td>
                        </tr>`;
                });
            } else {
                tbody.innerHTML = "<tr><td colspan='4' style='text-align:center;'>No drivers found.</td></tr>";
            }
        });
}

function closeDriverListModal() {
    document.getElementById('driverListModal').style.display = 'none';
    document.getElementById('driverListModal').classList.remove('active');
}
function openAddBusModal() {
    const modal = document.getElementById('addBusModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeAddBusModal() {
    const modal = document.getElementById('addBusModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

function closeAddBusModalOutside(event) {
    if (event.target.id === 'addBusModal') closeAddBusModal();
}

function openBusListModal() {
    const modal = document.getElementById('busListModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('active');
    }

    fetch('/LguDashboard/GetBusList')
        .then(res => res.json())
        .then(result => {
            const tbody = document.getElementById('busTableBody');
            tbody.innerHTML = "";

            if (result.success && result.data.length > 0) {
                result.data.forEach(b => {
                    tbody.innerHTML += `
                        <tr>
                            <td><span class="id-tag">${b.busNumber}</span></td>
                            <td><strong>${b.plateNumber}</strong></td>
                            <td style="text-align:center;">${b.capacity} Seats</td>
                            <td><i class="fa-solid fa-user-tie" style="margin-right:8px; color:#94a3b8;"></i>${b.driverName}</td>
                            <td style="text-align:center;">
                   <div style="display:flex; gap:10px; justify-content:center;">
                   
                    <button class="btn-icon-sm" style="color:#0077b6;"
                            onclick="openEditBusModal('${b.busId}', '${b.busNumber}', '${b.plateNumber}', '${b.capacity}', '${b.driverId}')">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                  
                    <button class="btn-icon-sm" style="color:#ef4444;" onclick="confirmDeleteBus('${b.busId}', '${b.busNumber}')">
                <i class="fa-solid fa-trash"></i>
            </button>
                </div>
                            </td>
                        </tr>`;
                });
            } else {
                tbody.innerHTML = "<tr><td colspan='5' style='text-align:center;'>No vehicles registered.</td></tr>";
            }
        });
}

function closeBusListModal() {
    document.getElementById('busListModal').style.display = 'none';
    document.getElementById('busListModal').classList.remove('active');
}
function openAddScheduleModal() {
    const modal = document.getElementById('addScheduleModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeAddScheduleModal() {
    const modal = document.getElementById('addScheduleModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

function closeAddScheduleModalOutside(event) {
    if (event.target.id === 'addScheduleModal') closeAddScheduleModal();
}


function handleCheck(event, id, description) {
    // 1. Stop the checkbox from checking itself
    event.preventDefault();

    const modal = document.getElementById('finishSchedModal');
    if (!modal) return;

    // 2. Set the text
    document.getElementById('finish-sched-msg').innerHTML = `Are you sure you want to mark <strong>"${description}"</strong> as Completed?`;

    // 3. Define the Save Action
    document.getElementById('btn-confirm-finish').onclick = function () {
        fetch(`/LguDashboard/FinishSchedule?id=${id}`, { method: 'POST' })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    window.location.reload();
                }
            });
    };

    // 4. THE FIX: Show using the class system (Just like Add Bus)
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeFinishSchedModal() {
    const modal = document.getElementById('finishSchedModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}
function openEditScheduleModal(id, date, time, busId, desc, status) {
    document.getElementById('edit-sched-id').value = id;
    document.getElementById('edit-sched-date').value = date;

    // Check if time needs conversion back to 24h format for the input
    document.getElementById('edit-sched-time').value = time;

    document.getElementById('edit-sched-bus').value = busId;
    document.getElementById('edit-sched-desc').value = desc;
    document.getElementById('edit-sched-status').value = status;

    const modal = document.getElementById('editScheduleModal');
    modal.style.display = 'flex';
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeEditScheduleModal() {
    const modal = document.getElementById('editScheduleModal');
    modal.style.display = 'none';
    modal.classList.remove('active');
    document.body.style.overflow = 'auto';
}
function openEditBusModal(id, number, plate, capacity, driverId) {
    // 1. Fill the form fields
    document.getElementById('upd-bus-id').value = id;
    document.getElementById('upd-bus-number').value = number;
    document.getElementById('upd-bus-plate').value = plate;
    document.getElementById('upd-bus-capacity').value = capacity;
    document.getElementById('upd-bus-driver').value = driverId;

    // 2. Hide the list modal first (cleaner UI)
    document.getElementById('busListModal').style.display = 'none';

    // 3. Show the edit modal
    const modal = document.getElementById('editBusModal');
    modal.style.display = 'flex';
    modal.classList.add('active');
}

function closeEditBusModal() {
    document.getElementById('editBusModal').style.display = 'none';
    document.getElementById('editBusModal').classList.remove('active');
    // Re-open the list modal
    document.getElementById('busListModal').style.display = 'flex';
}
function openEditDriverModal(id, fname, mname, lname, contact, address) {
    // 1. Fill the inputs
    document.getElementById('upd-driver-id').value = id;
    document.getElementById('upd-driver-fname').value = fname;
    document.getElementById('upd-driver-mname').value = mname;
    document.getElementById('upd-driver-lname').value = lname;
    document.getElementById('upd-driver-contact').value = contact;
    document.getElementById('upd-driver-address').value = address;

    // 2. Hide the list modal first
    document.getElementById('driverListModal').style.display = 'none';

    // 3. Show the edit modal
    const modal = document.getElementById('editDriverModal');
    modal.style.display = 'flex';
    modal.classList.add('active');
}

function closeEditDriverModal() {
    document.getElementById('editDriverModal').style.display = 'none';
    document.getElementById('editDriverModal').classList.remove('active');
    // Re-open the list modal
    document.getElementById('driverListModal').style.display = 'flex';
}
function confirmDeleteSchedule(id, description) {
    const modal = document.getElementById('customConfirmModal');
    const title = document.getElementById('confirm-title');
    const msg = document.getElementById('confirm-message');
    const yesBtn = document.getElementById('confirm-yes-btn');

    if (!modal || !title || !msg || !yesBtn) {
        console.error("Modal components not found!");
        return;
    }

    // 1. Setup content
    title.innerText = "Delete Schedule?";
    msg.innerHTML = `Are you sure you want to permanently delete: <br><strong>"${description}"</strong>?`;

   
    modal.classList.add('active');

    // 3. Lock scrolling
    document.body.style.overflow = 'hidden';

    // 4. Set the action
    yesBtn.style.background = "#ef4444";
    yesBtn.onclick = function () {
        const form = document.getElementById('delete-sched-form-' + id);
        if (form) {
            form.submit();
        }
    };
}

function closeConfirmModal() {
    const modal = document.getElementById('customConfirmModal');
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none'; // Hide it

        // UNFREEZE the screen
        document.body.style.overflow = 'auto';
        document.body.style.height = 'auto';
    }

    // Clear the click event so it doesn't delete the wrong item next time
    const yesBtn = document.getElementById('confirm-yes-btn');
    if (yesBtn) yesBtn.onclick = null;
}
// DELETE BUS LOGIC
function confirmDeleteBus(id, number) {
    const modal = document.getElementById('customConfirmModal');
    document.getElementById('confirm-title').innerText = "Delete Vehicle?";
    document.getElementById('confirm-message').innerHTML = `Are you sure you want to remove <strong>${number}</strong> from the fleet?`;

    const yesBtn = document.getElementById('confirm-yes-btn');
    yesBtn.style.background = "#ef4444"; // Red for danger
    yesBtn.innerText = "Yes, Delete Bus";

    yesBtn.onclick = function () {
        // We use a simple form post
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = `/LguDashboard/DeleteBus?id=${id}`;
        document.body.appendChild(form);
        form.submit();
    };

    modal.style.display = 'flex';
    modal.classList.add('active');
}

// DELETE DRIVER LOGIC
function confirmDeleteDriver(id, name) {
    const modal = document.getElementById('customConfirmModal');
    document.getElementById('confirm-title').innerText = "Remove Driver?";
    document.getElementById('confirm-message').innerHTML = `Are you sure you want to delete <strong>${name}</strong>?`;

    const yesBtn = document.getElementById('confirm-yes-btn');
    yesBtn.style.background = "#ef4444";
    yesBtn.innerText = "Yes, Remove Driver";

    yesBtn.onclick = function () {
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = `/LguDashboard/DeleteDriver?id=${id}`;
        document.body.appendChild(form);
        form.submit();
    };

    modal.style.display = 'flex';
    modal.classList.add('active');
}
function validateRegistration() {
    
    const userField = document.getElementById('reg-username');
    const passField = document.getElementById('reg-password');
    const userHint = document.getElementById('username-hint');
    const passHint = document.getElementById('password-hint');
    const submitBtn = document.getElementById('reg-submit-btn');

    
    const isUserValid = userField.value.length >= 5;
    const passValue = passField.value;
    const isPassValid = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(passValue);

    
    if (userField.value.length > 0 && !isUserValid) {
        userHint.style.display = 'block';
        userField.style.borderColor = '#ef4444';
    } else {
        userHint.style.display = 'none';
        userField.style.borderColor = '#e2e8f0';
    }

    // 4. Logic for Password Message
    if (passValue.length > 0 && !isPassValid) {
        passHint.style.display = 'block';
        passField.style.borderColor = '#ef4444';
    } else {
        passHint.style.display = 'none';
        passField.style.borderColor = '#e2e8f0';
    }

    // 5. UNLOCK BUTTON: Only if both are 100% correct
    if (isUserValid && isPassValid) {
        submitBtn.style.opacity = "1";
        submitBtn.style.pointerEvents = "auto";
        submitBtn.style.background = "#0077b6"; // Bright Blue
    } else {
        submitBtn.style.opacity = "0.5";
        submitBtn.style.pointerEvents = "none";
        submitBtn.style.background = "#94a3b8"; // Grey
    }
}
function validateUpdateForm() {
    const passInput = document.getElementById('upd-new-password');
    const hint = document.getElementById('upd-pass-hint');
    const btn = document.getElementById('upd-submit-btn');
    const passValue = passInput.value;

    // 1. Regex Rule: 8+ chars, 1 Upper, 1 Lower, 1 Number
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    const isValid = regex.test(passValue);

    // 2. Logic: If empty, it's valid (keep old pass). If typing, check regex.
    if (passValue.length === 0) {
        // Safe to save (no password change)
        hint.style.display = 'none';
        passInput.style.borderColor = '#e2e8f0';
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.style.pointerEvents = "auto";
    }
    else if (!isValid) {
        // Invalid password attempt - LOCK BUTTON
        hint.style.display = 'block';
        passInput.style.borderColor = '#ef4444';
        btn.disabled = true;
        btn.style.opacity = "0.5";
        btn.style.pointerEvents = "none";
    }
    else {
        // Strong password entered - UNLOCK BUTTON
        hint.style.display = 'none';
        passInput.style.borderColor = '#10b981'; // Success Green
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.style.pointerEvents = "auto";
    }
}
function setupPasswordToggle(inputId, iconId) {
    const passwordInput = document.getElementById(inputId);
    const toggleIcon = document.getElementById(iconId);

  
    passwordInput.addEventListener('input', function () {
        toggleIcon.style.display = passwordInput.value.length > 0 ? 'block' : 'none';
        if (typeof validateRegistration === 'function') {
            validateRegistration();
        }
    });

  
    toggleIcon.addEventListener('click', function () {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        this.classList.toggle('fa-eye');
        this.classList.toggle('fa-eye-slash');
    });
}


setupPasswordToggle('reg-password', 'toggleRegPassword');