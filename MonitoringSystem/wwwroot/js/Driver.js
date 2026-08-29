let html5QrCode;
let currentBoardedCount = 0;
let tripStartTime = "";
let tripIdCounter = 1;
let currentTripId = "";
let currentShift = "";
let dbTripId = 0;
let currentScanMode = "boarding";
function toggleMenu() {
    document.getElementById('sidebar').classList.toggle('active');
    document.getElementById('overlay').classList.toggle('active');
}

function switchSection(id) {
    let sections = document.querySelectorAll('.content-section');
    sections.forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');

    let titles = {
        'scan': 'Scanner',
        'register': 'Manual Check-in',
        'onboard': 'On-Board Students',
        'active-trip': 'Trip History'
    };
    document.getElementById('header-title').innerText = titles[id];
    toggleMenu();
}

// --- 1. START TRIP LOGIC ---

function openStartTripModal() {
    const modal = document.getElementById('startTripModal');
    if (modal) {
        modal.classList.add('active');
    }
}


// 1. Function called by the Green button in your HTML
function confirmStartTrip() {
    console.log("Opening start confirmation...");
    // This shows your custom modal "Begin Trip?"
    const modal = document.getElementById('startTripModal');
    if (modal) {
        modal.classList.add('active');
    } else {
        // Fallback: if modal ID is wrong, just start the trip
        handleStart();
    }
}

// 2. Function called by the "Yes, Start Now" button inside the modal
async function confirmAndStart() {
    closeStartModal(); // Hide the pop-up
    await handleStart(); // Run the database initialization
}

function closeStartModal() {
    const modal = document.getElementById('startTripModal');
    if (modal) modal.classList.remove('active');
}

async function handleStart() {
    // 1. Get the selected Bus ID from the new dropdown
    const busSelect = document.getElementById('start-bus-id');
    const selectedBusId = busSelect ? busSelect.value : null;

    // 2. Validation: Don't let the trip start without a bus
    if (!selectedBusId || selectedBusId === "") {
        showSystemAlert('error', 'Selection Required', 'Please select a vehicle before starting the trip.');
        return;
    }

    console.log("Initializing trip in database for Bus ID:", selectedBusId);

    const hour = new Date().getHours();
    currentShift = (hour < 12) ? "AM" : "PM";

    // 3. FETCH: Include BusID in the payload
    fetch('/DriverDashboard/InitializeTrip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // ADDED: BusID is now sent to the C# Controller
        body: JSON.stringify({
            TripSchedule: currentShift,
            BusID: parseInt(selectedBusId)
        })
    })
        .then(res => res.json())
        .then(result => {
            if (result.success) {
                // Trigger your offline cache update
                updateOfflineDatabase();

                // --- THE MASTER FIX (STAYED THE SAME) ---
                dbTripId = result.dbTripID;
                currentTripId = "TRP-" + String(dbTripId).padStart(3, '0');

                // Update UI Displays
                const idDisplay = document.getElementById('active-trip-id-display');
                if (idDisplay) idDisplay.innerText = currentTripId + " (" + currentShift + ")";

                const banner = document.getElementById('main-title');
                if (banner) banner.classList.add('hide-banner');

                // Switch UI States
                document.getElementById('trip-idle-state').style.display = 'none';
                document.getElementById('active-scanner-ui').style.display = 'block';

                document.getElementById('onboardList').innerHTML = `<p style="text-align:center; color:#8898aa; margin-top:50px;">Trip ${currentTripId} Started.</p>`;

                // Reset local counters
                currentBoardedCount = 0;
                updateCounterUI(0);

                console.log("Trip successfully linked to SQL ID: " + dbTripId + " and Bus: " + selectedBusId);
            } else {
                showSystemAlert('error', 'Database Error', result.message || 'Could not start trip.');
            }
        })
        .catch(err => {
            console.error("Critical Start Error:", err);
            showSystemAlert('error', 'Connection Error', 'Check server connection.');
        });
}
// --- 2. SCANNER LOGIC ---
async function startScanner(mode) {
    currentScanMode = mode; // Save 'boarding' or 'dropoff'

    const banner = document.getElementById('main-title');
    if (banner) banner.classList.add('hide-banner');

    document.getElementById('static-frame').style.display = 'none';

    // Hide the group of start buttons
    const btnGroup = document.getElementById('start-buttons-group');
    if (btnGroup) btnGroup.style.display = 'none';

    // Hide single button if it still exists
    const startBtn = document.getElementById('start-btn');
    if (startBtn) startBtn.style.display = 'none';

    document.getElementById('reader').style.display = 'block';
    document.getElementById('stop-btn').style.display = 'block';

    html5QrCode = new Html5Qrcode("reader");
    const config = { fps: 10, qrbox: { width: 250, height: 250 } };

    try {
        await html5QrCode.start({ facingMode: "environment" }, config, (decodedText) => { onScanSuccess(decodedText); });
    } catch (err) {
        alert("Camera error: " + err);
        resetScanner();
    }
} 


