using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace MonitoringSystem.Models
{
    public class Schedule
    {
        [Key]
        public int SchedId { get; set; }
        public int BusID { get; set; }

        public string ScheduleDescription { get; set; }
        public DateTime Date { get; set; }
        public string Time { get; set; }
        public string Status { get; set; } = "Pending";

        [ForeignKey("BusID")]
        public virtual Bus? Bus { get; set; }
    }
}
