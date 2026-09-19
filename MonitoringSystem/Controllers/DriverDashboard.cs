using Microsoft.AspNetCore.Mvc;
using MonitoringSystem.Data;
using MonitoringSystem.Helpers;
using MonitoringSystem.Models;
using System;
using System.Linq;

namespace MonitoringSystem.Controllers
{
    public class DriverDashboard : Controller
    {
        private readonly ApplicationDbContext _context;

        public DriverDashboard(ApplicationDbContext context)
        {
            _context = context;
        }

        public IActionResult Driver()
        {
            var viewModel = new DriverDashboardViewModel
            {
                TripHistory = _context.Trips.OrderByDescending(t => t.TripID).ToList(),
                RegisteredStudents = _context.Students.Where(s => s.Status == "Active").ToList(),
                 BusesList = _context.Buses.ToList()
            };
            return View(viewModel);
        }

        
        [HttpPost]
        public IActionResult InitializeTrip([FromBody] Trip data)
        {
            try
            {
                if (data == null) return Json(new { success = false, message = "Mapping Failed" });

                
                data.Date = DateTime.Now.ToString("MM/dd/yyyy");
                data.StartTime = DateTime.Now.ToString("hh:mm tt");
                data.Status = "In Progress";
                data.TotalBoarded = 0;
                data.DriverName = AccountController.CurrentUser?.FullName ?? "Driver";

                if (AccountController.CurrentUser != null)
                    data.UserID = AccountController.CurrentUser.UserID;

                
                var bus = _context.Buses.FirstOrDefault(b => b.BusId == data.BusID);

                
                _context.Trips.Add(data);
                _context.SaveChanges();

                
                return Json(new
                {
                    success = true,
                    dbTripID = data.TripID,
                    
                    busCapacity = bus?.Capacity ?? 50 // Default to 50 if bus is missing
                });
            }
            catch (Exception ex)
            {
                return BadRequest(new { success = false, message = ex.Message });
            }
        }

        
        [HttpPost]
        public IActionResult RecordScan(string lrn, int tripId, string mode, bool isManual = false, string reason = "")
        {
            try
            {
                if (string.IsNullOrEmpty(lrn) || tripId <= 0)
                    return Json(new { success = false, message = "No active trip or invalid LRN." });

                string cleanLrn = lrn.Trim();

               
                if (!isManual)
                {
                    try
                    {
                        string decryptedData = SecurityHelper.Decrypt(cleanLrn.Replace(" ", "+"));
                        if (decryptedData.Contains("|"))
                            cleanLrn = decryptedData.Split("|")[1].Trim();
                    }
                    catch { /* treated as raw */ }
                }

               
                var student = _context.Students.FirstOrDefault(s => s.StudentLRN == cleanLrn)
                   ?? _context.Students.FirstOrDefault(s => _context.QRCodes.Any(q => q.QRCodeValue == cleanLrn && q.QRCodeID == s.QRCodeID));

                if (student == null)
                    return Json(new { success = false, message = "Student not found." });

                if (student.Status == "Inactive")
                    return Json(new { success = false, message = "Student is set to Inactive." });

                

                if (mode == "boarding")
                {
                  
                    bool alreadyBoarded = _context.TransportActivities.Any(a => a.StudentID == student.StudentID && a.TripID == tripId);
                    if (alreadyBoarded)
                        return Json(new { success = false, message = "Student is already recorded as Boarded." });

                    var newActivity = new TransportActivity
                    {
                        StudentID = student.StudentID,
                        TripID = tripId,
                        EntryMethod = isManual ? "Manual" : "QR",
                        Time = DateTime.Now.TimeOfDay, 
                        ManualCheckInReason = isManual ? reason : "N/A"
                    };
                    _context.TransportActivities.Add(newActivity);
                    if (isManual) student.ManualCheckInCount++;
                }
                else 
                {
                    
                    var existingRecord = _context.TransportActivities
                        .FirstOrDefault(a => a.StudentID == student.StudentID && a.TripID == tripId);

                    if (existingRecord != null)
                    {
                        if (existingRecord.DropOffTime != null)
                            return Json(new { success = false, message = "Student has already been dropped off." });

                       
                        existingRecord.DropOffTime = DateTime.Now.TimeOfDay;
                    }
                    else
                    {
                        return Json(new { success = false, message = "No boarding record found. Student must board first." });
                    }
                }

                _context.SaveChanges();

               
                int currentOnBoard = _context.TransportActivities.Count(a => a.TripID == tripId && a.DropOffTime == null);

                return Json(new
                {
                    success = true,
                    currentCount = currentOnBoard, 
                    name = student.FirstName + " " + student.LastName,
                    photo = student.PhotoPath,
                    scanMode = mode
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "System Error: " + ex.Message });
            }
        }

