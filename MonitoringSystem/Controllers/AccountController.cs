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
           
            var dbAccount = _context.Users.FirstOrDefault(u => u.Username == username);

            
            if (dbAccount != null)
            {
                
                if (!dbAccount.isActive)
                {
                    ViewBag.Error = "Access Denied: Your account has been deactivated. Please contact the administrator.";
                    return View();
                }

                
                bool isPasswordCorrect = BCrypt.Net.BCrypt.Verify(password, dbAccount.Password);

                if (isPasswordCorrect)
                {
                    CurrentUser = dbAccount;

                    // SAVE LOGIN LOG
                    _context.ActivityLogs.Add(new ActivityLog
                    {
                        UserID = dbAccount.UserID,
                        User = dbAccount.FullName,
                        Role = dbAccount.Role.ToUpper(),
                        Action = "Login Successful",
                        LogDate = DateTime.Today,
                        LogTime = DateTime.Now.TimeOfDay
                    });
                    _context.SaveChanges();

                    // REDIRECTS
                    if (dbAccount.Role == "lgu") return RedirectToAction("Index", "LguDashboard");
                    if (dbAccount.Role == "school") return RedirectToAction("SchoolAdmin", "SchoolDashboard");
                    if (dbAccount.Role == "driver") return RedirectToAction("Driver", "DriverDashboard");
                }
            }

            
            ViewBag.Error = "Invalid username or password. Please try again.";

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