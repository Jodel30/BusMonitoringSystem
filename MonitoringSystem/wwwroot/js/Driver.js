let html5QrCode;
let currentBoardedCount = 0;
let tripStartTime = "";
let tripIdCounter = 1;
let currentTripId = "";
let currentShift = "";
let dbTripId = 0;
let currentBusCapacity = 0;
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

// START TRIP LOGIC 

function openStartTripModal() {
    const modal = document.getElementById('startTripModal');
    if (modal) {
        modal.classList.add('active');
    }
}



function confirmStartTrip() {
    console.log("Opening start confirmation...");
   
    const modal = document.getElementById('startTripModal');
    if (modal) {
        modal.classList.add('active');
    } else {
       
        handleStart();
    }
}


async function confirmAndStart() {
    closeStartModal(); 
    await handleStart(); 
}

function closeStartModal() {
    const modal = document.getElementById('startTripModal');
    if (modal) modal.classList.remove('active');
}

async function handleStart() {
    const busSelect = document.getElementById('start-bus-id');
    const selectedBusId = busSelect ? busSelect.value : null;

    if (!selectedBusId || selectedBusId === "") {
        showSystemAlert('error', 'Selection Required', 'Please select a vehicle before starting the trip.');
        return;
    }

    console.log("Initializing trip in database for Bus ID:", selectedBusId);
    const hour = new Date().getHours();
    currentShift = (hour < 12) ? "AM" : "PM";

    fetch('/DriverDashboard/InitializeTrip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            TripSchedule: currentShift,
            BusID: parseInt(selectedBusId)
        })
    })
        .then(res => res.json())
        .then(result => {
            if (result.success) {
                updateOfflineDatabase();

               
                dbTripId = result.dbTripID;

                localStorage.setItem('active_trip_id', dbTripId); 

                
                currentBusCapacity = result.busCapacity || 50;

                currentTripId = "TRP-" + String(dbTripId).padStart(3, '0');

                
                updateCounterUI(0);

               
                const idDisplay = document.getElementById('active-trip-id-display');
                if (idDisplay) idDisplay.innerText = currentTripId + " (" + currentShift + ")";

                const banner = document.getElementById('main-title');
                if (banner) banner.classList.add('hide-banner');

                document.getElementById('trip-idle-state').style.display = 'none';
                document.getElementById('active-scanner-ui').style.display = 'block';

                document.getElementById('onboardList').innerHTML = `<p style="text-align:center; color:#8898aa; margin-top:50px;">Trip ${currentTripId} Started.</p>`;

              
                currentBoardedCount = 0;

                console.log(`Trip ${dbTripId} linked. Capacity: ${currentBusCapacity}`);
            } else {
                showSystemAlert('error', 'Database Error', result.message || 'Could not start trip.');
            }
        })
        .catch(err => {
            console.error("Critical Start Error:", err);
            showSystemAlert('error', 'Connection Error', 'Check server connection.');
        });
}
// SCANNER LOGIC ---
async function startScanner(mode) {
    currentScanMode = mode;

    const banner = document.getElementById('main-title');
    if (banner) banner.classList.add('hide-banner');

    document.getElementById('static-frame').style.display = 'none';

   
    const btnGroup = document.getElementById('start-buttons-group');
    if (btnGroup) btnGroup.style.display = 'none';

    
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



const OFFLINE_DB_KEY = "stms_student_cache";
const OFFLINE_SCANS_KEY = "stms_pending_scans";


function updateOfflineDatabase() {
    fetch('/DriverDashboard/GetOfflineDatabase')
        .then(res => res.json())
        .then(data => {
            localStorage.setItem('stms_student_cache', JSON.stringify(data));

            
            console.log("Caching photos for offline use...");
            data.forEach(student => {
                if (student.photo) {
                    const img = new Image();
                    img.src = student.photo; 
                }
            });

            console.log("Offline Database and Photos ready.");
        });
}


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
                    localStorage.setItem('stms_pending_scans', "[]"); 
                    showSystemAlert('success', 'Sync Complete', result.message);
                }
            });
    }
});
function onScanSuccess(decodedText) {
    if (html5QrCode) {
        stopScanner();
    }


    let lrn = decodedText.includes('LRN:') ? decodedText.split('LRN:')[1].split('|')[0] : decodedText;
    lrn = lrn.trim();


    if (currentScanMode === "boarding" && currentBoardedCount >= currentBusCapacity) {
        const confirmMsg = `Bus capacity (${currentBusCapacity}) has been reached. Do you still want to board this student?`;


        showSystemAlert('confirm', 'Bus Overloaded', confirmMsg, function () {

            executeScanLogic(lrn, decodedText);
        });
        return; 
    }

    
    executeScanLogic(lrn, decodedText);
}


