const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth.middleware');
const returnEp = require('../endpoint/return-ep');

/**
 * @openapi
 * /api/return/reason:
 *   get:
 *     tags:
 *       - Return
 *     summary: Get Return Reasons
 *     description: Retrieve all valid reasons/categories for returning an order.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Return reasons retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "Reasons fetched successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/ReturnReason'
 *       401:
 *         description: Unauthorized / Driver authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch reasons / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/reason', auth, returnEp.getReason);

/**
 * @openapi
 * /api/return/submit:
 *   post:
 *     tags:
 *       - Return
 *     summary: Submit Return Order
 *     description: Submit a return request for one or more assigned orders with a specific return reason and driver notes.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - orderIds
 *               - returnReasonId
 *             properties:
 *               orderIds:
 *                 type: array
 *                 description: Array of order database IDs.
 *                 items:
 *                   type: integer
 *                 example: [12]
 *               returnReasonId:
 *                 type: integer
 *                 description: ID of the selected return reason.
 *                 example: 3
 *               note:
 *                 type: string
 *                 description: Optional explanatory note from the driver.
 *                 example: "Items damaged during transit."
 *     responses:
 *       200:
 *         description: Return request submitted successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "Return order submitted successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     processOrdersUpdated:
 *                       type: integer
 *                       example: 1
 *                     driverOrdersUpdated:
 *                       type: integer
 *                       example: 1
 *                     returnOrdersInserted:
 *                       type: integer
 *                       example: 1
 *                     orderIds:
 *                       type: array
 *                       items:
 *                         type: integer
 *                       example: [12]
 *                     invoiceNumbers:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example: ["INV-00123"]
 *                     orderDetails:
 *                       type: array
 *                       items:
 *                         type: object
 *                       example: []
 *       400:
 *         description: Bad Request / Input validation failed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / Token invalid.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Order not found / Driver order not found matching the provided IDs.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Database transaction error or execution failure.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/submit', auth, returnEp.submitReturn);

/**
 * @openapi
 * /api/return/get-driver-return-orders:
 *   get:
 *     tags:
 *       - Return
 *     summary: Get Driver's Return Orders
 *     description: Retrieve all return orders currently assigned to the authenticated driver.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Return orders list.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 data:
 *                   type: object
 *                   properties:
 *                     returnOrders:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: integer
 *                             example: 5
 *                           drvOrderId:
 *                             type: integer
 *                             example: 12
 *                           returnReasonId:
 *                             type: integer
 *                             example: 3
 *                           note:
 *                             type: string
 *                             nullable: true
 *                             example: "Damaged packing"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2026-06-25T15:00:00.000Z"
 *                           invNo:
 *                             type: string
 *                             example: "INV-00123"
 *                           amount:
 *                             type: number
 *                             example: 1200.00
 *                           paymentMethod:
 *                             type: string
 *                             example: "Cash"
 *                           categoryEnglish:
 *                             type: string
 *                             example: "Damaged Items"
 *                     totalReturnOrders:
 *                       type: integer
 *                       example: 1
 *       401:
 *         description: Unauthorized / Driver session invalid.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Database lookup failed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/get-driver-return-orders', auth, returnEp.GetDriverReturnOrders);

/**
 * @openapi
 * /api/return/update-return-received:
 *   post:
 *     tags:
 *       - Return
 *     summary: Update Return to Received
 *     description: Mark returned order(s) as physically received at the warehouse/distribution center.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - invoiceNumbers
 *             properties:
 *               invoiceNumbers:
 *                 type: array
 *                 description: List of order invoice numbers to update.
 *                 items:
 *                   type: string
 *                 example: ["INV-00123"]
 *     responses:
 *       200:
 *         description: Status updated to 'Return Received' successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "Return orders updated to 'Return Received' successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     driverOrdersUpdated:
 *                       type: integer
 *                       example: 1
 *                     processOrdersUpdated:
 *                       type: integer
 *                       example: 1
 *                     invoiceNumbers:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example: ["INV-00123"]
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: "2026-06-26T10:00:00.000Z"
 *       400:
 *         description: Bad Request / Invoice numbers array is empty or missing.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / Invalid token.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden / Driver does not have permission to update these return orders.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Not Found / No return orders found matching the provided invoice numbers.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Database error or status update transaction failed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/update-return-received', auth, returnEp.updateReturnReceived);

/**
 * @openapi
 * /api/return/scan-dcm-generate-otp:
 *   post:
 *     tags:
 *       - Return
 *     summary: Scan DCM QR and Generate Return OTP
 *     description: Scans the Distribution Centre Manager (DCM) QR code and generates a 5-digit verification OTP (valid for 2 minutes). Sends a webhook notification to the Collector API so the DCM is alerted via Socket.IO.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dcmEmpId
 *             properties:
 *               dcmEmpId:
 *                 type: string
 *                 description: Distribution Centre Manager Employee ID obtained from the scanned QR code.
 *                 example: "DCM001"
 *               officerEmpId:
 *                 type: string
 *                 description: Alternative field for DCM Employee ID.
 *                 example: "DCM001"
 *               invoiceNumber:
 *                 type: string
 *                 description: Invoice number of the return order.
 *                 example: "INV-00123"
 *               orderId:
 *                 type: integer
 *                 description: Order database ID (process order ID or driver order ID).
 *                 example: 12
 *     responses:
 *       200:
 *         description: OTP generated successfully and sent to the DCM.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "OTP generated successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     drvOrderId:
 *                       type: integer
 *                       example: 123
 *                     processOrderId:
 *                       type: integer
 *                       example: 456
 *                     invoiceNumber:
 *                       type: string
 *                       example: "INV-00123"
 *                     dcmEmpId:
 *                       type: string
 *                       example: "DCM001"
 *                     officerId:
 *                       type: integer
 *                       example: 10
 *                     officerName:
 *                       type: string
 *                       example: "John Doe"
 *                     otpId:
 *                       type: integer
 *                       example: 789
 *                     otpCode:
 *                       type: integer
 *                       example: 48291
 *                     expiresInSeconds:
 *                       type: integer
 *                       example: 120
 *       400:
 *         description: Bad Request (DCM not active, center mismatch, order already returned, or non-DCM officer).
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "error"
 *                 errorType:
 *                   type: string
 *                   example: "CENTER_MISMATCH"
 *                 message:
 *                   type: string
 *                   example: "This Distribution Centre Manager does not belong to your distribution center."
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Not Found / DCM or Return order not found.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "error"
 *                 errorType:
 *                   type: string
 *                   example: "DCM_NOT_FOUND"
 *                 message:
 *                   type: string
 *                   example: "Distribution Centre Manager not found"
 *       500:
 *         description: Failed to process QR and generate OTP / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/scan-dcm-generate-otp', auth, returnEp.scanDcmGenerateOtp);

/**
 * @openapi
 * /api/return/resend-otp:
 *   post:
 *     tags:
 *       - Return
 *     summary: Resend Return OTP
 *     description: Generates and resends a new 5-digit verification OTP (valid for 2 minutes) for a pending return order to the DCM, and sends a webhook notification to the Collector API.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               drvOrderId:
 *                 type: integer
 *                 description: Driver order ID.
 *                 example: 123
 *               dcmEmpId:
 *                 type: string
 *                 description: Distribution Centre Manager Employee ID.
 *                 example: "DCM001"
 *               invoiceNumber:
 *                 type: string
 *                 description: Invoice number of the return order.
 *                 example: "INV-00123"
 *               orderId:
 *                 type: integer
 *                 description: Process order ID.
 *                 example: 456
 *     responses:
 *       200:
 *         description: New OTP sent successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "New OTP sent successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     drvOrderId:
 *                       type: integer
 *                       example: 123
 *                     invoiceNumber:
 *                       type: string
 *                       example: "INV-00123"
 *                     dcmEmpId:
 *                       type: string
 *                       example: "DCM001"
 *                     officerId:
 *                       type: integer
 *                       example: 10
 *                     otpId:
 *                       type: integer
 *                       example: 790
 *                     otpCode:
 *                       type: integer
 *                       example: 58392
 *                     expiresInSeconds:
 *                       type: integer
 *                       example: 120
 *       400:
 *         description: Bad Request / Order already marked as Return Received.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "error"
 *                 currentStatus:
 *                   type: string
 *                   example: "Return Received"
 *                 message:
 *                   type: string
 *                   example: "This order has already been marked as Return Received"
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Not Found / Return order or officer not found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to resend OTP / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/resend-otp', auth, returnEp.resendReturnOtp);

/**
 * @openapi
 * /api/return/verify-otp-return-received:
 *   post:
 *     tags:
 *       - Return
 *     summary: Verify Return OTP and Mark as Return Received
 *     description: Verifies the 5-digit OTP provided by the Distribution Centre Manager (checking in-memory cache first, then falling back to database). Upon success, updates the order status to 'Return Received' in driverorders and processorders.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - otpCode
 *             properties:
 *               otpCode:
 *                 type: string
 *                 description: The 5-digit verification OTP provided by the DCM.
 *                 example: "48291"
 *               drvOrderId:
 *                 type: integer
 *                 description: Driver order ID.
 *                 example: 123
 *               orderId:
 *                 type: integer
 *                 description: Process order ID.
 *                 example: 456
 *               invoiceNumber:
 *                 type: string
 *                 description: Invoice number of the return order.
 *                 example: "INV-00123"
 *     responses:
 *       200:
 *         description: Order successfully verified and marked as Return Received.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "Order has been successfully returned to the centre."
 *                 data:
 *                   type: object
 *                   properties:
 *                     success:
 *                       type: boolean
 *                       example: true
 *                     drvOrderId:
 *                       type: integer
 *                       example: 123
 *                     processOrderId:
 *                       type: integer
 *                       example: 456
 *                     invoiceNumber:
 *                       type: string
 *                       example: "INV-00123"
 *                     message:
 *                       type: string
 *                       example: "Order : INV-00123 has been successfully returned to the centre."
 *       400:
 *         description: Bad Request (e.g. missing OTP code, expired OTP, incorrect OTP, or already Return Received).
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "error"
 *                 errorType:
 *                   type: string
 *                   example: "INCORRECT"
 *                 currentStatus:
 *                   type: string
 *                   example: "Return Received"
 *                 message:
 *                   type: string
 *                   example: "The OTP is incorrect. Please check and try again."
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Not Found / Return order not found for this driver.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to verify OTP / Database update failure.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/verify-otp-return-received', auth, returnEp.verifyOtpReturnReceived);

module.exports = router;