// --- OFFLINE STORAGE KEYS ---
const OFFLINE_DB_KEY = "stms_student_cache";
const OFFLINE_SCANS_KEY = "stms_pending_scans";

// 1. RUN THIS WHEN THE DRIVER LOGS IN (While they have Wi-Fi at the station)
// 1. Download the student list to the phone's memory
function updateOfflineDatabase() {
    fetch('/DriverDashboard/GetOfflineDatabase')
        .then(res => res.json())
        .then(data => {
            localStorage.setItem('stms_student_cache', JSON.stringify(data));
            console.log("Offline Database Updated: " + data.length + " students ready.");
        });
}

// 2. The Auto-Sync Logic
window.addEventListener('online', () => {
    const pendingScans = JSON.parse(localStorage.getItem('stms_pending_scans') || "[]");

    if (pendingScans.length > 0) {
        console.log("Internet detected! Syncing " + pendingScans.length + " records...");

        fetch('/DriverDashboard/SyncOfflineScans', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pendingScans)
        })
            .then(res => res.json())
            .then(result => {
                if (result.success) {
                    localStorage.setItem('stms_pending_scans', "[]"); // Clear the queue
                    showSystemAlert('success', 'Sync Complete', result.message);
                }
            });
    }
});
function onScanSuccess(decodedText) {
    if (html5QrCode) {
        stopScanner();
    }

    // --- 1. EXTRACT LRN ---
    let lrn = decodedText.includes('LRN:') ? decodedText.split('LRN:')[1].split('|')[0] : decodedText;
    lrn = lrn.trim();

    console.log("Extracted LRN:", lrn);

    // --- 2. CHECK CONNECTION ---
    if (navigator.onLine) {
        console.log("Processing Boarding: ONLINE");

       
        fetch(`/SchoolDashboard/GetStudentData?lrn=${encodeURIComponent(decodedText.trim())}&tripId=${dbTripId}&mode=${currentScanMode}`)
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    processBoarding(lrn, data);
                    recordScanToBackend(lrn);
                } else {
                    // This triggers if the student is ALREADY scanned for this trip
                    showSystemAlert('error', 'Boarding Denied', data.message);
                    resetScanner();
                }
            }).catch(err => {
                showSystemAlert('error', 'Connection Error', 'Please check server connection.');
            });
    } else {
        console.log("Processing Boarding: OFFLINE");

        // --- THE OFFLINE DOUBLE-SCAN FIX ---
        // 1. Check if the student is already in the OFFLINE queue (waiting to sync)
        const pendingScans = JSON.parse(localStorage.getItem('stms_pending_scans') || "[]");
        const alreadyInQueue = pendingScans.some(s => s.lrn === lrn || s.lrn === decodedText.trim());

        if (alreadyInQueue) {
            showSystemAlert('error', 'Already Scanned', 'Student is already recorded in the offline queue.');
            resetScanner();
            return; // STOP HERE
        }

        // 2. Normal Offline Search in Cache
        const localDb = JSON.parse(localStorage.getItem('stms_student_cache') || "[]");
        const scannedText = lrn.toString().trim();

        const student = localDb.find(s =>
            (s.lrn && s.lrn.toString() === scannedText) ||
            (s.qr && s.qr.toString() === scannedText)
        );

        if (student) {
            console.log("Student found in cache:", student.name);
            const mappedData = {
                name: student.name,
                photo: student.photo,
                level: student.level,
                id: student.id,
                address: student.address
            };
            processBoarding(student.lrn, mappedData);
            saveScanForLaterSync(student.lrn);
            showSystemAlert('success', 'Offline Boarding', 'Verified via local cache.');
        } else {
            showSystemAlert('error', 'Offline Error', 'Student ID not recognized offline.');
            resetScanner();
        }
    }
}


