namespace MonitoringSystem.Models
{
    public class SchoolAdminViewModel
    {
        public List<Student> Students { get; set; }
        public List<Trip> TripLogs { get; set; }
        public List<Notification> Notifications { get; set; }
        public int UpdateCount { get; internal set; }
    }
}