        //  SAVE TRIP: Finalizes the trip and updates the summary
        [HttpPost]
        public IActionResult SaveTrip([FromBody] Trip data)
        {
            if (data == null) return Json(new { success = false, message = "Mapping Error" });

            _context.ChangeTracker.Clear();
            var existingTrip = _context.Trips.FirstOrDefault(t => t.TripID == data.TripID);

            if (existingTrip != null)
            {
                
                int finalCount = _context.TransportActivities
                    .Where(a => a.TripID == data.TripID)
                    .Select(a => a.StudentID)
                    .Distinct()
                    .Count();

                existingTrip.TotalBoarded = finalCount;
                existingTrip.EndTime = DateTime.Now.ToString("hh:mm tt");
                existingTrip.Status = "Completed";

                _context.SaveChanges();

                return Json(new
                {
                    success = true,
                    message = $"Trip {existingTrip.TripID} finalized with {finalCount} students."
                });
            }
            return Json(new { success = false, message = "Trip not found." });
        }

        // GET THE PHONEBOOK
        [HttpGet]
        public IActionResult GetOfflineDatabase()
        {
            var students = _context.Students
                .Where(s => s.Status == "Active")
                .Select(s => new {
                    lrn = s.StudentLRN,
                    name = s.FirstName + " " + s.LastName,
                    level = s.GradeLevel,
                    photo = s.PhotoPath,
                    id = s.StudentSchoolID,
                    address = s.Address,
                    
                    qr = _context.QRCodes.Where(q => q.QRCodeID == s.QRCodeID).Select(q => q.QRCodeValue).FirstOrDefault()
                }).ToList();

            return Json(students);
        }

        // (Run this when the signal returns)
        [HttpPost]
        public IActionResult SyncOfflineScans([FromBody] List<OfflineScanModel> scans)
        {
            try
            {
                if (scans == null || scans.Count == 0)
                    return Json(new { success = false, message = "No scan data found." });

                int count = 0;
                foreach (var item in scans)
                {
                    string cleanInput = item.lrn.Trim();

                    // 1. Find Student (via LRN or QR)
                    var student = _context.Students.FirstOrDefault(s => s.StudentLRN == cleanInput)
                       ?? _context.Students.FirstOrDefault(s => _context.QRCodes.Any(q => q.QRCodeValue == cleanInput && q.QRCodeID == s.QRCodeID));

                    if (student != null)
                    {
                        DateTime scanDateTime;
                        if (!DateTime.TryParse(item.time, out scanDateTime)) scanDateTime = DateTime.Now;

                        // 2. BOARDING MODE
                        if (item.mode == "boarding")
                        {
                            bool alreadyExists = _context.TransportActivities.Any(a =>
                                a.StudentID == student.StudentID && a.TripID == item.tripId);

                            if (!alreadyExists)
                            {
                                var newActivity = new TransportActivity
                                {
                                    StudentID = student.StudentID,
                                    TripID = item.tripId,
                                    // THE FIX: Use "Manual" if isManual is true, otherwise "Offline-QR"
                                    EntryMethod = item.isManual ? "Manual" : "Offline-QR",
                                    Time = scanDateTime.TimeOfDay,
                                    ManualCheckInReason = item.isManual ? item.reason : "N/A"
                                };
                                _context.TransportActivities.Add(newActivity);

                                // Increment manual counter if needed
                                if (item.isManual) student.ManualCheckInCount++;

                                count++;
                            }
                        }
                        // 3. DROP-OFF MODE
                        else if (item.mode == "dropoff")
                        {
                            var existing = _context.TransportActivities.FirstOrDefault(a =>
                                a.StudentID == student.StudentID && a.TripID == item.tripId);

                            if (existing != null && existing.DropOffTime == null)
                            {
                                existing.DropOffTime = scanDateTime.TimeOfDay;
                                count++;
                            }
                        }
                    }
                }

                _context.SaveChanges();
                return Json(new { success = true, count = count, message = "Database synced." });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "C# Error: " + ex.Message });
            }
        }
        public class OfflineScanModel
        {
            public string lrn { get; set; }
            public int tripId { get; set; }
            public string time { get; set; }
            public string mode { get; set; }
            public bool isManual { get; set; }
            public string reason { get; set; }
        }
    }
}