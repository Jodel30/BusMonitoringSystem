using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
namespace MonitoringSystem.Models
{
    public class Trip
    {
        [Key]
        public int TripID { get; set; }

        public string DriverNameAtTimeOfTrip { get; set; }
        public string BusNumberAtTimeOfTrip { get; set; }
        public string BusAideNameAtTimeOfTrip { get; set; }

        public int? UserID { get; set; } // Foreign Key
        public string? TripSchedule { get; set; } // AM or PM
        public string? StartTime { get; set; }
        public string? EndTime { get; set; }
        public int TotalBoarded { get; set; }
        public string? Status { get; set; }
        public string? Date { get; set; } 
        public string? DriverName { get; set; }

       
        public int? BusID { get; set; }

       
        [ForeignKey("BusID")]
        public virtual Bus? Bus { get; set; }
    }
}