function processBoarding(lrn, data) {
    
    const manualItem = document.querySelector(`.student-item[data-lrn="${lrn}"]`);
    if (manualItem) manualItem.style.display = 'none';

   
    addToOnBoardList(data);

    
    document.getElementById('scanned-name').innerText = data.name;
    document.getElementById('scanned-photo').src = data.photo || '/lib/default-avatar.png';
    document.getElementById('scanned-level').innerText = data.level;
    document.getElementById('scanned-id').innerText = "ID: " + (data.id || "N/A");
    document.getElementById('scanned-address').innerText = data.address || "No Address Provided";

   
    const badge = document.getElementById('success-badge');
    if (currentScanMode === "dropoff") {
        // Change to "Dropped Off" look
        badge.innerHTML = '<i class="fa-solid fa-person-walking-arrow-right"></i> DROPPED OFF';
        badge.style.background = "#e0f2fe"; 
        badge.style.color = "#0369a1";      
    } else {
        // Reset to "Boarding Recorded" look
        badge.innerHTML = '<i class="fas fa-check-circle"></i> BOARDING RECORDED';
        badge.style.background = "#dcfce7"; 
        badge.style.color = "#15803d";      
    }

   
    document.getElementById('active-scanner-ui').style.display = 'none';
    document.getElementById('scan-success').style.display = 'block';

    // 5. Update the "0" to "1" counter
    updateCounterUI();
}

// --- HELPER: QUEUE SCANS WHEN OFFLINE ---

function saveScanForLaterSync(lrn) {
    let pending = JSON.parse(localStorage.getItem('stms_pending_scans') || "[]");

    // Ensure we use the REAL numeric ID from the database
    const currentIdToSave = dbTripId;

    pending.push({
        lrn: lrn,
        tripId: currentIdToSave,
        time: new Date().toISOString()
    });
    localStorage.setItem('stms_pending_scans', JSON.stringify(pending));
    console.log("Record queued for Trip ID:", currentIdToSave);
}

// 2. IMPROVED: Sync listener with status check
window.addEventListener('online', () => {
    syncNow();
});

async function syncNow() {
    const pendingScans = JSON.parse(localStorage.getItem('stms_pending_scans') || "[]");
    if (pendingScans.length === 0) return;

    console.log("Internet detected. Pushing records...");

    const response = await fetch('/DriverDashboard/SyncOfflineScans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pendingScans)
    });

    const result = await response.json();
    if (result.success) {
        localStorage.setItem('stms_pending_scans', "[]"); // Clear memory
        showSystemAlert('success', 'Database Synced', `Recorded ${result.count} students.`);
        updateCounterUI(); // Refresh the counter on screen
    }
}