function executeScanLogic(lrn, decodedText) {
   
    let cleanLrn = decodedText.includes('LRN:') ? decodedText.split('LRN:')[1].split('|')[0] : decodedText;
    cleanLrn = cleanLrn.trim();

    if (navigator.onLine) {
        // --- ONLINE MODE ---
        fetch(`/SchoolDashboard/GetStudentData?lrn=${encodeURIComponent(cleanLrn)}&tripId=${dbTripId}&mode=${currentScanMode}`)
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    processBoarding(cleanLrn, data);
                    recordScanToBackend(cleanLrn);
                } else {
                    showSystemAlert('error', 'Boarding Denied', data.message);
                    resetScanner();
                }
            }).catch(err => {
                showSystemAlert('error', 'Connection Error', 'Please check server connection.');
            });
    } else {
        // --- OFFLINE MODE ---
        const localDb = JSON.parse(localStorage.getItem('stms_student_cache') || "[]");

        // Search using the CLEANED LRN
        const student = localDb.find(s =>
            (s.lrn && s.lrn.toString().trim() === cleanLrn) ||
            (s.qr && s.qr.toString().trim() === cleanLrn)
        );

        if (student) {
            const offlineData = {
                name: student.name,
                photo: student.photo,
                level: student.level,
                id: student.id,
                address: student.address
            };

            processBoarding(cleanLrn, offlineData); 
            saveScanForLaterSync(cleanLrn, 'N/A', currentScanMode);

            const alertTitle = (currentScanMode === "dropoff") ? "Offline Drop-off" : "Offline Boarding";
            showSystemAlert('success', alertTitle, "Verified via local cache.");
        } else {
            showSystemAlert('error', 'Offline Error', 'Student ID not recognized offline.');
            resetScanner();
        }
    }
}
function processBoarding(lrn, data) {
    const manualItem = document.querySelector(`.student-item[data-lrn="${lrn}"]`);

    if (currentScanMode === "dropoff") {
        // --- DROP OFF LOGIC ---
        if (manualItem) manualItem.style.display = 'flex';

        const onboardCards = document.querySelectorAll('.onboard-student-card');
        onboardCards.forEach(card => {
            
            if (card.innerText.includes(data.name)) {
                card.style.transition = "0.3s";
                card.style.opacity = "0";
                
                setTimeout(() => {
                    card.remove();
                    updateCounterUI(); 
                }, 300);
            }
        });
    } else {
        
        if (manualItem) manualItem.style.display = 'none';

        
        addToOnBoardList(data);

       
        updateCounterUI();
    }

   
    document.getElementById('scanned-name').innerText = data.name;
    document.getElementById('scanned-photo').src = data.photo || '/lib/default-avatar.png';
    document.getElementById('scanned-level').innerText = data.level;
    document.getElementById('scanned-id').innerText = "ID: " + (data.id || "N/A");
    document.getElementById('scanned-address').innerText = data.address || "No Address Provided";

 
    const badge = document.getElementById('success-badge');
    if (currentScanMode === "dropoff") {
        badge.innerHTML = '<i class="fa-solid fa-person-walking-arrow-right"></i> DROPPED OFF';
        badge.style.background = "#e0f2fe";
        badge.style.color = "#0369a1";
    } else {
        badge.innerHTML = '<i class="fas fa-check-circle"></i> BOARDING RECORDED';
        badge.style.background = "#dcfce7";
        badge.style.color = "#15803d";
    }

    
    document.getElementById('active-scanner-ui').style.display = 'none';
    document.getElementById('scan-success').style.display = 'block';
}



