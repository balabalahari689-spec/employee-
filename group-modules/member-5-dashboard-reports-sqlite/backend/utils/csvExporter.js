const fs = require("fs");
const path = require("path");
const { Readable, Transform } = require("stream");

// Safely wrap a value for CSV output (handles commas, quotes, and newlines)
function escapeCsvValue(value) {
  if (value === null || value === undefined) {
    return "";
  }
  const text = String(value);
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

// Create a Transform stream that converts attendance objects into CSV line Buffers
function createAttendanceCsvTransform() {
  let headerWritten = false;

  return new Transform({
    writableObjectMode: true,
    transform: function (record, encoding, callback) {
      try {
        let output = "";

        // Write CSV column headers before the first data row
        if (!headerWritten) {
          output += "Employee Code,Employee Name,Department,Date,Check-In Time,Status,Remarks\n";
          headerWritten = true;
        }

        const employee = record.employeeId || {};
        const rowValues = [
          escapeCsvValue(employee.employeeCode || "N/A"),
          escapeCsvValue(employee.fullName || "N/A"),
          escapeCsvValue(employee.department || "N/A"),
          escapeCsvValue(record.attendanceDate || ""),
          escapeCsvValue(record.checkInTime || ""),
          escapeCsvValue(record.status || ""),
          escapeCsvValue(record.remarks || "")
        ];

        output += rowValues.join(",") + "\n";

        // Convert the CSV text row into a UTF-8 Buffer before pushing downstream
        const rowBuffer = Buffer.from(output, "utf8");
        callback(null, rowBuffer);
      } catch (error) {
        callback(error);
      }
    },
    flush: function (callback) {
      // If there were zero records, still output the CSV header row
      if (!headerWritten) {
        const headerBuffer = Buffer.from(
          "Employee Code,Employee Name,Department,Date,Check-In Time,Status,Remarks\n",
          "utf8"
        );
        this.push(headerBuffer);
      }
      callback();
    }
  });
}

// Stream attendance records directly to an HTTP response Writable stream
function streamAttendanceCsvToResponse(records, res, filename) {
  const safeFilename = filename || "attendance-report.csv";

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);

  // Readable stream emits one attendance document at a time
  const readableStream = Readable.from(records, { objectMode: true });

  // Transform stream converts each document into a CSV line Buffer
  const transformStream = createAttendanceCsvTransform();

  // Handle stream errors cleanly
  readableStream.on("error", function (error) {
    console.error("[CSV Stream] Read error:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: "Error reading attendance stream" });
    } else {
      res.end();
    }
  });

  transformStream.on("error", function (error) {
    console.error("[CSV Stream] Transform error:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: "Error transforming attendance CSV" });
    } else {
      res.end();
    }
  });

  // Pipe: Readable -> Transform -> HTTP Response (Writable)
  readableStream.pipe(transformStream).pipe(res);
}

// Save a CSV file to disk using Readable -> Transform -> fs.createWriteStream
function saveAttendanceCsvToFile(records, outputFilePath) {
  return new Promise(function (resolve, reject) {
    const dir = path.dirname(outputFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const readableStream = Readable.from(records, { objectMode: true });
    const transformStream = createAttendanceCsvTransform();
    const writableStream = fs.createWriteStream(outputFilePath, { encoding: "utf8" });

    readableStream.on("error", reject);
    transformStream.on("error", reject);
    writableStream.on("error", reject);
    writableStream.on("finish", function () {
      resolve(outputFilePath);
    });

    readableStream.pipe(transformStream).pipe(writableStream);
  });
}

module.exports = {
  escapeCsvValue: escapeCsvValue,
  createAttendanceCsvTransform: createAttendanceCsvTransform,
  streamAttendanceCsvToResponse: streamAttendanceCsvToResponse,
  saveAttendanceCsvToFile: saveAttendanceCsvToFile
};
