using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MonitoringSystem.Data;
using MonitoringSystem.Models;
using BCrypt.Net;
using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.AspNetCore.Authorization;

namespace MonitoringSystem.Controllers
{
  [Authorize]
    public class LguDashboardController : Controller
    {
        private readonly ApplicationDbContext _context;

        public LguDashboardController(ApplicationDbContext context)
        {
            _context = context;
        }

        public IActionResult Index()
        {
            var students = _context.Students.ToList();
            var allActivities = _context.TransportActivities.ToList();
            var today = DateTime.Now;

            foreach (var s in students)
            {
                
                int tripCount = allActivities.Count(act => act.StudentID == s.StudentID);
                s.WeeklyTripCount = tripCount;

               
                if (tripCount > 3)
                {
                    var activeLowUsageAlerts = _context.Notifications.Where(n =>
                        n.StudentID == s.StudentID &&
                        n.NotificationType == "Low Usage" &&
                        !n.isRead).ToList();

                    foreach (var alert in activeLowUsageAlerts)
                    {
                        alert.isRead = true; 
                    }
                }
               
                else if (today.DayOfWeek == DayOfWeek.Friday && s.Status == "Active" && !s.LowUsageAlertResolved)
                {
                    s.IsLowUsage = true;
                    CreateNotificationIfNotExists(s.StudentID, "Low Usage");
                }

               
                if (s.IsLongAbsence)
                {
                    CreateNotificationIfNotExists(s.StudentID, "Long Absence");
                }

              
                if (s.NeedsNewQR)
                {
                    CreateNotificationIfNotExists(s.StudentID, "Manual Entry Alert");
                }
            }
            _context.SaveChanges();

            
            var lguNotifs = _context.Notifications
        .Where(n => !n.isRead && (n.NotificationType == "Low Usage" || n.NotificationType == "Long Absence"))
        .ToList();

            foreach (var s in students)
            {
                s.IsLowUsage = lguNotifs.Any(n => n.StudentID == s.StudentID && n.NotificationType == "Low Usage");
            }

            // 6. Prepare ViewModel
            var viewModel = new LguDashboardViewModel
            {
                Students = students,


                TripLogs = _context.Trips
                .Include(t => t.Bus)          
                .ThenInclude(b => b.Driver)   
                .OrderByDescending(t => t.TripID)
                .ToList(),

                Accounts = _context.Users.ToList(),

                ActivityLogs = _context.ActivityLogs
                     .OrderByDescending(l => l.LogDate)
                     .ThenByDescending(l => l.LogTime)
                     .ToList(),

                Notifications = lguNotifs,
                DriversList = _context.Drivers.ToList(),
                BusesList = _context.Buses.ToList(),

                SchedulesList = _context.Schedules
                     .Include(s => s.Bus)
                     .OrderByDescending(s => s.Date)
                     .ToList()
            };

            int lowCount = lguNotifs.Count(n => n.NotificationType == "Low Usage");
            int absCount = lguNotifs.Count(n => n.NotificationType == "Long Absence");

            // Second, calculate how many active BOXES will show up in the modal
            int categoryCount = 0;
            if (lowCount > 0) categoryCount++;
            if (absCount > 0) categoryCount++;

            ViewBag.TotalAlerts = categoryCount;
            ViewBag.LowUsageCount = lowCount;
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
        public IActionResult MarkNotificationAsRead(int id)
        {
            var notif = _context.Notifications.Find(id);
            if (notif != null)
            {
                notif.isRead = true;
                _context.SaveChanges();
                return Json(new { success = true });
            }
            return Json(new { success = false });
        }

        [HttpPost]
        public IActionResult ResolveLowUsageAlert(string lrn)
        {
            //  Find the student
            var student = _context.Students.FirstOrDefault(s => s.StudentLRN == lrn);

            if (student != null)
            {
                // Set a flag so they don't trigger the "Low Usage" logic again immediately
                student.LowUsageAlertResolved = true;

                // Find and mark the specific database notification as READ
                var relatedNotifs = _context.Notifications.Where(n =>
                    n.StudentID == student.StudentID &&
                    n.NotificationType == "Low Usage" &&
                    !n.isRead).ToList();

                foreach (var notif in relatedNotifs)
                {
                    notif.isRead = true;
                }

                _context.SaveChanges();
                return Json(new { success = true });
            }

            return Json(new { success = false });
        }

        [HttpPost]
        public IActionResult RegisterAccount(SystemAccount model)
        {
            if (model != null)
            {
                
                if (model.Password.Length < 8)
                {
                    TempData["RegError"] = "Security Error: Password must be at least 8 characters long.";
                    return Redirect(Url.Action("Index") + "#user");
                }

                
                var hasNumber = new System.Text.RegularExpressions.Regex(@"[0-9]+");
                var hasUpperChar = new System.Text.RegularExpressions.Regex(@"[A-Z]+");
                var hasLowerChar = new System.Text.RegularExpressions.Regex(@"[a-z]+");

                if (!hasNumber.IsMatch(model.Password) || !hasUpperChar.IsMatch(model.Password) || !hasLowerChar.IsMatch(model.Password))
                {
                    TempData["RegError"] = "Security Error: Password must contain an Uppercase letter, a Lowercase letter, and a Number.";
                    return Redirect(Url.Action("Index") + "#user");
                }

               
                model.Password = BCrypt.Net.BCrypt.HashPassword(model.Password);

                _context.Users.Add(model);
                _context.SaveChanges();

                TempData["RegSuccess"] = "Account for " + model.FirstName + " created successfully!";
                return Redirect(Url.Action("Index") + "#user");
            }

            return RedirectToAction("Index");
        }

        [HttpPost]
        public IActionResult UpdateAccountCredentials(string OriginalUsername, string NewUsername, string NewPassword, bool isActive)
        {
            var account = _context.Users.FirstOrDefault(u => u.Username == OriginalUsername);
            if (account != null)
            {
                account.Username = NewUsername;
                account.isActive = isActive;
                if (!string.IsNullOrWhiteSpace(NewPassword))
                {
                    bool isStrong = System.Text.RegularExpressions.Regex.IsMatch(NewPassword, @"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$");

                    if (!isStrong)
                    {
                        TempData["UpdateError"] = "New password does not meet security requirements.";
                        return Redirect(Url.Action("Index") + "#user");
                    }

                    account.Password = BCrypt.Net.BCrypt.HashPassword(NewPassword);
                }
                _context.SaveChanges();
                TempData["UpdateSuccess"] = "Credentials updated successfully.";
            }
            return Redirect(Url.Action("Index") + "#user");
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
        public IActionResult RegisterDriver(Driver model)
        {
            if (ModelState.IsValid)
            {
                _context.Drivers.Add(model);
                _context.SaveChanges();

                
                return Redirect(Url.Action("Index") + "#bus-fleet");
            }
            return RedirectToAction("Index");
        }

       
        [HttpGet]
        public IActionResult GetDriverList()
        {
            var drivers = _context.Drivers.ToList();
            return Json(new { success = true, data = drivers });
        }

        [HttpPost]
        public IActionResult RegisterBus(Bus model)
        {
            if (model != null)
            {
                _context.Buses.Add(model);
                _context.SaveChanges();
            }
            return Redirect(Url.Action("Index") + "#bus-fleet");
        }
        [HttpGet]
        public IActionResult GetBusList()
        {
            
            var buses = _context.Buses
                .Select(b => new {
                    busId = b.BusId,
                    busNumber = b.BusNumber,
                    plateNumber = b.PlateNumber,
                    capacity = b.Capacity,
                    driverName = _context.Drivers
                                    .Where(d => d.DriverId == b.DriverId)
                                    .Select(d => d.Fname + " " + d.LName)
                                    .FirstOrDefault() ?? "Unassigned"
                }).ToList();

            return Json(new { success = true, data = buses });
        }

        [HttpPost]
        public IActionResult RegisterSchedule(Schedule model)
        {
            if (model != null)
            {
                
                if (!string.IsNullOrEmpty(model.Time))
                {
                    DateTime tempTime = DateTime.Parse(model.Time);
                    model.Time = tempTime.ToString("hh:mm tt");
                }

                _context.Schedules.Add(model);
                _context.SaveChanges();
            }
            return Redirect(Url.Action("Index") + "#bus-fleet");
        }
        [HttpPost]
        public IActionResult FinishSchedule(int id)
        {
            // Search for SchedId matching the 'id' passed from JS
            var schedule = _context.Schedules.FirstOrDefault(s => s.SchedId == id);

            if (schedule != null)
            {
                schedule.Status = "Completed";
                _context.SaveChanges();
                return Json(new { success = true });
            }
            return Json(new { success = false });
        }
        [HttpPost]
        public IActionResult UpdateSchedule(Schedule updatedData)
        {
            var existing = _context.Schedules.FirstOrDefault(s => s.SchedId == updatedData.SchedId);

            if (existing != null)
            {
                existing.Date = updatedData.Date;
                existing.BusID = updatedData.BusID;
                existing.ScheduleDescription = updatedData.ScheduleDescription;
                existing.Status = updatedData.Status;

               
                if (!string.IsNullOrEmpty(updatedData.Time))
                {
                    DateTime tempTime = DateTime.Parse(updatedData.Time);
                    existing.Time = tempTime.ToString("hh:mm tt");
                }

                _context.SaveChanges();
            }
            return Redirect(Url.Action("Index") + "#bus-fleet");
        }
        [HttpPost]
        public IActionResult UpdateBus(Bus updatedData)
        {
            var existingBus = _context.Buses.FirstOrDefault(b => b.BusId == updatedData.BusId);

            if (existingBus != null)
            {
                existingBus.BusNumber = updatedData.BusNumber;
                existingBus.PlateNumber = updatedData.PlateNumber;
                existingBus.Capacity = updatedData.Capacity;
                existingBus.DriverId = updatedData.DriverId;

                _context.SaveChanges();
            }

            return Redirect(Url.Action("Index") + "#bus-fleet");
        }
        [HttpPost]
        public IActionResult UpdateDriver(Driver updatedData)
        {
            var existingDriver = _context.Drivers.FirstOrDefault(d => d.DriverId == updatedData.DriverId);

            if (existingDriver != null)
            {
                existingDriver.Fname = updatedData.Fname;
                existingDriver.MName = updatedData.MName;
                existingDriver.LName = updatedData.LName;
                existingDriver.ContactNumber = updatedData.ContactNumber;
                existingDriver.Address = updatedData.Address;

                _context.SaveChanges();
            }

            return Redirect(Url.Action("Index") + "#bus-fleet");
        }
        [HttpPost]
        public IActionResult DeleteSchedule(int id)
        {
            
            var schedule = _context.Schedules.FirstOrDefault(s => s.SchedId == id);

            if (schedule != null)
            {
                _context.Schedules.Remove(schedule);
                _context.SaveChanges();
            }

           
            return Redirect(Url.Action("Index") + "#bus-fleet");
        }
        [HttpPost]
        public IActionResult DeleteBus(int id)
        {
            var bus = _context.Buses.Find(id);
            if (bus != null)
            {
                _context.Buses.Remove(bus);
                _context.SaveChanges();
            }
            return Redirect(Url.Action("Index") + "#bus-fleet");
        }

        [HttpPost]
        public IActionResult DeleteDriver(int id)
        {
            var driver = _context.Drivers.Find(id);
            if (driver != null)
            {
                
                var assignedBuses = _context.Buses.Where(b => b.DriverId == id).ToList();
                foreach (var b in assignedBuses) { b.DriverId = null; }

                _context.Drivers.Remove(driver);
                _context.SaveChanges();
            }
            return Redirect(Url.Action("Index") + "#bus-fleet");
        }
    }
}