function saveScanForLaterSync(lrn, reason, mode) {
    let pending = JSON.parse(localStorage.getItem('stms_pending_scans') || "[]");

   
    const currentIdToSave = dbTripId !== 0 ? dbTripId : parseInt(localStorage.getItem('active_trip_id') || "0");

    console.log("Saving scan with Trip ID:", currentIdToSave);

   
    pending.push({
        lrn: lrn,
        tripId: currentIdToSave,
        time: new Date().toISOString(),
        mode: mode,
        isManual: (reason !== 'N/A' && reason !== ''),
        reason: reason || 'N/A'
    });

 
    localStorage.setItem('stms_pending_scans', JSON.stringify(pending));
    console.log("Record queued for Trip ID:", currentIdToSave);
}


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


    const totalOnScreen = list.querySelectorAll('.onboard-student-card').length;

    const activeEl = document.getElementById('active-live-count');
    const successEl = document.getElementById('success-live-count');
    const successTotalBoarded = document.getElementById('success-total-boarded-text'); 


    const counterText = `${totalOnScreen} / ${currentBusCapacity}`;


    if (activeEl) activeEl.innerText = counterText;
    if (successEl) successEl.innerText = counterText;


    if (successTotalBoarded) {
        successTotalBoarded.innerHTML = `Total Boarded: <strong>${totalOnScreen}</strong>`;
    }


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
            TripID: dbTripId,           
            UserID: 0,                  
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
                 
                    addTripToHistoryTable(currentTripId, tripData.Date, tripData.StartTime, tripData.EndTime, currentBoardedCount);

                    
                    currentBoardedCount = 0;
                    updateCounterUI(0);
                    resetManualCheckinUI();
                    tripIdCounter++;
                    dbTripId = 0;

                   
                    const banner = document.getElementById('main-title');
                    if (banner) {
                        banner.classList.remove('hide-banner'); 
                        banner.style.display = 'flex';         
                    }

                   
                    document.getElementById('onboardList').innerHTML = '<p style="text-align:center; color:#8898aa; margin-top:50px;">No students scanned yet.</p>';

                   
                    document.getElementById('active-scanner-ui').style.display = 'none';
                    document.getElementById('scan-success').style.display = 'none';
                    document.getElementById('trip-idle-state').style.display = 'block';

                   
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

   
    if (html5QrCode) {
        try {
            await html5QrCode.stop();
            html5QrCode = null; 
        } catch (err) {
            console.warn("Scanner was already stopped or not running.");
        }
    }

   
    document.getElementById('reader').style.display = 'none';
    document.getElementById('stop-btn').style.display = 'none';

    
    document.getElementById('static-frame').style.display = 'flex';
    document.getElementById('start-btn').style.display = 'block';

  
    const endTripBtn = document.querySelector('.btn-end-trip');
    if (endTripBtn) endTripBtn.style.display = 'block';
}


function scanNextNow() {

    document.getElementById('scan-success').style.display = 'none';


    document.getElementById('active-scanner-ui').style.display = 'block';


    console.log("Scanning next student in mode:", currentScanMode);
    startScanner(currentScanMode);
}


