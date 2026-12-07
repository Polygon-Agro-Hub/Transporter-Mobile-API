const express = require("express");
const router = express.Router();
const loadEp = require("../endpoint/load-ep");
const auth = require("../middlewares/auth.middleware");

/**
 * @openapi
 * /api/load/get-driver-loads-count:
 *   get:
 *     tags:
 *       - Load
 *     summary: Get Driver Loads Count
 *     description: Retrieve the count of total, pending (To Do), and completed (delivered) transport loads assigned to the authenticated driver (filtered by conformDriverId).
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Loads count fetched successfully.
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
 *                   example: "Loads count fetched successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalLoads:
 *                       type: integer
 *                       example: 5
 *                     todoLoads:
 *                       type: integer
 *                       example: 2
 *                     todoLoadsCount:
 *                       type: integer
 *                       example: 2
 *                     todoCount:
 *                       type: integer
 *                       example: 2
 *                     completedLoads:
 *                       type: integer
 *                       example: 3
 *                     deliveredLoads:
 *                       type: integer
 *                       example: 3
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch loads count / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get("/get-driver-loads-count", auth, loadEp.getDriverLoadsCount);

/**
 * @openapi
 * /api/load/get-driver-loads:
 *   get:
 *     tags:
 *       - Load
 *     summary: Get Driver Loads List
 *     description: Retrieve transport loads assigned to the authenticated driver (filtered by conformDriverId), with optional filtering by status ('todo', 'delivered', or 'all').
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: ["all", "todo", "delivered"]
 *           default: "all"
 *         description: Filter loads by delivery status.
 *         example: "todo"
 *     responses:
 *       200:
 *         description: Driver loads fetched successfully.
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
 *                   example: "Driver loads fetched successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     allLoads:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             example: "#01"
 *                           loadId:
 *                             type: integer
 *                             example: 14
 *                           loadCode:
 *                             type: string
 *                             example: "TR-2026-0014"
 *                           destination:
 *                             type: string
 *                             example: "Colombo Distribution Centre"
 *                           destinationCity:
 *                             type: string
 *                             example: "Colombo"
 *                           sourceCenter:
 *                             type: string
 *                             example: "Dambulla Collection Centre"
 *                           status:
 *                             type: string
 *                             enum: ["todo", "delivered"]
 *                             example: "todo"
 *                           journeyStatus:
 *                             type: string
 *                             enum: ["Pending", "Start", "End"]
 *                             example: "Pending"
 *                           totalWeightKg:
 *                             type: number
 *                             example: 450.5
 *                           totalCrates:
 *                             type: integer
 *                             example: 25
 *                           totalItemsCount:
 *                             type: integer
 *                             example: 4
 *                           unloadTime:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *                             example: null
 *                           unloadOfficerId:
 *                             type: integer
 *                             nullable: true
 *                             example: null
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2026-12-07T06:30:00.000Z"
 *                           recomandation:
 *                             type: string
 *                             nullable: true
 *                             example: "Handle crates with care"
 *                     todoLoads:
 *                       type: array
 *                       items:
 *                         type: object
 *                     deliveredLoads:
 *                       type: array
 *                       items:
 *                         type: object
 *                     todoCount:
 *                       type: integer
 *                       example: 2
 *                     deliveredCount:
 *                       type: integer
 *                       example: 3
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch driver loads / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get("/get-driver-loads", auth, loadEp.getDriverLoads);

/**
 * @openapi
 * /api/load/validate-load-qr:
 *   post:
 *     tags:
 *       - Load
 *     summary: Validate Load QR Code
 *     description: Validates whether a scanned load QR code exists and is eligible to be claimed by the authenticated driver before navigating to the load summary screen (does not assign yet).
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               transferCode:
 *                 type: string
 *                 description: Unique transfer code from the scanned QR (or provide loadCode).
 *                 example: "TR-2026-0014"
 *               loadCode:
 *                 type: string
 *                 description: Alternative field for transfer code or numeric load ID.
 *                 example: "TR-2026-0014"
 *     responses:
 *       200:
 *         description: Load QR is valid and eligible for assignment.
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
 *                   example: "Load QR is valid"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 14
 *                     transferCode:
 *                       type: string
 *                       example: "TR-2026-0014"
 *                     driverId:
 *                       type: integer
 *                       nullable: true
 *                       example: 12
 *                     conformDriverId:
 *                       type: integer
 *                       nullable: true
 *                       example: null
 *                     isValid:
 *                       type: boolean
 *                       example: true
 *       400:
 *         description: Bad Request (Missing transfer code, load already assigned to you or another driver, or already delivered).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Invalid Load QR Code / Load not found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to validate load QR / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/validate-load-qr", auth, loadEp.validateLoadQR);

/**
 * @openapi
 * /api/load/scan-qr:
 *   post:
 *     tags:
 *       - Load
 *     summary: Scan QR and Assign Load
 *     description: Scans a transport load QR code, validates driver eligibility, and assigns the load to the authenticated driver's To Do list by updating conformDriverId.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               transferCode:
 *                 type: string
 *                 description: Unique transfer code from the scanned QR (or provide loadCode).
 *                 example: "TR-2026-0014"
 *               loadCode:
 *                 type: string
 *                 description: Alternative field for transfer code or numeric load ID.
 *                 example: "TR-2026-0014"
 *     responses:
 *       200:
 *         description: Load scanned and assigned successfully.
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
 *                   example: "Load scanned and assigned successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 14
 *                     transferCode:
 *                       type: string
 *                       example: "TR-2026-0014"
 *                     driverId:
 *                       type: integer
 *                       nullable: true
 *                       example: 12
 *                     conformDriverId:
 *                       type: integer
 *                       example: 12
 *                     unloadOfficerId:
 *                       type: integer
 *                       nullable: true
 *                       example: null
 *                     unloadTime:
 *                       type: string
 *                       format: date-time
 *                       nullable: true
 *                       example: null
 *                     message:
 *                       type: string
 *                       example: "Load successfully scanned and assigned to your To Do list"
 *       400:
 *         description: Bad Request (Missing transfer code, load already assigned to you or another driver, or already delivered).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Invalid Load QR Code / Load not found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to scan and assign load / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/scan-qr", auth, loadEp.scanAndAssignLoad);

/**
 * @openapi
 * /api/load/assign-load:
 *   post:
 *     tags:
 *       - Load
 *     summary: Assign Load to Driver (Alias)
 *     description: Alias for /api/load/scan-qr. Validates and assigns a transport load to the authenticated driver by updating conformDriverId.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               transferCode:
 *                 type: string
 *                 description: Unique transfer code of the load (or provide loadCode).
 *                 example: "TR-2026-0014"
 *               loadCode:
 *                 type: string
 *                 description: Alternative field for transfer code or numeric load ID.
 *                 example: "TR-2026-0014"
 *     responses:
 *       200:
 *         description: Load scanned and assigned successfully.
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
 *                   example: "Load scanned and assigned successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 14
 *                     transferCode:
 *                       type: string
 *                       example: "TR-2026-0014"
 *                     driverId:
 *                       type: integer
 *                       nullable: true
 *                       example: 12
 *                     conformDriverId:
 *                       type: integer
 *                       example: 12
 *                     unloadOfficerId:
 *                       type: integer
 *                       nullable: true
 *                       example: null
 *                     unloadTime:
 *                       type: string
 *                       format: date-time
 *                       nullable: true
 *                       example: null
 *                     message:
 *                       type: string
 *                       example: "Load successfully scanned and assigned to your To Do list"
 *       400:
 *         description: Bad Request (Missing transfer code, already assigned, or already delivered).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Invalid Load QR Code / Load not found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to scan and assign load / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/assign-load", auth, loadEp.scanAndAssignLoad);

/**
 * @openapi
 * /api/load/get-load-details:
 *   get:
 *     tags:
 *       - Load
 *     summary: Get Load Details
 *     description: Retrieve detailed load metadata (destination center, coordinates, journey status, totals) along with grouped crop varieties and crate breakdowns by transferCode or loadId.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: transferCode
 *         required: false
 *         schema:
 *           type: string
 *         description: Load transfer code (required if loadId is not provided).
 *         example: "TR-2026-0014"
 *       - in: query
 *         name: loadId
 *         required: false
 *         schema:
 *           type: integer
 *         description: Numeric transport load ID (required if transferCode is not provided).
 *         example: 14
 *     responses:
 *       200:
 *         description: Load details fetched successfully.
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
 *                   example: "Load details fetched successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     load:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: integer
 *                           example: 14
 *                         transferCode:
 *                           type: string
 *                           example: "TR-2026-0014"
 *                         driverId:
 *                           type: integer
 *                           nullable: true
 *                           example: 12
 *                         conformDriverId:
 *                           type: integer
 *                           nullable: true
 *                           example: 12
 *                         destination:
 *                           type: string
 *                           example: "Colombo Distribution Centre - Colombo"
 *                         destinationCity:
 *                           type: string
 *                           example: "Colombo"
 *                         destinationLatitude:
 *                           type: number
 *                           nullable: true
 *                           example: 6.9271
 *                         destinationLongitude:
 *                           type: number
 *                           nullable: true
 *                           example: 79.8612
 *                         sourceCenter:
 *                           type: string
 *                           example: "Dambulla Collection Centre"
 *                         status:
 *                           type: string
 *                           enum: ["todo", "delivered"]
 *                           example: "todo"
 *                         journeyStatus:
 *                           type: string
 *                           enum: ["Pending", "Start", "End"]
 *                           example: "Pending"
 *                         unloadTime:
 *                           type: string
 *                           format: date-time
 *                           nullable: true
 *                           example: null
 *                         createdAt:
 *                           type: string
 *                           format: date-time
 *                           example: "2026-12-07T06:30:00.000Z"
 *                         recomandation:
 *                           type: string
 *                           nullable: true
 *                           example: "Keep refrigerated"
 *                         totalWeightKg:
 *                           type: number
 *                           example: 450.5
 *                         totalCrates:
 *                           type: integer
 *                           example: 25
 *                     crops:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             example: "5"
 *                           varietyId:
 *                             type: integer
 *                             example: 5
 *                           cropName:
 *                             type: string
 *                             example: "Carrot"
 *                           varietyName:
 *                             type: string
 *                             example: "Carrot"
 *                           cropNameSinhala:
 *                             type: string
 *                             example: "කැරට්"
 *                           imageUri:
 *                             type: string
 *                             example: "https://example.com/carrot.jpg"
 *                           totalWeightKg:
 *                             type: number
 *                             example: 200
 *                           totalCrates:
 *                             type: integer
 *                             example: 10
 *                           gradeSets:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 grade:
 *                                   type: string
 *                                   example: "Grade A"
 *                                 set:
 *                                   type: integer
 *                                   example: 1
 *                                 crates:
 *                                   type: integer
 *                                   example: 10
 *                                 weightKg:
 *                                   type: number
 *                                   example: 200
 *       400:
 *         description: Transfer code or load ID is required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Load not found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch load details / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get("/get-load-details", auth, loadEp.getLoadDetails);

/**
 * @openapi
 * /api/load/check-status:
 *   get:
 *     tags:
 *       - Load
 *     summary: Check Load Delivery Status
 *     description: Check whether a specific transport load has been unloaded/delivered at the destination center.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: transferCode
 *         required: false
 *         schema:
 *           type: string
 *         description: Load transfer code (required if loadId is not provided).
 *         example: "TR-2026-0014"
 *       - in: query
 *         name: loadId
 *         required: false
 *         schema:
 *           type: integer
 *         description: Numeric transport load ID (required if transferCode is not provided).
 *         example: 14
 *     responses:
 *       200:
 *         description: Load status checked successfully.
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
 *                   example: "Load status checked successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 14
 *                     transferCode:
 *                       type: string
 *                       example: "TR-2026-0014"
 *                     driverId:
 *                       type: integer
 *                       nullable: true
 *                       example: 12
 *                     conformDriverId:
 *                       type: integer
 *                       nullable: true
 *                       example: 12
 *                     unloadOfficerId:
 *                       type: integer
 *                       nullable: true
 *                       example: 189
 *                     unloadTime:
 *                       type: string
 *                       format: date-time
 *                       nullable: true
 *                       example: "2026-12-07T09:15:00.000Z"
 *                     isDelivered:
 *                       type: boolean
 *                       example: true
 *                     status:
 *                       type: string
 *                       enum: ["todo", "delivered"]
 *                       example: "delivered"
 *       400:
 *         description: Transfer code or load ID is required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Load not found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to check load status / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get("/check-status", auth, loadEp.checkLoadStatus);

/**
 * @openapi
 * /api/load/update-journey-status:
 *   post:
 *     tags:
 *       - Load
 *     summary: Update Load Journey Status
 *     description: Update the journeyStatus ('Pending', 'Start', or 'End') for a load assigned to the authenticated driver. Prevents starting a new journey if another load already has journeyStatus = 'Start'.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - journeyStatus
 *             properties:
 *               transferCode:
 *                 type: string
 *                 description: Load transfer code (required if loadId is not provided).
 *                 example: "TR-2026-0014"
 *               loadId:
 *                 type: integer
 *                 description: Numeric transport load ID (required if transferCode is not provided).
 *                 example: 14
 *               journeyStatus:
 *                 type: string
 *                 enum: ["Pending", "Start", "End"]
 *                 description: New journey status for the load.
 *                 example: "Start"
 *     responses:
 *       200:
 *         description: Journey status updated successfully.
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
 *                   example: "Journey status updated to Start successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     transferCode:
 *                       type: string
 *                       example: "TR-2026-0014"
 *                     journeyStatus:
 *                       type: string
 *                       example: "Start"
 *                     affectedRows:
 *                       type: integer
 *                       example: 1
 *       400:
 *         description: Bad Request (Missing transferCode/loadId or invalid journeyStatus).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Load not found or not assigned to the authenticated driver.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: Conflict / Driver already has another active journey in 'Start' status.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to update journey status / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/update-journey-status", auth, loadEp.updateJourneyStatus);

/**
 * @openapi
 * /api/load/unload:
 *   post:
 *     tags:
 *       - Load
 *     summary: Mark Load as Delivered / Unloaded
 *     description: Marks a transport load as unloaded/delivered by setting unloadOfficerId and unloadTime, and broadcasts a 'load_delivered' Socket.IO event.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               transferCode:
 *                 type: string
 *                 description: Load transfer code (required if loadId is not provided).
 *                 example: "TR-2026-0014"
 *               loadId:
 *                 type: integer
 *                 description: Numeric transport load ID (required if transferCode is not provided).
 *                 example: 14
 *               unloadOfficerId:
 *                 type: integer
 *                 description: Optional officer ID who unloaded the load (defaults to authenticated user ID or 189).
 *                 example: 189
 *     responses:
 *       200:
 *         description: Load marked as delivered / unloaded successfully.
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
 *                   example: "Load marked as delivered / unloaded successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       example: 14
 *                     transferCode:
 *                       type: string
 *                       example: "TR-2026-0014"
 *                     driverId:
 *                       type: integer
 *                       nullable: true
 *                       example: 12
 *                     conformDriverId:
 *                       type: integer
 *                       nullable: true
 *                       example: 12
 *                     unloadOfficerId:
 *                       type: integer
 *                       example: 189
 *                     unloadTime:
 *                       type: string
 *                       format: date-time
 *                       example: "2026-12-07T09:15:00.000Z"
 *       400:
 *         description: Transfer code or load ID is required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / User authentication required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to mark load as delivered / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/unload", auth, loadEp.unloadLoad);

/**
 * @openapi
 * /api/load/check-active-journey:
 *   get:
 *     tags:
 *       - Load
 *     summary: Check Active Load Journey
 *     description: Check whether the authenticated driver already has another undelivered load with journeyStatus = 'Start' (excluding the specified transferCode/loadId).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: transferCode
 *         required: false
 *         schema:
 *           type: string
 *         description: Current load transfer code to exclude from the active journey check (required if loadId is not provided).
 *         example: "TR-2026-0015"
 *       - in: query
 *         name: loadId
 *         required: false
 *         schema:
 *           type: integer
 *         description: Current numeric transport load ID to exclude (required if transferCode is not provided).
 *         example: 15
 *     responses:
 *       200:
 *         description: Active journey check completed successfully.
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
 *                     hasActiveJourney:
 *                       type: boolean
 *                       example: true
 *                     activeLoadCode:
 *                       type: string
 *                       nullable: true
 *                       example: "TR-2026-0014"
 *       400:
 *         description: Transfer code or load ID is required.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to check active journey / Database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get("/check-active-journey", auth, loadEp.checkActiveJourney);

module.exports = router;
