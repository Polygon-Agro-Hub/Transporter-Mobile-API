const returnDao = require("../dao/return-dao");
const asyncHandler = require("express-async-handler");
const axios = require("axios");
const {
  submitReturnSchema,
  updateReturnReceivedSchema,
} = require("../validations/return-validation");

/**
 * Notify Collector/Distribution Mobile API over HTTP webhook so it pushes
 * real-time Socket.IO notifications to the DCM's device instantly (Zero polling).
 */
const notifyCollectorReturnOtp = async (result) => {
  if (!result || !result.otpCode) return;
  try {
    const collectorBase = (process.env.COLLECTOR_API_URL || "https://collector-api.polygonagro.com/agro-api/collection-api").replace(/\/+$/, "");
    const { CODINET_TRIGGER_SECRET } = require("../constants/notification-secrets");
    const triggerSecret = CODINET_TRIGGER_SECRET;

    await axios.post(
      `${collectorBase}/api/distribution-manager/notify-return-otp`,
      {
        id: result.otpId,
        officerId: result.officerId,
        dcmEmpId: result.dcmEmpId,
        invNo: result.invoiceNumber,
        otpCode: String(result.otpCode),
        createdAt: new Date().toISOString(),
        isRead: 0,
      },
      {
        headers: {
          "Content-Type": "application/json",
          "x-service-token": triggerSecret,
          Authorization: `Bearer ${triggerSecret}`,
        },
        timeout: 5000,
      }
    );
    console.log(`📢 [Return OTP] Real-time socket notification triggered on Collector API for DCM ${result.dcmEmpId} (OTP: ${result.otpCode})`);
  } catch (err) {
    console.warn("Could not notify Collector API of return OTP:", err.message);
  }
};


// Get All Return Reasons
exports.getReason = asyncHandler(async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      status: "error",
      message: "Unauthorized: User authentication required",
    });
  }

  try {
    const reasons = await returnDao.getReason();

    res.status(200).json({
      status: "success",
      message: "Reasons fetched successfully",
      data: reasons,
    });
  } catch (error) {
    console.error("Error fetching reasons:", error.message);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch reasons. Please try again.",
    });
  }
});

// Submit Return Order
exports.submitReturn = asyncHandler(async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      status: "error",
      message: "Unauthorized: User authentication required",
    });
  }

  // Validate request body using Joi schema
  const { error, value } = submitReturnSchema.validate(req.body, {
    abortEarly: false,
  });

  if (error) {
    const errors = error.details.map((detail) => detail.message);
    return res.status(400).json({
      status: "error",
      message: "Validation failed",
      errors: errors,
    });
  }

  const { orderIds, returnReasonId, note } = value;

  try {
    // Submit the return order
    const result = await returnDao.submitReturn({
      orderIds,
      returnReasonId,
      note: note || null,
      userId: req.user.id,
    });

    res.status(200).json({
      status: "success",
      message: "Return order submitted successfully",
      data: {
        processOrdersUpdated: result.processOrdersUpdated,
        driverOrdersUpdated: result.driverOrdersUpdated,
        returnOrdersInserted: result.returnOrdersInserted,
        orderIds: orderIds,
        invoiceNumbers: result.invoiceNumbers || [],
        orderDetails: result.orderDetails || [],
        creditBalanceUpdateResults: result.creditBalanceUpdateResults || [],
        subscriptionUpdateResults: result.subscriptionUpdateResults || [],
        returnCancelTransactionResults: result.returnCancelTransactionResults || [],
      },
    });
  } catch (error) {
    console.error("Error submitting return order:", error.message);

    // Check for specific error types
    if (error.message.includes("No orders found")) {
      return res.status(404).json({
        status: "error",
        message: "No orders found with the provided IDs",
      });
    }

    if (error.message.includes("No driver orders found")) {
      return res.status(404).json({
        status: "error",
        message: "No driver orders found for the provided order IDs",
      });
    }

    res.status(500).json({
      status: "error",
      message:
        error.message || "Failed to submit return order. Please try again.",
    });
  }
});

// Get Driver's Return Orders
exports.GetDriverReturnOrders = asyncHandler(async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      status: "error",
      message: "Unauthorized: User authentication required",
    });
  }

  const driverId = req.user.id;

  try {
    const returnOrders = await returnDao.getDriverReturnOrdersDAO(driverId);

    res.status(200).json({
      status: "success",
      data: {
        returnOrders,
        totalReturnOrders: returnOrders.length,
      },
    });
  } catch (error) {
    console.error("Error fetching driver return orders:", error);
    res.status(500).json({
      status: "error",
      message: "Failed to fetch return orders",
    });
  }
});