function updateCounterUI() {
    const list = document.getElementById('onboardList');
    // We look for every student card currently in the list
    const totalOnScreen = list.querySelectorAll('.onboard-student-card').length;

    const activeEl = document.getElementById('active-live-count');
    const successEl = document.getElementById('success-live-count');

    if (activeEl) activeEl.innerText = totalOnScreen;
    if (successEl) successEl.innerText = totalOnScreen;

    // Sync the global variable so "End Trip" shows the same number
    currentBoardedCount = totalOnScreen;
}
// --- COUNTER LOGIC: SYNC WITH BACKEND ---
function recordScanToBackend(lrn) {
    const tripId = parseInt(dbTripId);

    fetch('/DriverDashboard/RecordScan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        // ADDED: &mode=${currentScanMode}
        body: `lrn=${encodeURIComponent(lrn)}&tripId=${tripId}&isManual=false&mode=${currentScanMode}`
    })
        .then(res => res.json())
        .then(result => {
            if (result.success) {
                updateCounterUI(result.currentCount);
            } else {
                showSystemAlert('error', 'Boarding Denied', result.message);
            }
        });
}



function addToOnBoardList(studentData) {
    const list = document.getElementById('onboardList');

    if (list.innerText.includes("No students")) {
        list.innerHTML = "";
    }

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newItem = `
        <div class="onboard-student-card" style="background: white; border-radius: 15px; padding: 15px; margin-bottom: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); border-left: 5px solid #2ecc71; display: flex; align-items: center; gap: 15px;">
            <img src="${studentData.photo || '/lib/default-avatar.png'}" style="width: 50px; height: 50px; border-radius: 10px; object-fit: cover;">
            <div style="flex: 1;">
                <h4 style="margin: 0;">${studentData.name}</h4>
                <p style="margin: 0; font-size: 11px; color: #0077b6; font-weight:700;">${studentData.level}</p>
            </div>
            <div style="text-align: right; font-size: 10px; color: #94a3b8;">${time}</div>
        </div>
    `;

    list.insertAdjacentHTML('afterbegin', newItem);
}

// --- 3. END TRIP LOGIC ---
function endTrip() {
    const confirmMessage = "";

    showSystemAlert('confirm', 'Finish Trip?', confirmMessage, function () {
        stopScanner();

       
        const tripData = {
            TripID: dbTripId,           // Use the global variable number
            UserID: 0,                   // Placeholder
            TotalBoarded: currentBoardedCount,
            TripSchedule: currentShift,
            StartTime: tripStartTime,
            EndTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            Date: new Date().toLocaleDateString(),
            Status: "Completed"
        };

        console.log("SENDING TO SERVER:", tripData);

        fetch('/DriverDashboard/SaveTrip', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(tripData)
        })
            .then(response => {
                if (!response.ok) return response.text().then(err => { throw new Error(err) });
                return response.json();
            })
            .then(result => {
                if (result.success) {
                    // 1. Add record to history table
                    addTripToHistoryTable(currentTripId, tripData.Date, tripData.StartTime, tripData.EndTime, currentBoardedCount);

                    // 2. RESET COUNTERS AND UI
                    currentBoardedCount = 0;
                    updateCounterUI(0);
                    resetManualCheckinUI();
                    tripIdCounter++;
                    dbTripId = 0;

                    // 3. THE REAPPEAR LOGIC: Bring the title banner back
                    const banner = document.getElementById('main-title');
                    if (banner) {
                        banner.classList.remove('hide-banner'); // Remove the CSS hide class
                        banner.style.display = 'flex';          // Force it to show again
                    }

                    // 4. CLEAR THE LISTS
                    document.getElementById('onboardList').innerHTML = '<p style="text-align:center; color:#8898aa; margin-top:50px;">No students scanned yet.</p>';

                    // 5. SWITCH BACK TO IDLE STATE
                    document.getElementById('active-scanner-ui').style.display = 'none';
                    document.getElementById('scan-success').style.display = 'none';
                    document.getElementById('trip-idle-state').style.display = 'block';

                    // 6. Show success modal
                    showSystemAlert('success', 'Trip Logged', result.message);
                }
            })
            .catch(err => {
                console.error("Critical Error:", err);
                showSystemAlert('error', 'Save Failed', 'Data format mismatch. Check your F12 Console.');
            });
    });
}
function addTripToHistoryTable(id, date, start, end, count) {
    const tbody = document.getElementById('historyBody');
    if (document.getElementById('no-data-row')) document.getElementById('no-data-row').remove();
    const row = `<tr><td><span class="trip-id-tag">${id}</span></td><td>${date}</td><td style="font-size:10px;">In: ${start}<br>Out: ${end}</td><td style="text-align:center;"><span class="count-pill">${count}</span></td></tr>`;
    tbody.insertAdjacentHTML('afterbegin', row);
}

