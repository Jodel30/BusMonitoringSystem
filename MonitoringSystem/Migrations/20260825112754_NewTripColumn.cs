using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MonitoringSystem.Migrations
{
    /// <inheritdoc />
    public partial class NewTripColumn : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "BusID",
                table: "Trips",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Trips_BusID",
                table: "Trips",
                column: "BusID");

            migrationBuilder.AddForeignKey(
                name: "FK_Trips_Buses_BusID",
                table: "Trips",
                column: "BusID",
                principalTable: "Buses",
                principalColumn: "BusId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Trips_Buses_BusID",
                table: "Trips");

            migrationBuilder.DropIndex(
                name: "IX_Trips_BusID",
                table: "Trips");

            migrationBuilder.DropColumn(
                name: "BusID",
                table: "Trips");
        }
    }
}
