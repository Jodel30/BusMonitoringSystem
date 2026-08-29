using System.ComponentModel.DataAnnotations;

namespace MonitoringSystem.Models
{
    public class Driver
    {
        [Key]
        public int DriverId { get; set; }
        public string Fname { get; set; }
        public string? MName { get; set; }
        public string LName { get; set; }
        public string ContactNumber { get; set; }
        public string Address { get; set; }

        public string FullName => $"{Fname} {LName}";
    }
}