async function stopScanner() {
    console.log("Stopping camera and returning to Active UI...");

    // 1. Kill the actual camera hardware stream
    if (html5QrCode) {
        try {
            await html5QrCode.stop();
            html5QrCode = null; // Clear the instance
        } catch (err) {
            console.warn("Scanner was already stopped or not running.");
        }
    }

    // 2. UI RESET: Hide the Camera Feed and Stop Button
    document.getElementById('reader').style.display = 'none';
    document.getElementById('stop-btn').style.display = 'none';

    // 3. UI RESET: Show the "Tap to Scan" button and the dashed frame
    // This brings you back to the state seen in your screenshot
    document.getElementById('static-frame').style.display = 'flex';
    document.getElementById('start-btn').style.display = 'block';

    // Ensure the "End Current Trip" button is still visible
    const endTripBtn = document.querySelector('.btn-end-trip');
    if (endTripBtn) endTripBtn.style.display = 'block';
}
function scanNextNow() {
    // 1. Hide the success screen
    document.getElementById('scan-success').style.display = 'none';

    // 2. Show the scanner interface
    document.getElementById('active-scanner-ui').style.display = 'block';

    // 3. Automatically trigger the camera start
    startScanner();
}
function resetScanner() {
    // 1. Hide the banner
    const banner = document.getElementById('main-title');
    if (banner) {
        banner.style.display = 'none';
    }

    
    document.getElementById('scan-success').style.display = 'none';

   
    document.getElementById('active-scanner-ui').style.display = 'block';
    document.getElementById('scanner-ui').style.display = 'block';

   
    document.getElementById('static-frame').style.display = 'flex';

   
    const startBtn = document.getElementById('start-btn');
    if (startBtn) startBtn.style.display = 'none';

   
    const btnGroup = document.getElementById('start-buttons-group');
    if (btnGroup) {
        btnGroup.style.display = 'flex';
    }

    // Ensure camera feed and stop button are hidden
    document.getElementById('reader').style.display = 'none';
    document.getElementById('stop-btn').style.display = 'none';
}
function boardStudent(btn) {
    if (btn.disabled) return;
    btn.innerText = "Boarded ✓";
    btn.classList.add('boarded');
    btn.disabled = true;

    let studentName = btn.parentElement.querySelector('h4').innerText;
    let lrn = btn.parentElement.parentElement.getAttribute('data-lrn') || "MANUAL";

    // Create card manually so counter updates
    addToOnBoardList({ name: studentName, level: "Manual", photo: "" });
    recordScanToBackend(lrn, currentTripId);
}

function filterStudents() {
    let input = document.getElementById('studentSearch').value.toLowerCase();
    let items = document.querySelectorAll('.student-item');
    items.forEach(item => {
        let name = (item.getAttribute('data-name') || "").toLowerCase();
        let lrn = (item.getAttribute('data-lrn') || "").toLowerCase();
        item.style.display = (name.includes(input) || lrn.includes(input)) ? "flex" : "none";
    });
}
// 1. UNLOCK THE BUTTON WHEN A REASON IS CHOSEN
function enableBoardButton(selectEl) {
    const studentItem = selectEl.closest('.student-item');
    const button = studentItem.querySelector('.btn-check');

    if (selectEl.value !== "") {
        button.disabled = false; // THIS IS THE KEY FIX
        button.style.opacity = "1";
        button.style.pointerEvents = "auto";
        button.style.background = "#0077b6";
    } else {
        button.disabled = true;
        button.style.opacity = "0.5";
        button.style.pointerEvents = "none";
    }
}

