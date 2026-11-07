using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MonitoringSystem.Data;
using MonitoringSystem.Helpers;
using MonitoringSystem.Models;
using QRCoder;
using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.AspNetCore.Authorization;

namespace MonitoringSystem.Controllers
{
  [Authorize]
    public class SchoolDashboard : Controller
    {
        private readonly ApplicationDbContext _context;

        public SchoolDashboard(ApplicationDbContext context)
        {
            _context = context;
        }

        public IActionResult SchoolAdmin()
        {
            var students = _context.Students.ToList();

            // 1. SYNC ALERTS
            foreach (var s in students)
            {
                if (s.NeedsUpdate)
                    CreateNotificationIfNotExists(s.StudentID, "Grade Level Update Due");
                if (s.NeedsNewQR)
                    CreateNotificationIfNotExists(s.StudentID, "ID Replacement Suggested");
                if (s.IsLongAbsence)
                    CreateNotificationIfNotExists(s.StudentID, "Absence Review Required");
            }
            _context.SaveChanges();

            // 2. FETCH UNREAD NOTIFICATIONS
            var dbNotifs = _context.Notifications
                .Where(n => !n.isRead)
                .ToList();

            // --- THE FIX: COUNT UNIQUE STUDENTS PER CATEGORY ---
            // Instead of counting 'n' (rows), we get the distinct StudentIDs for each type
            int reviewCount = dbNotifs.Where(n => n.NotificationType == "Grade Level Update Due")
                                     .Select(n => n.StudentID).Distinct().Count();

            int qrCount = dbNotifs.Where(n => n.NotificationType == "ID Replacement Suggested")
                                  .Select(n => n.StudentID).Distinct().Count();

            int absCount = dbNotifs.Where(n => n.NotificationType == "Absence Review Required")
                                   .Select(n => n.StudentID).Distinct().Count();

            // 3. Prepare ViewModel
            var viewModel = new SchoolAdminViewModel
            {
                Students = students.OrderByDescending(s => s.StudentID).ToList(),
                TripLogs = _context.Trips
                    .Include(t => t.Bus)
                    .ThenInclude(b => b.Driver)
                    .OrderByDescending(t => t.TripID)
                    .ToList(),
                Notifications = dbNotifs
            };

            // 4. Update ViewBags
            int categoryCount = 0;
            if (reviewCount > 0) categoryCount++;
            if (qrCount > 0) categoryCount++;
            if (absCount > 0) categoryCount++;

            ViewBag.TotalAlerts = categoryCount;
            ViewBag.ReviewCount = reviewCount;
            ViewBag.QrCount = qrCount;
            ViewBag.AbsenceCount = absCount;

            return View(viewModel);
        }

        private void CreateNotificationIfNotExists(int studentId, string type)
        {
           
            DateTime today = DateTime.Today;

            bool exists = _context.Notifications.Any(n =>
                n.StudentID == studentId &&
                n.NotificationType == type &&
                n.Date.Date == today); 

            if (!exists)
            {
                _context.Notifications.Add(new Notification
                {
                    StudentID = studentId,
                    NotificationType = type,
                    Date = DateTime.Now,
                    isRead = false
                });
                
            }
        }

