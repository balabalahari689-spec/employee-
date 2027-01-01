// Helper to pad single-digit numbers with a leading zero (e.g. 5 -> "05")
function padTwoDigits(number) {
  return String(number).padStart(2, "0");
}

// Get today's local calendar date as "YYYY-MM-DD"
function getLocalDateString(dateObj) {
  const date = dateObj || new Date();
  const year = date.getFullYear();
  const month = padTwoDigits(date.getMonth() + 1);
  const day = padTwoDigits(date.getDate());
  return `${year}-${month}-${day}`;
}

// Convert a "YYYY-MM-DD" string (or today's local date) into UTC midnight Date
// so it matches MongoDB Atlas records like 2026-12-31T00:00:00.000Z without timezone drift
function toAttendanceDateObject(dateStr) {
  const text = dateStr || getLocalDateString();
  const parts = String(text).slice(0, 10).split("-");
  if (parts.length !== 3) {
    return null;
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return new Date(Date.UTC(year, month, day));
}

// Format a Date or String attendanceDate consistently as "YYYY-MM-DD"
function formatAttendanceDate(value) {
  if (!value) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

// Get current time in HH:MM AM/PM format (matches Atlas style e.g. "09:05 AM")
function getLocalTimeString(dateObj) {
  const date = dateObj || new Date();
  let hours = date.getHours();
  const minutes = padTwoDigits(date.getMinutes());
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${padTwoDigits(hours)}:${minutes} ${ampm}`;
}

// Calculate attendance statistics from a list of attendance records
function calculateAttendanceStats(records) {
  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;

  for (let i = 0; i < records.length; i++) {
    const status = records[i].status;
    if (status === "Present") {
      presentDays++;
    } else if (status === "Absent") {
      absentDays++;
    } else if (status === "Leave") {
      leaveDays++;
    }
  }

  // Applicable working days = Present + Absent (Leave days are excluded from denominator)
  const totalWorkingDays = presentDays + absentDays;
  let attendancePercentage = 0;

  if (totalWorkingDays > 0) {
    attendancePercentage = Number(((presentDays / totalWorkingDays) * 100).toFixed(2));
  }

  return {
    totalRecords: records.length,
    presentDays: presentDays,
    absentDays: absentDays,
    leaveDays: leaveDays,
    totalWorkingDays: totalWorkingDays,
    attendancePercentage: attendancePercentage
  };
}

module.exports = {
  getLocalDateString: getLocalDateString,
  toAttendanceDateObject: toAttendanceDateObject,
  formatAttendanceDate: formatAttendanceDate,
  getLocalTimeString: getLocalTimeString,
  calculateAttendanceStats: calculateAttendanceStats
};