// 2. HANDLE BOARDING
function handleManualBoarding(btn, lrn, name, level, photo) {
    // CHANGE: Check dbTripId (the number) instead of the text string
    if (btn.disabled || !dbTripId || dbTripId === 0) {
        alert("Please start a trip first!");
        return;
    }

    const selectEl = btn.closest('.student-item').querySelector('.manual-reason-select');
    const reason = selectEl.value;

    btn.innerText = "Processing...";
    btn.disabled = true;

    fetch('/DriverDashboard/RecordScan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        // FIX: Send dbTripId (the integer) so C# can read it
        body: `lrn=${encodeURIComponent(lrn)}&tripId=${dbTripId}&isManual=true&reason=${encodeURIComponent(reason)}`
    })
        .then(res => res.json())
        .then(result => {
            if (result.success) {
                btn.innerText = "Boarded ✓";
                btn.style.background = "#2ecc71";
                selectEl.disabled = true;

                if (document.getElementById('active-live-count'))
                    document.getElementById('active-live-count').innerText = result.currentCount;

                addToOnBoardList({
                    name: name,
                    level: level,
                    photo: photo,
                    status: "Manual: " + reason
                });

                // Optional: Hide from list once boarded
                hideStudentFromManualList(lrn);
            } else {
                alert("Error: " + result.message);
                btn.innerText = "Board Student";
                btn.disabled = false;
            }
        })
        .catch(err => {
            alert("Connection Error. Check if Controller is named DriverDashboardController.");
            btn.innerText = "Board Student";
            btn.disabled = false;
        });
}
function resetManualCheckinUI() {
    // 1. Find all boarding buttons
    const buttons = document.querySelectorAll('.btn-check');
    buttons.forEach(btn => {
        btn.innerText = "Board Student";           
        btn.style.background = "";         
        btn.disabled = false;              
        btn.style.opacity = "0.3";        
        btn.style.pointerEvents = "none";  
    });

    // 2. Find all reason dropdowns
    const selects = document.querySelectorAll('.manual-reason-select');
    selects.forEach(select => {
        select.value = "";                 
        select.disabled = false;            
    });
}

function showSystemAlert(type, title, message, onConfirm = null) {
    const modal = document.getElementById('systemAlertModal');
    const iconContainer = document.getElementById('alert-icon-container');
    const icon = document.getElementById('alert-icon');
    const okBtn = document.getElementById('alert-btn-ok');
    const cancelBtn = document.getElementById('alert-btn-cancel');

    // 1. Setup Colors and Icons
    iconContainer.className = ""; // clear
    if (type === 'success') {
        iconContainer.classList.add('alert-success');
        icon.className = "fa-solid fa-circle-check";
    } else if (type === 'error') {
        iconContainer.classList.add('alert-error');
        icon.className = "fa-solid fa-circle-xmark";
    } else if (type === 'confirm') {
        iconContainer.classList.add('alert-warning');
        icon.className = "fa-solid fa-circle-question";
    }

    // 2. Set Text
    document.getElementById('alert-title').innerText = title;
    document.getElementById('alert-message').innerText = message;

    // 3. Setup Buttons
    if (onConfirm) {
        cancelBtn.style.display = "block";
        okBtn.innerText = "Yes, Continue";
        okBtn.onclick = function () {
            onConfirm();
            closeSystemAlert();
        };
    } else {
        cancelBtn.style.display = "none";
        okBtn.innerText = "Okay";
        okBtn.onclick = closeSystemAlert;
    }

    // 4. Open Modal
    modal.classList.add('active');
}

function closeSystemAlert() {
    document.getElementById('systemAlertModal').classList.remove('active');
}