        [HttpPost]
        public IActionResult DismissAllNotifications()
        {
            var unread = _context.Notifications.Where(n => !n.isRead).ToList();
            foreach (var n in unread)
            {
                n.isRead = true;
            }
            _context.SaveChanges();
            return Json(new { success = true });
        }
        [HttpPost]
        public IActionResult RegisterStudent(Student model, IFormFile studentPhoto, string OtherAddressDetail)
        {
            if (studentPhoto != null)
            {
                string folder = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot/uploads");
                if (!Directory.Exists(folder)) Directory.CreateDirectory(folder);
                string fileName = Guid.NewGuid().ToString() + "_" + studentPhoto.FileName;
                string filePath = Path.Combine(folder, fileName);
                using (var stream = new FileStream(filePath, FileMode.Create)) { studentPhoto.CopyTo(stream); }
                model.PhotoPath = "/uploads/" + fileName;
            }

            if (model.Address == "Others" && !string.IsNullOrEmpty(OtherAddressDetail))
                model.Address = $"Others ({OtherAddressDetail})";

            int nextSequence = _context.QRCodes.Count() + 101;
            string generatedValue = $"LS-2026-{nextSequence.ToString().PadLeft(4, '0')}";

            var qrRecord = new Models.QRCode { QRCodeValue = generatedValue };
            _context.QRCodes.Add(qrRecord);
            _context.SaveChanges();

            model.QRCodeID = qrRecord.QRCodeID;
            model.DateRegistered = DateTime.Now;
            model.Status = "Active";

            using (QRCodeGenerator qrGenerator = new QRCodeGenerator())
            using (QRCodeData qrCodeData = qrGenerator.CreateQrCode(generatedValue, QRCodeGenerator.ECCLevel.Q))
            using (PngByteQRCode qrCode = new PngByteQRCode(qrCodeData))
            {
                byte[] qrCodeImage = qrCode.GetGraphic(20);
                model.QRCodeBase64 = Convert.ToBase64String(qrCodeImage);
            }

            _context.Students.Add(model);
            _context.SaveChanges();

            TempData["RegistrationSuccess"] = true;
            return Redirect(Url.Action("SchoolAdmin") + "#students");
        }
        [HttpGet]
        public IActionResult GetStudentData(string lrn, string mode, int tripId = 0) 
        {
            try
            {
                if (string.IsNullOrEmpty(lrn)) return Json(new { success = false, message = "Scan data empty." });

                string input = lrn.Trim();
                Student student = null;

               
                var qrPass = _context.QRCodes.FirstOrDefault(q => q.QRCodeValue == input);
                if (qrPass != null)
                {
                    student = _context.Students.FirstOrDefault(s => s.QRCodeID == qrPass.QRCodeID);
                }
                else
                {
                    student = _context.Students.FirstOrDefault(s => s.StudentLRN == input || s.StudentSchoolID.ToString() == input);
                }

                if (student == null)
                    return Json(new { success = false, message = "Student not found in registry." });

                if (student.Status == "Inactive")
                    return Json(new { success = false, message = "Access Denied: Student is Inactive/Archived." });

               
                if (tripId > 0)
                {
                    
                    var existingRecord = _context.TransportActivities.FirstOrDefault(a =>
                        a.StudentID == student.StudentID && a.TripID == tripId);

                    if (mode == "boarding")
                    {
                        if (existingRecord != null)
                        {
                            return Json(new { success = false, message = "Access Denied: Student is already recorded as Boarded." });
                        }
                    }
                    else if (mode == "dropoff")
                    {
                        if (existingRecord == null)
                        {
                            
                            return Json(new { success = false, message = "Access Denied: Student has no boarding record for this trip." });
                        }
                        if (existingRecord.DropOffTime != null)
                        {
                            
                            return Json(new { success = false, message = "Access Denied: Student has already been dropped off." });
                        }
                    }
                }

                
                var history = _context.TransportActivities.Where(h => h.StudentID == student.StudentID).ToList();
                var formattedHistory = history.Select(h => new {
                    date = DateTime.Now.ToString("MM/dd/yyyy"),
                    tripId = h.TripID.ToString(),
                    scanTime = h.Time != null ? DateTime.Today.Add(h.Time).ToString("hh:mm tt") : "N/A",
                    dropTime = h.DropOffTime.HasValue
            ? DateTime.Today.Add(h.DropOffTime.Value).ToString("hh:mm tt")
            : "Still on Board",
                    status = h.EntryMethod ?? "Tap-In"
                }).OrderByDescending(x => x.scanTime).ToList();

                return Json(new
                {
                    success = true,
                    name = student.FirstName + " " + student.LastName,
                    photo = student.PhotoPath ?? "/lib/default-avatar.png",
                    level = student.GradeLevel,
                    section = student.Section,
                    address = student.Address,
                    id = student.StudentSchoolID,
                    regDate = student.DateRegistered.ToString("MM/dd/yyyy"),
                    tripHistory = formattedHistory,
                    totalTrips = history.Count,
                    manualCount = history.Count(h => h.EntryMethod == "Manual")
                });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = "Server Error: " + ex.Message });
            }
        }

        [HttpGet]
        public IActionResult GetTripManifest(int tripId)
        {
            
            var allScans = _context.TransportActivities.Where(s => s.TripID == tripId).ToList();

            
            var manifest = allScans
                .GroupBy(s => s.StudentID)
                .Select(group => {
                    
                    var scan = group.First();
                    var student = _context.Students.FirstOrDefault(s => s.StudentID == group.Key);

                   
                    string boardingTime = DateTime.Today.Add(scan.Time).ToString("hh:mm tt");

                    string dropOffTimeText = scan.DropOffTime.HasValue
                        ? DateTime.Today.Add(scan.DropOffTime.Value).ToString("hh:mm tt")
                        : "Still on Board";

                    return new
                    {
                        name = student != null ? (student.FirstName + " " + student.LastName) : "Unknown",
                        level = student?.GradeLevel ?? "N/A",
                        section = student?.Section ?? "N/A",
                        address = student?.Address ?? "N/A",
                        time = boardingTime,     
                        exitTime = dropOffTimeText, 
                        status = scan.EntryMethod ?? "QR"
                    };
                }).ToList();

            return Json(new { success = true, students = manifest });
        }

        [HttpPost]
        public IActionResult UpdateStudent(int id, string status, string firstName, string middleName, string lastName, string gradeLevel, string section, string contact)
        {
            //Find the student using the Primary Key
            var student = _context.Students.FirstOrDefault(s => s.StudentID == id);

            if (student != null)
            {
                //Update basic information
                student.FirstName = firstName;
                student.MiddleName = middleName;
                student.LastName = lastName;
                student.GradeLevel = gradeLevel;
                student.Section = section;
                student.ContactNum = contact;

            
                if (status == "Inactive" && student.Status != "Inactive")
                {
                    student.DateRegistered = DateTime.Now;
                }
                
                else if (status == "Active" && student.Status == "Inactive")
                {
                    student.DateRegistered = DateTime.Now;
                }

                // 4. Save the new status
                student.Status = status;

                _context.SaveChanges();
                TempData["UpdateStatus"] = "Success";
            }

            // 5. Redirect based on the final status
            string anchor = (status == "Inactive") ? "#archive" : "#students";
            return Redirect(Url.Action("SchoolAdmin") + anchor);
        }

        [HttpPost]
        public IActionResult DeleteStudent(int studentId)
        {
            var student = _context.Students.FirstOrDefault(s => s.StudentID == studentId);
            if (student != null)
            {
                _context.Students.Remove(student);
                _context.SaveChanges();
            }
            return Redirect(Url.Action("SchoolAdmin") + "#archive");
        }

        [HttpPost]
        public IActionResult MarkAsActive(int studentId)
        {
            var student = _context.Students.FirstOrDefault(s => s.StudentID == studentId);
            if (student != null)
            {
                student.Status = "Active";
                _context.SaveChanges();
                return Ok();
            }
            return NotFound();
        }

        [HttpPost]
        public IActionResult ResolveManualAlert(string lrn)
        {
            // Find the student
            var student = _context.Students.FirstOrDefault(s => s.StudentLRN == lrn);

            if (student != null)
            {
                // Find any unread "ID Replacement" notifications for this student
                var relatedNotifs = _context.Notifications.Where(n =>
                    n.StudentID == student.StudentID &&
                    n.NotificationType == "ID Replacement Suggested" &&
                    !n.isRead).ToList();

                //Mark them as read so they disappear from the Bell and the List
                foreach (var notif in relatedNotifs)
                {
                    notif.isRead = true;
                }

                   student.ManualCheckInCount = 0;

                _context.SaveChanges();
                return Json(new { success = true });
            }

            return Json(new { success = false });
        }
        [HttpPost]
        public IActionResult ResolveAbsenceAlert(string lrn)
        {
            var student = _context.Students.FirstOrDefault(s => s.StudentLRN == lrn);
            if (student != null)
            {
                //Find and mark the notification as read in the DB
                var relatedNotifs = _context.Notifications.Where(n =>
                    n.StudentID == student.StudentID &&
                    n.NotificationType == "Absence Review Required" &&
                    !n.isRead).ToList();

                foreach (var n in relatedNotifs) n.isRead = true;

                student.AbsenceAlertResolved = true;

                _context.SaveChanges();
                return Json(new { success = true });
            }
            return Json(new { success = false });
        }
        [HttpPost]
        public IActionResult MarkAsPending(string lrn)
        {
            var student = _context.Students.FirstOrDefault(s => s.StudentLRN == lrn);
            if (student != null)
            {
                
                var notifs = _context.Notifications.Where(n =>
                    n.StudentID == student.StudentID &&
                    n.NotificationType == "Grade Level Update Due" &&
                    !n.isRead).ToList();

                foreach (var n in notifs) n.isRead = true;

               
                student.ReviewStatus = "Pending Update";

                _context.SaveChanges();
                return Json(new { success = true });
            }
            return Json(new { success = false });
        }
    }
}