// --- 1. REGISTRATION MODAL CONTROLS ---
function openModal() {
    document.getElementById('modalOverlay').classList.add('active');
    document.body.style.overflow = 'hidden'; // Stop background scrolling
}

function closeModal() {
    document.getElementById('modalOverlay').classList.remove('active');
    document.body.style.overflow = 'auto'; // Restore scrolling
}

// Close registration modal when clicking on the dark background
function closeModalOutside(event) {
    if (event.target.id === 'modalOverlay') {
        closeModal();
    }
}

// --- 2. IMAGE PREVIEW LOGIC ---
function previewFile() {
    const preview = document.getElementById('previewImg');
    const icon = document.getElementById('placeholderIcon');
    const fileInput = document.getElementById('studentPhoto');

    if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        const file = fileInput.files[0];

        reader.onloadend = function () {
            preview.src = reader.result;
            preview.style.display = "block"; // Show image
            if (icon) icon.style.display = "none"; // Hide placeholder icon
        }

        reader.readAsDataURL(file);
    } else {
        preview.src = "";
        preview.style.display = "none";
        if (icon) icon.style.display = "block";
    }
}

// --- 3. QR CODE VIEW MODAL ---
function viewQRCode(base64Data, studentName) {
    const qrImg = document.getElementById('fullSizeQR');
    qrImg.src = "data:image/png;base64," + base64Data;

    const nameEl = document.getElementById('qr-modal-name');
    if (nameEl) nameEl.innerText = studentName;

    document.getElementById('qrModalOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
}

// 1. SAVE AS IMAGE FUNCTION
function downloadQR() {
    const qrImage = document.getElementById('fullSizeQR').src;
    const name = document.getElementById('qr-modal-name').innerText;

    const link = document.createElement('a');
    link.href = qrImage;
    link.download = `QR_${name}.png`; // Saves file as QR_StudentName.png
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// 2. PRINT FUNCTION
function printQRCard() {
    window.print();
}

function closeQRView() {
    document.getElementById('qrModalOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}

// --- 4. STUDENT INFO (PROFILE) MODAL ---

function viewSchStudentInfo(photo, name, lrn, grade, section, address, parent, contact, sid, regDate) {
    const modal = document.getElementById('schStudentInfoOverlay');
    const alertBox = document.getElementById('sch-info-update-alert'); // Target the alert div
    if (!modal) return;

    // 1. Map basic data
    const photoEl = document.getElementById('sch-info-photo');
    if (photoEl) photoEl.src = photo || '/lib/default-avatar.png';

    const setSchField = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.innerText = value || "N/A";
    };

    setSchField('sch-info-name', name);
    setSchField('sch-info-lrn', lrn);
    setSchField('sch-info-id', sid);
    setSchField('sch-info-grade', grade);
    setSchField('sch-info-section', section);
    setSchField('sch-info-address', address);
    setSchField('sch-info-parent', parent);
    setSchField('sch-info-contact', contact);

    // 2. Set Registered Date
    const dateEl = document.getElementById('sch-info-registered-date');
    if (dateEl) {
        dateEl.innerText = regDate && regDate !== "" ? regDate : "Not Recorded";
    }

    // --- 3. NEW: 1-YEAR REVIEW PERIOD LOGIC ---
    if (regDate && regDate !== "" && alertBox) {
        const registrationDate = new Date(regDate);
        const today = new Date();

        // Calculate difference in days
        const diffTime = Math.abs(today - registrationDate);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays >= 365) {
            // Show the notification if 1 year has passed
            alertBox.style.display = 'flex';
        } else {
            // Hide it if student is still within the first year
            alertBox.style.display = 'none';
        }
    } else if (alertBox) {
        alertBox.style.display = 'none';
    }

    // 4. Open Modal
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeSchInfoView() {
    const modal = document.getElementById('schStudentInfoOverlay');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

/* --- UPDATE STUDENT MODAL LOGIC --- */
function openUpdateModal(id, fname, mname, lname, grade, section, contact, status) {
    // 1. Set the values
    document.getElementById('upd-id').value = id;
    document.getElementById('upd-fname').value = fname;
    document.getElementById('upd-mname').value = mname;
    document.getElementById('upd-lname').value = lname;
    document.getElementById('upd-grade').value = grade;
    document.getElementById('upd-section').value = section;
    document.getElementById('upd-contact').value = contact;

    // 2. Normalize Status (Handles True/False, 1/0, or "Active")
    let displayStatus = "Active";
    const s = String(status).toLowerCase().trim();
    if (s === "inactive" || s === "false" || s === "0") {
        displayStatus = "Inactive";
    }

    // 3. Set Dropdown
    const statusSelect = document.getElementById('upd-status');
    if (statusSelect) {
        statusSelect.value = displayStatus;
    }

    // 4. Update the Badge UI immediately
    updateModalBadgeUI(displayStatus);

    document.getElementById('updateStudentOverlay').classList.add('active');
}
function closeUpdateModal() {
    document.getElementById('updateStudentOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}

// NEW: Update badge color when user changes the dropdown manually
document.addEventListener('DOMContentLoaded', function () {
    const statusDropdown = document.getElementById('upd-status');
    if (statusDropdown) {
        statusDropdown.addEventListener('change', function () {
            updateModalBadgeUI(this.value);
        });
    }
});

// Helper to handle the colors
function updateModalBadgeUI(statusValue) {
    const badge = document.querySelector('#updateStudentOverlay .badge-role');
    if (badge) {
        if (statusValue === "Inactive") {
            badge.innerText = "INACTIVE";
            badge.style.background = "#fee2e2"; // Light Red
            badge.style.color = "#991b1b";      // Dark Red
        } else {
            badge.innerText = "ACTIVE";
            badge.style.background = "#A3DE83"; // Green
            badge.style.color = "black";
        }
    }
}

function closeUpdateModalOutside(e) {
    if (e.target.id === "updateStudentOverlay") closeUpdateModal();
}
// scan students
function viewTripDetails(id, date, driver, start, end, count, shift ,busNumber, driverName) {
    document.getElementById('det-trip-id').innerText = id;
    document.getElementById('det-date').innerText = date;
    document.getElementById('det-driver').innerText = driver;
    document.getElementById('det-start').innerText = start || "N/A";
    document.getElementById('det-end').innerText = end || "N/A";
    document.getElementById('det-bus-used').innerText = busNumber || "N/A";
    document.getElementById('det-driver').innerText = driverName || "N/A";
    document.getElementById('det-count').innerText = count;
    document.getElementById('det-trip-id').innerText = id + " (" + shift + ")";

    
    const tbody = document.querySelector('#tripManifestTable tbody');
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px;">Loading...</td></tr>';

    fetch(`/SchoolDashboard/GetTripManifest?tripId=${id}`)
        .then(res => res.text())
        .then(html => { tbody.innerHTML = html; });

    document.getElementById('tripDetailOverlay').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeTripView() {
    document.getElementById('tripDetailOverlay').classList.remove('active');
    document.body.style.overflow = 'auto';
}

/* ==========================================
   SCHOOL TRANSPORT ACTIVITY LOGIC
   ========================================== */

function sch_handleReportToggle() {
    const area = document.getElementById('sch-rp-filter-area');
    const badge = document.getElementById('sch-rp-visual-badge');
    const btn = document.getElementById('sch-rp-toggle-btn');

    if (area.style.display === 'none' || area.style.display === '') {
        area.style.display = 'flex';
        if (badge) badge.style.display = 'none';
        btn.innerHTML = 'Generate Report <i class="fa-solid fa-check"></i>';
        btn.style.background = '#102a43';
    }
    else {
        // Run the filter logic
        if (sch_runTripFilter()) {
            area.style.display = 'none';
            if (badge) badge.style.display = 'flex';
            btn.innerHTML = 'View Transport Activity <i class="fa-solid fa-arrow-right"></i>';
            btn.style.background = '';
        }
    }
}

function sch_runTripFilter() {
    const dailyBox = document.getElementById('sch-rp-daily-box');
    const dateInput = document.getElementById('sch-rp-date-input');
    const monthInput = document.getElementById('sch-rp-month-input');

    const isDaily = dailyBox.style.display !== 'none';
    const dateVal = dateInput.value;
    const monthVal = monthInput.value;

    
    if (isDaily && !dateVal) {
        sch_showSystemAlert("Selection Required", "Please select a date.");
        return false;
    }
    if (!isDaily && !monthVal) {
        sch_showSystemAlert("Selection Required", "Please select a month.");
        return false;
    }

    let filterText = "";
    if (isDaily) {
        const d = new Date(dateVal);
        
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const yyyy = d.getFullYear();
        filterText = mm + "/" + dd + "/" + yyyy; 
    } else {
        const d = new Date(monthVal + "-01");
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yyyy = d.getFullYear();
        filterText = mm + "/" + yyyy; 
    }

    
    const rows = document.querySelectorAll('.report-results tbody tr');
    let found = 0;

    rows.forEach(row => {
        
        const dateCell = row.cells[2].innerText.trim();

        if (dateCell.includes(filterText)) {
            row.style.display = "";
            found++;
        } else {
            row.style.display = "none";
        }
    });

    if (found === 0) {
        sch_showSystemAlert("No Data Found", `No recorded trips for ${filterText}.`);
        // Reset table visibility so user isn't stuck with an empty screen
        rows.forEach(r => r.style.display = "");
        return false;
    }

    return true;
}
/* --- THE ALERT MODAL HELPER --- */
function sch_showSystemAlert(title, message) {
    const modal = document.getElementById('schAlertOverlay');
    const titleEl = document.getElementById('sch-alert-title');
    const messageEl = document.getElementById('sch-alert-message');

    if (modal && titleEl && messageEl) {
        titleEl.innerText = title;
        messageEl.innerText = message;

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function sch_closeAlert() {
    const modal = document.getElementById('schAlertOverlay');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }
}

/* --- THE SUB-TOGGLE (Daily/Monthly) --- */
function sch_switchReport(type, clickedBtn) {
    const daily = document.getElementById('sch-rp-daily-box');
    const monthly = document.getElementById('sch-rp-monthly-box');

    // Toggle active button highlight
    const parent = clickedBtn.parentElement;
    const btns = parent.querySelectorAll('.toggle-btn');
    btns.forEach(btn => btn.classList.remove('active'));
    clickedBtn.classList.add('active');

    // FIXED: Corrected variable names in the if/else
    if (type === 'daily') {
        if (daily) daily.style.display = 'block';
        if (monthly) monthly.style.display = 'none';
    } else {
        if (daily) daily.style.display = 'none';
        if (monthly) monthly.style.display = 'block';
    }
}
function filterArchiveTable() {
    // 1. Get Search Value
    let searchInput = document.getElementById("archiveSearch").value.toUpperCase();

    // 2. Determine which mode is active by looking at the toggle buttons
    // We look for the button that has the 'active' class
    const activeBtn = document.querySelector('.report-view-toggle .toggle-btn.active');
    const mode = activeBtn ? activeBtn.innerText.toLowerCase() : "all time";

    // 3. Get the filter values from the dynamic inputs
    let targetYear = document.getElementById("arch-year-input").value;   // e.g., "2024"
    let targetMonth = document.getElementById("arch-month-input").value; // e.g., "2024-05"

    // 4. Select all rows
    let rows = document.querySelectorAll("#archiveTable tbody tr.archived-row");
    let visibleCount = 0;

    rows.forEach(row => {
        let text = row.innerText.toUpperCase();
        let rowYear = row.getAttribute("data-year");   // "2024"
        let rowMonth = row.getAttribute("data-month"); // "2024-05"

        // --- THE LOGIC ENGINE ---
        let matchesSearch = text.includes(searchInput);
        let matchesDate = false;

        if (mode.includes("all")) {
            matchesDate = true; // Show everything
        }
        else if (mode.includes("yearly")) {
            // Match if year input is empty OR matches exactly
            matchesDate = (targetYear === "" || rowYear === targetYear);
        }
        else if (mode.includes("monthly")) {
            // Match if month input is empty OR matches exactly
            matchesDate = (targetMonth === "" || rowMonth === targetMonth);
        }

        // 5. Final decision: Show only if BOTH search and date match
        if (matchesSearch && matchesDate) {
            row.style.display = "";
            visibleCount++;
        } else {
            row.style.display = "none";
        }
    });

    // 6. Update the counter on the dashboard
    const countDisplay = document.getElementById("archiveCount");
    if (countDisplay) {
        countDisplay.innerText = visibleCount;
    }
}

let currentArchMode = 'all'; // Global variable to track the mode

// 1. THIS MAKES THE BUTTONS CLICKABLE (Switches the UI)
function arch_switchFilter(mode, btn) {
    currentArchMode = mode;

    // A. Update Button Colors
    const parent = btn.parentElement;
    parent.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // B. Show/Hide the correct input boxes
    document.getElementById('arch-year-box').style.display = (mode === 'yearly') ? 'block' : 'none';
    document.getElementById('arch-month-box').style.display = (mode === 'monthly') ? 'block' : 'none';

    // C. Refresh the table immediately when switching
    filterArchiveTable();
}

// 2. THIS DOES THE FILTERING (The Logic Engine)
function filterArchiveTable() {
    const searchVal = document.getElementById("archiveSearch").value.toUpperCase();
    const targetYear = document.getElementById("arch-year-input").value;   // e.g. "2024"
    const targetMonth = document.getElementById("arch-month-input").value; // e.g. "2024-05"

    const rows = document.querySelectorAll("#archiveTable tbody tr.archived-row");
    let visibleCount = 0;

    rows.forEach(row => {
        const text = row.innerText.toUpperCase();
        const rowYear = row.getAttribute("data-year");   // From HTML
        const rowMonth = row.getAttribute("data-month"); // From HTML

        const matchesSearch = text.includes(searchVal);
        let matchesTime = false;

        // Determine if row matches the selected calendar mode
        if (currentArchMode === 'all') {
            matchesTime = true;
        } else if (currentArchMode === 'yearly') {
            matchesTime = (targetYear === "" || rowYear === targetYear);
        } else if (currentArchMode === 'monthly') {
            matchesTime = (targetMonth === "" || rowMonth === targetMonth);
        }

        // Show if BOTH search and calendar match
        if (matchesSearch && matchesTime) {
            row.style.display = "";
            visibleCount++;
        } else {
            row.style.display = "none";
        }
    });

    // Update the "Total Archive Records" card number
    const countDisplay = document.getElementById("archiveCount");
    if (countDisplay) countDisplay.innerText = visibleCount;
}
function toggleNotifModal() {
    const modal = document.getElementById('notifModal');
    if (modal.style.display === 'block') {
        modal.style.display = 'none';
    } else {
        modal.style.display = 'block';
    }
}

// Close notifications if clicking anywhere else on the screen
window.onclick = function (event) {
    const modal = document.getElementById('notifModal');
    const bell = document.querySelector('.notif-wrapper');
    if (!bell.contains(event.target) && !modal.contains(event.target)) {
        modal.style.display = 'none';
    }
}
function filterTable() {
   
    let input = document.getElementById("studentSearch");
    let filter = input.value.toLowerCase();

    
    let tbody = document.querySelector(".modern-table tbody");
    let tr = tbody.getElementsByTagName("tr");

    
    for (let i = 0; i < tr.length; i++) {
        let lrnTd = tr[i].getElementsByTagName("td")[0]; // LRN column
        let nameTd = tr[i].getElementsByTagName("td")[1]; // Name column

        if (lrnTd || nameTd) {
            let lrnText = lrnTd.textContent || lrnTd.innerText;
            let nameText = nameTd.textContent || nameTd.innerText;

            
            if (lrnText.toLowerCase().indexOf(filter) > -1 || nameText.toLowerCase().indexOf(filter) > -1) {
                tr[i].style.display = ""; // Show
            } else {
                tr[i].style.display = "none"; // Hide
            }
        }
    }
}
// 1. OPEN THE LIST MODAL
function openFrequentManualModal() {
    const modal = document.getElementById('frequentManualModal');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeFrequentModal() {
    document.getElementById('frequentManualModal').classList.remove('active');
    document.body.style.overflow = 'auto';
}

// 2. THE "REVIEW" LOGIC
function reviewStudentQR(lrn) {
    // 1. Tell backend to clear the alert
    fetch(`/SchoolDashboard/ResolveManualAlert?lrn=${lrn}`, {
        method: 'POST'
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                // --- UI UPDATE: REMOVE ROW FROM MODAL ---
                const alertRows = document.querySelectorAll('#frequentManualModal tbody tr');
                alertRows.forEach(row => {
                    if (row.innerText.includes(lrn)) {
                        row.remove();
                    }
                });

                // --- UI UPDATE: DECREASE DASHBOARD CARD NUMBER ---
                const cardCountEl = document.getElementById('frequentManualCount');
                if (cardCountEl) {
                    let currentCardCount = parseInt(cardCountEl.innerText);
                    cardCountEl.innerText = Math.max(0, currentCardCount - 1);
                }

                // --- UI UPDATE: DECREASE BELL NOTIFICATION BADGE ---
                const badge = document.querySelector('.notif-badge');
                if (badge) {
                    let currentNotifCount = parseInt(badge.innerText);
                    if (currentNotifCount > 1) {
                        badge.innerText = currentNotifCount - 1;
                    } else {
                        badge.remove(); // Hide red circle if it was the last alert
                    }
                }

                // 2. Close the alert list modal
                closeFrequentModal();

                // 3. Smooth scroll to the Student Records section
                window.location.hash = 'students';

                // 4. Find the student and pop up their QR CODE automatically
                setTimeout(() => {
                    // Find all tables to be safe
                    const rows = document.querySelectorAll('.modern-table tbody tr');
                    rows.forEach(row => {
                        if (row.innerText.includes(lrn)) {
                            const qrBtn = row.querySelector('.icon-qr-trigger');
                            if (qrBtn) {
                                qrBtn.click(); // This opens your QR View Modal
                            }
                        }
                    });
                }, 600);
            }
        });
}
// 1. MODAL CONTROLS
function openNeedsUpdateModal() {
    const modal = document.getElementById('needsUpdateModal');
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeUpdateAlertModal() {
    document.getElementById('needsUpdateModal').classList.remove('active');
    document.body.style.overflow = 'auto';
}


function reviewForUpdate(lrn) {
    fetch(`/SchoolDashboard/MarkAsPending?lrn=${lrn}`, {
        method: 'POST'
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                console.log("Notification cleared. Proceeding to update...");

                // --- UI UPDATE: REMOVE ROW FROM MODAL ---
                const row = document.getElementById(`row-${lrn}`);
                if (row) row.remove();

                // --- UI UPDATE: DECREASE DASHBOARD CARD NUMBER ---
                // Ensure your HTML card has id="reviewPeriodCount"
                const cardCountEl = document.getElementById('reviewPeriodCount');
                if (cardCountEl) {
                    let currentCardCount = parseInt(cardCountEl.innerText);
                    cardCountEl.innerText = Math.max(0, currentCardCount - 1);
                }

                // --- UI UPDATE: DECREASE BELL NOTIFICATION BADGE ---
                const badge = document.querySelector('.notif-badge');
                if (badge) {
                    let currentNotifCount = parseInt(badge.innerText);
                    if (currentNotifCount > 1) {
                        badge.innerText = currentNotifCount - 1;
                    } else {
                        badge.remove(); // Remove red bubble if 0
                    }
                }

                // A. Close the alert list modal
                closeUpdateAlertModal();

                // B. Smooth scroll to the Student Records section
                window.location.hash = 'students';

                // C. Find the student and open the Edit Modal automatically
                setTimeout(() => {
                    const rows = document.querySelectorAll('#lguStudentTable tbody tr');
                    rows.forEach(row => {
                        if (row.innerText.includes(lrn)) {
                            const updateBtn = row.querySelector('.fa-pen-to-square')?.parentElement;
                            if (updateBtn) {
                                updateBtn.click();
                            }
                        }
                    });
                }, 600);

            } else {
                console.error("Failed to clear notification.");
                closeUpdateAlertModal();
                window.location.hash = 'students';
            }
        })
        .catch(err => {
            console.error("Connection error:", err);
        });
}
function openAbsenceModal() {
    document.getElementById('absenceModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeAbsenceModal() {
    document.getElementById('absenceModal').classList.remove('active');
    document.body.style.overflow = 'auto';
}

function reviewAbsence(lrn) {
    // 1. Resolve alert in backend
    fetch(`/SchoolDashboard/ResolveAbsenceAlert?lrn=${lrn}`, { method: 'POST' })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                // --- UI UPDATE: DECREASE DASHBOARD CARD NUMBER ---
                const cardCountEl = document.getElementById('absenceReviewCount');
                if (cardCountEl) {
                    let currentCardCount = parseInt(cardCountEl.innerText);
                    cardCountEl.innerText = Math.max(0, currentCardCount - 1);
                }

                // --- UI UPDATE: DECREASE BELL NOTIFICATION BADGE ---
                const badge = document.querySelector('.notif-badge');
                if (badge) {
                    let currentNotifCount = parseInt(badge.innerText);
                    if (currentNotifCount > 1) {
                        badge.innerText = currentNotifCount - 1;
                    } else {
                        badge.remove(); // Remove red bubble if 0
                    }
                }

                // 2. Standard flow
                closeAbsenceModal();

                // 3. Navigate to student list
                window.location.hash = 'students';

                // 4. Auto-open the profile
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
function closeSuccessModal() {
    const modal = document.getElementById('successModal');
    if (modal) {
        modal.classList.remove('active');
        // Optional: clear the URL hash
        window.location.hash = "students";
    }
}

let pendingAction = null;

function askConfirm(type, id, name) {
    const modal = document.getElementById('customConfirmModal');
    const title = document.getElementById('confirm-title');
    const msg = document.getElementById('confirm-message');
    const iconBox = document.getElementById('confirm-icon-box');
    const icon = document.getElementById('confirm-icon-i');
    const yesBtn = document.getElementById('confirm-yes-btn');

    if (type === 'delete') {
        title.innerText = "Delete Student?";
        msg.innerHTML = `Are you sure you want to PERMANENTLY delete <strong>${name}</strong>? This cannot be undone.`;
        iconBox.style.background = "#fee2e2";
        iconBox.style.color = "#ef4444";
        icon.className = "fa-solid fa-trash-can";
        yesBtn.style.background = "#ef4444";

        // Action: Submit the hidden form
        pendingAction = () => document.getElementById('delete-form-' + id).submit();
    }
    else if (type === 'restore') {
        title.innerText = "Restore Student?";
        msg.innerHTML = `Do you want to move <strong>${name}</strong> back to the Active Registry?`;
        iconBox.style.background = "#eef6fc";
        iconBox.style.color = "#0077b6";
        icon.className = "fa-solid fa-rotate-left";
        yesBtn.style.background = "#0077b6";

        // Action: Trigger your existing status update logic
        // We'll call a simple fetch to update status to 'Active'
        pendingAction = () => {
            fetch(`/SchoolDashboard/MarkAsActive?studentId=${id}`, { method: 'POST' })
                .then(() => window.location.reload());
        };
    }

    modal.classList.add('active');
    yesBtn.onclick = pendingAction;
}

function closeConfirmModal() {
    document.getElementById('customConfirmModal').classList.remove('active');
}

// --- SCROLL SPY LOGIC ---
window.addEventListener('scroll', () => {
    let current = "";
    // 1. Get all your sections
    const sections = document.querySelectorAll('section.main-content');
    const navLinks = document.querySelectorAll('.top-nav a');

    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.clientHeight;

        // Check if the scroll position is within the section
        // (We subtract 200px to trigger the change slightly before reaching the top)
        if (pageYOffset >= (sectionTop - 200)) {
            current = section.getAttribute('id');
        }
    });

    // 2. Update the navbar links
    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href').includes(current)) {
            link.classList.add('active');
        }
    });
});
function checkAddress(select) {
    const otherWrapper = document.getElementById('otherAddressWrapper');
    const otherInput = document.getElementById('otherAddressInput');

    if (select.value === "Others") {
        otherWrapper.style.display = 'block';
        otherInput.required = true;
        otherInput.focus();
    } else {
        otherWrapper.style.display = 'none';
        otherInput.required = false;
        otherInput.value = "";
    }
}

/* --- LGU DASHBOARD UNIQUE PROFILE LOGIC --- */

window.onclick = function (event) {
    if (!event.target.matches('.profile-btn') && !event.target.closest('.user-dropdown-modal')) {
        const adminModal = document.getElementById('userModal');
        const schoolModal = document.getElementById('lgu_profileBox');

        if (adminModal && adminModal.style.display === 'block') adminModal.style.display = 'none';
        if (schoolModal && schoolModal.style.display === 'block') schoolModal.style.display = 'none';
    }
}

async function exportShTransportReport() {
    try {
        const { jsPDF } = window.jspdf;
        if (!jsPDF) {
            alert("PDF Library not loaded.");
            return;
        }
        const doc = new jsPDF('p', 'mm', 'a4'); // Portrait Mode

        const dailyBox = document.getElementById('sch-rp-daily-box');
        const isDaily = dailyBox && dailyBox.style.display !== 'none';
        const selectedDate = document.getElementById('sch-rp-date-input').value;

        // 1. Header Styling
        doc.setFontSize(18);
        doc.setTextColor(0, 119, 182);
        doc.text("Libreng Sakay Monitoring System", 14, 15);
        doc.setFontSize(11);
        doc.setTextColor(100);
        doc.text(`School Activity Report - Generated: ${new Date().toLocaleString()}`, 14, 22);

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
            // Pull the hidden data from the row attributes we added in Step 1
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

        // 4. IF DAILY MODE: Fetch and Append Student Manifests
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
                    doc.text(`Trip ${tripId} Manifest (${schedule}) - Aide: ${aideName}`, 14, currentY);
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

        doc.save(`STMS_School_Report_${new Date().getTime()}.pdf`);

    } catch (err) {
        console.error("PDF Error:", err);
        alert("Could not generate PDF. Check console (F12) for details.");
    }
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