// --- NEW: FUNCTION TO HIDE STUDENT FROM MANUAL LIST ---
function hideStudentFromManualList(lrn) {
    // Find the student item that has the matching LRN
    const studentItem = document.querySelector(`.student-item[data-lrn="${lrn}"]`);

    if (studentItem) {
        // Add a smooth fade-out animation
        studentItem.style.transition = "0.4s";
        studentItem.style.opacity = "0";
        studentItem.style.transform = "translateX(20px)";

        // Remove it from the layout after the animation finishes
        setTimeout(() => {
            studentItem.style.display = "none";

            // Check if the list is now empty
            const visibleItems = document.querySelectorAll('.student-item[style*="display: block"], .student-item:not([style*="display: none"])');
            if (visibleItems.length === 0) {
                document.getElementById('studentList').innerHTML =
                    '<p style="text-align:center; color:#8898aa; margin-top:50px;">All students are currently on-board.</p>';
            }
        }, 400);
    }
}

/* --- DRIVER DASHBOARD UNIQUE PROFILE LOGIC --- */
function drv_toggleProfile() {
    const drvBox = document.getElementById('drv_profileBox');

    if (drvBox.style.display === 'block') {
        drvBox.style.display = 'none';
    } else {
        // Fetch current user data from the backend
        fetch('/Account/GetMyProfile')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    // Fill the mobile dropdown with real backend data
                    document.getElementById('drv-name').innerText = data.name;
                    document.getElementById('drv-role').innerText = data.role;
                    document.getElementById('drv-user').innerText = "@" + data.username;
                    document.getElementById('drv-contact').innerText = data.contact || "N/A";

                    drvBox.style.display = 'block';
                }
            });
    }
}

// Close dropdown if driver clicks anywhere else on the screen
window.addEventListener('click', function (e) {
    const drvBox = document.getElementById('drv_profileBox');
    const trigger = document.querySelector('.drv-user-trigger');

    if (drvBox && trigger) {
        if (!trigger.contains(e.target) && !drvBox.contains(e.target)) {
            drvBox.style.display = 'none';
        }
    }
}); 

let isSyncInProgress = false;

window.addEventListener('online', async () => {
    if (isSyncInProgress) return;

    // 1. Grab the data
    const pendingScans = JSON.parse(localStorage.getItem('stms_pending_scans') || "[]");
    if (pendingScans.length === 0) return;

    isSyncInProgress = true;
    console.log("Internet Restored. Starting atomic sync...");

    // 2. THE MASTER FIX: Clear the memory IMMEDIATELY
    // This ensures that the 2nd and 3rd 'online' triggers see an empty list
    localStorage.setItem('stms_pending_scans', "[]");

    try {
        const response = await fetch('/DriverDashboard/SyncOfflineScans', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(pendingScans)
        });

        const result = await response.json();

        if (result.success) {
            console.log("Sync successful. Records added:", result.count);
            if (result.count > 0) {
                showSystemAlert('success', 'Sync Complete', `Successfully uploaded ${result.count} records.`);
                updateCounterUI();
            }
        } else {
            // If the server rejected it, put the data back so we can try again
            localStorage.setItem('stms_pending_scans', JSON.stringify(pendingScans));
            console.error("Server rejected sync:", result.message);
        }
    } catch (err) {
        // If the network dropped again, put the data back
        localStorage.setItem('stms_pending_scans', JSON.stringify(pendingScans));
        console.error("Network error during sync:", err);
    } finally {
        isSyncInProgress = false;
    }
});

function confirmSignOut() {
    // 1. Hide the profile dropdown so it doesn't stay open behind the modal
    const profileBox = document.getElementById('drv_profileBox');
    if (profileBox) profileBox.style.display = 'none';

    // 2. Show the confirmation modal
    const modal = document.getElementById('logoutConfirmModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden'; // Stop scrolling
    }
}

function closeLogoutModal() {
    const modal = document.getElementById('logoutConfirmModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto'; // Resume scrolling
    }
}

