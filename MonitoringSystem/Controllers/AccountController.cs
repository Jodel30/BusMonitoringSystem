using Microsoft.AspNetCore.Mvc;
using MonitoringSystem.Models;
using MonitoringSystem.Data;
using System.Linq;
using System;

namespace MonitoringSystem.Controllers
{
    public class AccountController : Controller
    {
        private readonly ApplicationDbContext _context;

        public AccountController(ApplicationDbContext context)
        {
            _context = context;
        }

        public static SystemAccount CurrentUser { get; set; }

        [HttpGet]
        public IActionResult Login()
        {
            return View();
        }

        [HttpPost]
        public IActionResult Login(string username, string password, bool rememberMe)
        {
            SystemAccount user = null;
            bool usernameFound = false;

            // 1. CHECK HARDCODED ACCOUNTS
            if (username == "Admin" || username == "BusAide" || username == "PNHS")
            {
                usernameFound = true;
                if (password == "1234")
                {
                    
                    if (username == "Admin") user = new SystemAccount { UserID = -1, FirstName = "Admin", LastName = "Chief", Role = "lgu", Username = "Admin", isActive = true };
                    else if (username == "BusAide") user = new SystemAccount { UserID = -2, FirstName = "Ricardo", LastName = "Dalisay", Role = "driver", Username = "BusAide", isActive = true };
                    else user = new SystemAccount { UserID = -3, FirstName = "Patao High", LastName = "Admin", Role = "school", Username = "PNHS", isActive = true };
                }
            }
            else
            {
                // 2. CHECK DYNAMIC ACCOUNTS FROM THE 'Users' TABLE
                var dbAccount = _context.Users.FirstOrDefault(u => u.Username == username);
                if (dbAccount != null)
                {
                    usernameFound = true;
                    if (dbAccount.Password == password)
                    {
                        user = dbAccount;
                    }
                }
            }

            // 3. IF LOGIN DATA IS CORRECT, CHECK STATUS
            if (user != null)
            {
                // --- THE FIX: BLOCK INACTIVE USERS ---
                if (!user.isActive)
                {
                    ViewBag.Error = "Access Denied: Your account has been deactivated. Please contact the administrator.";
                    return View();
                }

                CurrentUser = user;

                // SAVE LOGIN LOG
                _context.ActivityLogs.Add(new ActivityLog
                {
                    UserID = user.UserID,
                    User = user.FullName,
                    Role = user.Role.ToUpper(),
                    Action = "Login Successful",
                    LogDate = DateTime.Today,
                    LogTime = DateTime.Now.TimeOfDay
                });

                _context.SaveChanges();

                if (user.Role == "lgu") return RedirectToAction("Index", "LguDashboard");
                if (user.Role == "school") return RedirectToAction("SchoolAdmin", "SchoolDashboard");
                if (user.Role == "driver") return RedirectToAction("Driver", "DriverDashboard");
            }

            // 4. ERROR HANDLING
            if (!usernameFound)
            {
                ViewBag.Error = "The username entered does not match our records.";
            }
            else
            {
                ViewBag.Error = "The password you entered is incorrect. Please try again.";
            }

            return View();
        }
        [HttpGet]
        public IActionResult GetMyProfile()
        {
            if (CurrentUser == null) return Json(new { success = false });

            return Json(new
            {
                success = true,
                name = CurrentUser.FullName,
                username = CurrentUser.Username,
                role = CurrentUser.Role.ToUpper(),
                contact = CurrentUser.ContactNum ?? "N/A",
                address = "Registered Office",
                email = "system@stms.gov.ph"
            });
        }
    }
}