function resetScanner() {
    // Hide the banner
    const banner = document.getElementById('main-title');
    if (banner) banner.style.display = 'none';

    
    document.getElementById('scan-success').style.display = 'none';
    document.getElementById('active-scanner-ui').style.display = 'block';
    document.getElementById('scanner-ui').style.display = 'block';

 
    document.getElementById('static-frame').style.display = 'flex';
    const btnGroup = document.getElementById('start-buttons-group');
    if (btnGroup) btnGroup.style.display = 'flex';

   
    if (html5QrCode) stopScanner();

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

function enableBoardButton(selectEl) {
    const studentItem = selectEl.closest('.student-item');
    const boardBtn = studentItem.querySelector('.board-btn'); 

    if (selectEl.value !== "") {
        boardBtn.disabled = false;
        boardBtn.style.opacity = "1";
        boardBtn.style.pointerEvents = "auto";
        boardBtn.style.background = "#0077b6";
    } else {
        boardBtn.disabled = true;
        boardBtn.style.opacity = "0.5";
        boardBtn.style.pointerEvents = "none";
    }
}

// HANDLE BOARDING & DROP-OFF
function handleManualAction(btn, lrn, name, level, photo, mode) {
    if (!dbTripId || dbTripId === 0) {
        showSystemAlert('error', 'Trip Error', 'Please start a trip first!');
        return;
    }

    const studentItem = btn.closest('.student-item');
    const selectEl = studentItem.querySelector('.manual-reason-select');
    const boardBtn = studentItem.querySelector('.board-btn');
    const dropBtn = studentItem.querySelector('.dropoff-btn');
    const reason = selectEl.value;

    if (mode === 'boarding' && !reason) {
        showSystemAlert('error', 'Selection Required', 'Please select a reason first.');
        return;
    }

    btn.innerText = "Processing...";
    btn.disabled = true;

    // ONLINE MODE
    if (navigator.onLine) {
        fetch(`/DriverDashboard/RecordScan?lrn=${encodeURIComponent(lrn)}&tripId=${dbTripId}&mode=${mode}&isManual=true&reason=${encodeURIComponent(reason)}`, {
            method: 'POST'
        })
            .then(res => res.json())
            .then(result => {
                if (result.success) {
                    updateUIForSuccess(btn, selectEl, dropBtn, mode, name, level, photo, reason, result.currentCount);
                } else {
                    
                    showSystemAlert('error', 'Boarding Denied', result.message);
                    btn.innerText = (mode === 'boarding') ? "Board" : "Drop-off";
                    btn.disabled = false;
                }
            })
            .catch(err => {
                console.error(err);
                showSystemAlert('error', 'Connection Failed', 'Please check your internet connection.');
                btn.innerText = (mode === 'boarding') ? "Board" : "Drop-off";
                btn.disabled = false;
            });
    }
    // OFFLINE MODE
    else {
        saveScanForLaterSync(lrn, reason, mode);

        // Counter
        const currentVal = document.getElementById('active-live-count') ?
            parseInt(document.getElementById('active-live-count').innerText) : 0;
        const newCount = (mode === 'boarding') ? currentVal + 1 : Math.max(0, currentVal - 1);

       
        showSystemAlert('success', 'Offline Action', 'Action saved to device. Will sync when online.');

     
        updateUIForSuccess(btn, selectEl, dropBtn, mode, name, level, photo, reason, newCount);
    }
}
function updateUIForSuccess(btn, selectEl, dropBtn, mode, name, level, photo, reason, count) {

    btn.innerText = (mode === 'boarding') ? "Boarded ✓" : "Dropped ✓";
    btn.style.background = "#2ecc71";
    btn.disabled = true;
    selectEl.disabled = true;

  
    if (mode === 'boarding') {
       
        if (dropBtn) {
            dropBtn.disabled = false;
            dropBtn.style.opacity = "1";
            dropBtn.style.pointerEvents = "auto";
        }
        addToOnBoardList({ name, level, photo, status: "Manual: " + reason });
    } else {
     
        removeFromOnBoardList(name);
    }

 
    const counter = document.getElementById('active-live-count');
    if (counter && count !== undefined) {
        counter.innerText = count + " / " + currentBusCapacity;
    }
}

function resetManualCheckinUI() {
    const buttons = document.querySelectorAll('.btn-check');
    buttons.forEach(btn => {
        btn.innerText = btn.innerText.includes("Board") ? "Board" : "Drop";
        btn.style.background = "";
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.style.pointerEvents = "auto";
    });

    const selects = document.querySelectorAll('.manual-reason-select');
    selects.forEach(select => {
        select.value = "";
        select.disabled = false;
    });
}
function removeFromOnBoardList(name) {
    const onboardList = document.getElementById('onboardList');
    const cards = onboardList.querySelectorAll('.onboard-student-card');

    cards.forEach(card => {
        if (card.innerText.includes(name)) {
            card.remove();
        }
    });
}
function showSystemAlert(type, title, message, onConfirm = null) {
    const modal = document.getElementById('systemAlertModal');
    const iconContainer = document.getElementById('alert-icon-container');
    const icon = document.getElementById('alert-icon');
    const okBtn = document.getElementById('alert-btn-ok');
    const cancelBtn = document.getElementById('alert-btn-cancel');

    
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

  
    document.getElementById('alert-title').innerText = title;
    document.getElementById('alert-message').innerText = message;

 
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

   
    modal.classList.add('active');
}

function closeSystemAlert() {
    document.getElementById('systemAlertModal').classList.remove('active');
}


function hideStudentFromManualList(lrn) {
   
    const studentItem = document.querySelector(`.student-item[data-lrn="${lrn}"]`);

    if (studentItem) {
    
        studentItem.style.transition = "0.4s";
        studentItem.style.opacity = "0";
        studentItem.style.transform = "translateX(20px)";

        
        setTimeout(() => {
            studentItem.style.display = "none";

            
            const visibleItems = document.querySelectorAll('.student-item[style*="display: block"], .student-item:not([style*="display: none"])');
            if (visibleItems.length === 0) {
                document.getElementById('studentList').innerHTML =
                    '<p style="text-align:center; color:#8898aa; margin-top:50px;">All students are currently on-board.</p>';
            }
        }, 400);
    }
}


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


    const pendingScans = JSON.parse(localStorage.getItem('stms_pending_scans') || "[]");
    if (pendingScans.length === 0) return;

    isSyncInProgress = true;
    console.log("Internet Restored. Starting atomic sync...");

    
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
          
            localStorage.setItem('stms_pending_scans', JSON.stringify(pendingScans));
            console.error("Server rejected sync:", result.message);
        }
    } catch (err) {
      
        localStorage.setItem('stms_pending_scans', JSON.stringify(pendingScans));
        console.error("Network error during sync:", err);
    } finally {
        isSyncInProgress = false;
    }
});

function confirmSignOut() {
   
    const profileBox = document.getElementById('drv_profileBox');
    if (profileBox) profileBox.style.display = 'none';

  
    const modal = document.getElementById('logoutConfirmModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden'; 
    }
}

function closeLogoutModal() {
    const modal = document.getElementById('logoutConfirmModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto'; 
    }
}