using Microsoft.AspNetCore.Mvc;
using MonitoringSystem.Models;
using MonitoringSystem.Data;
using System.Linq;
using System;
using Microsoft.AspNetCore.Authentication;
using System.Security.Claims; 
using Microsoft.AspNetCore.Authentication.Cookies; 
using System.Collections.Generic; 
using System.Threading.Tasks; 

namespace MonitoringSystem.Controllers
{
    public class AccountController : Controller
    {
        private readonly ApplicationDbContext _context;

        public AccountController(ApplicationDbContext context)
        {
            _context = context;
        }

        public static SystemAccount? CurrentUser { get; set; }

        [HttpGet]
        public IActionResult Login()
        {
            return View();
        }

        [HttpPost]
        public async Task<IActionResult> Login(string username, string password, bool rememberMe)
        {
            var dbAccount = _context.Users.FirstOrDefault(u => u.Username == username);

            if (dbAccount != null)
            {
                // Check if account is locked
                if (dbAccount.LockoutEndTime.HasValue && dbAccount.LockoutEndTime.Value > DateTime.Now)
                {
                    ViewBag.Error = "Too many failed attempts. Please try again in 5 minutes.";
                    return View();
                }

                if (!dbAccount.isActive)
                {
                    ViewBag.Error = "Access Denied: Your account has been deactivated.";
                    return View();
                }

                bool isPasswordCorrect = BCrypt.Net.BCrypt.Verify(password, dbAccount.Password);

                if (isPasswordCorrect)
                {
                    dbAccount.FailedLoginAttempts = 0;
                    dbAccount.LockoutEndTime = null;

                    CurrentUser = dbAccount;

                    // Create Security Cookie
                    var claims = new List<Claim> {
                new Claim(ClaimTypes.Name, dbAccount.Username),
                new Claim(ClaimTypes.Role, dbAccount.Role)
            };

                    var claimsIdentity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);

                    // --- FIX: Add AuthenticationProperties to persist the cookie ---
                    var authProperties = new AuthenticationProperties
                    {
                        IsPersistent = true, // Keeps user logged in across browser sessions
                        ExpiresUtc = DateTime.UtcNow.AddDays(7) // Cookie valid for 7 days
                    };

                    await HttpContext.SignInAsync(
                        CookieAuthenticationDefaults.AuthenticationScheme,
                        new ClaimsPrincipal(claimsIdentity),
                        authProperties); // Pass authProperties here

                    // SAVE LOGIN LOG
                    _context.ActivityLogs.Add(new ActivityLog
                    {
                        UserID = dbAccount.UserID,
                        User = dbAccount.FullName ?? "N/A",
                        Role = (dbAccount.Role ?? "USER").ToUpper(),
                        Action = "Login Successful",
                        LogDate = DateTime.Today,
                        LogTime = DateTime.Now.TimeOfDay
                    });
                    _context.SaveChanges();

                    if (dbAccount.Role == "lgu") return RedirectToAction("Index", "LguDashboard");
                    if (dbAccount.Role == "school") return RedirectToAction("SchoolAdmin", "SchoolDashboard");
                    if (dbAccount.Role == "driver") return RedirectToAction("Driver", "DriverDashboard");
                }
                else
                {
                    dbAccount.FailedLoginAttempts++;
                    if (dbAccount.FailedLoginAttempts >= 5)
                    {
                        dbAccount.LockoutEndTime = DateTime.Now.AddMinutes(5);
                        ViewBag.Error = "Too many failed attempts. Account locked for 5 minutes.";
                    }
                    else
                    {
                        ViewBag.Error = $"Invalid username or password. {5 - dbAccount.FailedLoginAttempts} attempts remaining.";
                    }
                    _context.SaveChanges();
                }
            }
            else
            {
                ViewBag.Error = "Invalid username or password. Please try again.";
            }

            return View();
        }

        [HttpGet]
        public async Task<IActionResult> Logout()
        {
            // 1. Destroy the Identity (The Cookie)
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

            // 2. Clear the static user (Optional but good for cleanup)
            CurrentUser = null;

            // 3. FORCE the browser to delete the session from its memory
            Response.Headers["Cache-Control"] = "no-cache, no-store, must-revalidate";
            Response.Headers["Pragma"] = "no-cache";
            Response.Headers["Expires"] = "0";

            return RedirectToAction("Login", "Account");
        }

        [HttpGet]
        public IActionResult GetMyProfile()
        {
        
            var username = User.Identity?.Name;

            if (string.IsNullOrEmpty(username))
                return Json(new { success = false });

        
            var user = _context.Users.FirstOrDefault(u => u.Username == username);

            if (user == null)
                return Json(new { success = false });


            return Json(new
            {
                success = true,
                name = user.FullName ?? "N/A",
                username = user.Username,
                role = user.Role?.ToUpper() ?? "USER",
                contact = user.ContactNum ?? "N/A"
            });
        }
    }
}