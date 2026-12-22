// Centralized error handling middleware
const errorHandler = (err, req, res, next) => {
  if (
    err.name === "MulterError" ||
    (err.message && err.message.includes("supported")) ||
    (err.message && err.message.includes("allowed"))
  ) {
    let msg = err.message;
    if (err.code === "LIMIT_FILE_SIZE") {
      msg = "Image file size exceeds the 10MB limit.";
    }
    return res.status(400).json({
      status: "error",
      message: msg,
    });
  }

  console.error("Unhandled server error:", err.stack);
  res.status(500).json({
    status: "error",
    message: err.message || "Internal server error",
  });
};

module.exports = errorHandler;