// Update Return Order to Return Received
exports.updateReturnReceived = asyncHandler(async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      status: "error",
      message: "Unauthorized: User authentication required",
    });
  }

  // Validate request body
  const { error, value } = updateReturnReceivedSchema.validate(req.body, {
    abortEarly: false,
  });

  if (error) {
    const errors = error.details.map((detail) => detail.message);
    return res.status(400).json({
      status: "error",
      message: "Validation failed",
      errors: errors,
    });
  }

  const { invoiceNumbers } = value;
  const driverId = req.user.id;

  try {
    // Update the return orders to Return Received status
    const result = await returnDao.updateReturnReceived({
      invoiceNumbers,
      driverId,
    });

    res.status(200).json({
      status: "success",
      message: "Return orders updated to 'Return Received' successfully",
      data: {
        driverOrdersUpdated: result.driverOrdersUpdated,
        processOrdersUpdated: result.processOrdersUpdated,
        invoiceNumbers: invoiceNumbers,
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error(
      "Error updating return orders to Return Received:",
      error.message,
    );

    // Check for specific error types
    if (error.message.includes("No return orders found")) {
      return res.status(404).json({
        status: "error",
        message: "No return orders found with the provided invoice numbers",
      });
    }

    if (error.message.includes("Driver does not have permission")) {
      return res.status(403).json({
        status: "error",
        message: "You do not have permission to update these orders",
      });
    }

    res.status(500).json({
      status: "error",
      message:
        error.message || "Failed to update return orders. Please try again.",
    });
  }
});

// Scan DCM QR and generate OTP
exports.scanDcmGenerateOtp = asyncHandler(async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      status: "error",
      message: "Unauthorized: User authentication required",
    });
  }

  const { orderId, invoiceNumber, dcmEmpId, officerEmpId } = req.body;
  const targetDcmId = dcmEmpId || officerEmpId || "";
  const driverId = req.user.id;

  try {
    const result = await returnDao.scanDcmAndCreateReturnOtp({
      orderId,
      invoiceNumber,
      dcmEmpId: targetDcmId,
      driverId,
    });

    // Notify Collector API via webhook so it pushes socket event to DCM instantly
    await notifyCollectorReturnOtp(result);

    return res.status(200).json({
      status: "success",
      message: "OTP generated successfully",
      data: result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      status: "error",
      currentStatus: error.currentStatus,
      errorType: error.errorType,
      message: error.message || "Failed to process QR and generate OTP",
    });
  }
});

// Resend Return OTP
exports.resendReturnOtp = asyncHandler(async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      status: "error",
      message: "Unauthorized: User authentication required",
    });
  }

  const { drvOrderId, dcmEmpId, orderId, invoiceNumber } = req.body;
  const driverId = req.user.id;

  try {
    const result = await returnDao.resendReturnOtp({
      drvOrderId,
      dcmEmpId,
      driverId,
      orderId,
      invoiceNumber,
    });

    // Notify Collector API via webhook so it pushes socket event to DCM instantly
    await notifyCollectorReturnOtp(result);

    return res.status(200).json({
      status: "success",
      message: "New OTP sent successfully",
      data: result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      status: "error",
      currentStatus: error.currentStatus,
      errorType: error.errorType,
      message: error.message || "Failed to resend OTP",
    });
  }
});

// Verify Return OTP and mark as Return Received
exports.verifyOtpReturnReceived = asyncHandler(async (req, res) => {
  if (!req.user || !req.user.id) {
    return res.status(401).json({
      status: "error",
      message: "Unauthorized: User authentication required",
    });
  }

  const { drvOrderId, orderId, invoiceNumber, otpCode } = req.body;
  const driverId = req.user.id;

  if (!otpCode) {
    return res.status(400).json({
      status: "error",
      message: "Verification code is required",
    });
  }

  try {
    const result = await returnDao.verifyOtpReturnReceived({
      drvOrderId,
      orderId,
      invoiceNumber,
      otpCode,
      driverId,
    });

    return res.status(200).json({
      status: "success",
      message: "Order has been successfully returned to the centre.",
      data: result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      status: "error",
      currentStatus: error.currentStatus,
      errorType: error.errorType || "ERROR",
      message: error.message || "Failed to verify OTP",
    });
  }
});
