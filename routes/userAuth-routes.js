const express = require('express');
const router = express.Router();
const auth = require('../middlewares/auth.middleware');
const userAuthEp = require('../endpoint/userAuth-ep');
const vehicleEp = require('../endpoint/vehicle-ep');
const { upload } = require('../middlewares/multer.middleware');
const loginRateLimiter = require('../middlewares/rateLimiter.middleware');

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Login User
 *     description: Authenticate a driver using employee ID and password. Returns user profile details and a JWT token.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - empId
 *               - password
 *             properties:
 *               empId:
 *                 type: string
 *                 example: "DRV001"
 *               password:
 *                 type: string
 *                 example: "Password123"
 *     responses:
 *       200:
 *         description: Successfully logged in, token and driver profile details returned.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Login successful"
 *                 data:
 *                   type: object
 *                   properties:
 *                     empId:
 *                       type: string
 *                       example: "DRV001"
 *                     id:
 *                       type: integer
 *                       example: 1
 *                     token:
 *                       type: string
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                     passwordUpdated:
 *                       type: integer
 *                       example: 1
 *                     firstNameEnglish:
 *                       type: string
 *                       example: "John"
 *                     lastNameEnglish:
 *                       type: string
 *                       example: "Doe"
 *                     image:
 *                       type: string
 *                       example: "https://r2.example.com/users/profile-images/img.png"
 *       400:
 *         description: Bad Request / Validation error (e.g. missing employee ID or password).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / Invalid login credentials.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: Forbidden (Account is rejected, pending verification, or not approved).
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: "This Employee ID is rejected"
 *                 statusType:
 *                   type: string
 *                   enum: ["rejected", "not_approved", "pending"]
 *                   example: "rejected"
 *       429:
 *         description: Too Many Requests / Rate limit exceeded (limits to 5 attempts per 15 minutes per IP address).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/login', loginRateLimiter, userAuthEp.login);

/**
 * @openapi
 * /api/auth/refresh-token:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Refresh Access Token
 *     description: Issue a new access token and rotated refresh token using a valid refresh token.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: New access and refresh tokens returned successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Token refreshed successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     token:
 *                       type: string
 *                     refreshToken:
 *                       type: string
 *                     empId:
 *                       type: string
 *                     id:
 *                       type: integer
 *                     jobRole:
 *                       type: string
 *       400:
 *         description: Missing refresh token.
 *       401:
 *         description: Invalid or expired refresh token.
 *       403:
 *         description: Account is rejected or not approved.
 */
router.post('/refresh-token', userAuthEp.refreshToken);

/**
 * @openapi
 * /api/auth/change-password:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Change Password
 *     description: Update the currently logged-in driver's password.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 example: "OldPassword123"
 *               newPassword:
 *                 type: string
 *                 example: "NewPassword123"
 *     responses:
 *       200:
 *         description: Password updated successfully.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad Request / Input validation failed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / Current password is incorrect or session expired.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Driver not found.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Database error or internal server issue.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/change-password', auth, userAuthEp.changePassword)

/**
 * @openapi
 * /api/auth/get-profile:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Get Profile
 *     description: Retrieve the currently logged-in driver's profile info and vehicle assignment.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "User profile fetched successfully"
 *                 data:
 *                   $ref: '#/components/schemas/UserProfile'
 *       400:
 *         description: Bad Request / Employee ID not found in token payload.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / Missing or invalid token.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: User account not found or not approved.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server or database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/get-profile', auth, userAuthEp.getProfile);

/**
 * @openapi
 * /api/auth/update-profile-image:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Update Profile Image
 *     description: Upload a new profile image (multipart/form-data) to Cloudflare R2 and update the driver record. Max size 5MB.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - profileImage
 *             properties:
 *               profileImage:
 *                 type: string
 *                 format: binary
 *                 description: Image file to upload (JPEG, JPG, PNG).
 *     responses:
 *       200:
 *         description: Profile image updated successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Profile image updated successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     imageUrl:
 *                       type: string
 *                       example: "https://r2.example.com/users/profile-images/img.png"
 *                     empId:
 *                       type: string
 *                       example: "DRV001"
 *       400:
 *         description: Bad Request (missing file, invalid format, file size > 5MB, or missing employee token details).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / Invalid or expired token.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Driver not found or not approved.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: File upload or database storage failure.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/update-profile-image', 
  auth, 
  upload.single('profileImage'), 
  userAuthEp.updateProfileImage
);

/**
 * @openapi
 * /api/auth/get-earnings:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Get Driver Earnings
 *     description: Fetch the driver's daily earnings summary for a specific date (defaults to today if omitted).
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         required: false
 *         description: Date to fetch earnings for (format YYYY-MM-DD). Defaults to today if not provided.
 *         example: "2026-11-30"
 *     responses:
 *       200:
 *         description: Earnings fetched successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "Earnings fetched successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     todayDate:
 *                       type: string
 *                       format: date-time
 *                       example: "2026-11-30T00:00:00.000Z"
 *                     totalEarnings:
 *                       type: number
 *                       example: 4500
 *                     cashEarnings:
 *                       type: number
 *                       example: 2500
 *                     cashOrders:
 *                       type: integer
 *                       example: 5
 *                     cardEarnings:
 *                       type: number
 *                       example: 2000
 *                     cardOrders:
 *                       type: integer
 *                       example: 4
 *       401:
 *         description: Unauthorized / Missing or invalid token.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch earnings or database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/get-earnings', auth, userAuthEp.getEarnings);

/**
 * @openapi
 * /api/auth/get-earnings-history:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Get Driver Earnings History
 *     description: Retrieve detailed earnings history including daily breakdown and completed orders between two dates.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date (format YYYY-MM-DD).
 *         example: "2026-11-01"
 *       - in: query
 *         name: to
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: End date (format YYYY-MM-DD).
 *         example: "2026-11-30"
 *     responses:
 *       200:
 *         description: Earnings history fetched successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 status:
 *                   type: string
 *                   example: "success"
 *                 message:
 *                   type: string
 *                   example: "Earnings history fetched successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     summary:
 *                       type: object
 *                       properties:
 *                         fromDate:
 *                           type: string
 *                           example: "2026-11-01"
 *                         toDate:
 *                           type: string
 *                           example: "2026-11-30"
 *                         cashEarnings:
 *                           type: number
 *                           example: 25000
 *                         cashOrders:
 *                           type: integer
 *                           example: 45
 *                         cardEarnings:
 *                           type: number
 *                           example: 18000
 *                         cardOrders:
 *                           type: integer
 *                           example: 32
 *                     orders:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           orderId:
 *                             type: string
 *                             example: "INV-2026-001"
 *                           dateTime:
 *                             type: string
 *                             format: date-time
 *                             example: "2026-11-20T14:30:00.000Z"
 *                           method:
 *                             type: string
 *                             example: "cash"
 *                           status:
 *                             type: string
 *                             example: "Delivered"
 *                           earnings:
 *                             type: number
 *                             example: 500
 *       400:
 *         description: Bad Request / Missing required 'from' or 'to' query parameters.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized / Missing or invalid token.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch earnings history or database error.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/get-earnings-history', auth, userAuthEp.getEarningsHistory);

/**
 * @openapi
 * /api/auth/notify-status-changed:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Notify Driver Status Change
 *     description: Triggered when admin changes driver status. Accepts userId only (auto-resolves status and empId from DB) or explicit status. Emits real-time socket event and updates in-memory cache.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: integer
 *                 description: Officer DB ID (can be sent alone)
 *                 example: 142
 *               empId:
 *                 type: string
 *                 example: "DRV0042"
 *               status:
 *                 type: string
 *                 enum: ["Approved", "Rejected", "Not Approved"]
 *                 example: "Rejected"
 *               message:
 *                 type: string
 *                 example: "Your account has been rejected by administration."
 *     responses:
 *       200:
 *         description: Status change emitted and cache updated successfully.
 *       400:
 *         description: Missing userId or empId.
 *       404:
 *         description: Officer not found.
 */
router.post('/notify-status-changed', userAuthEp.notifyStatusChanged);

/**
 * @openapi
 * /api/auth/refresh-rejected-cache:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Refresh Rejected Officers Cache
 *     description: Fetch all rejected officer IDs from MySQL and reload into in-memory node-cache.
 *     security: []
 *     responses:
 *       200:
 *         description: Cache refreshed successfully.
 */
router.post('/refresh-rejected-cache', userAuthEp.refreshRejectedOfficersCache);

/**
 * @openapi
 * /api/auth/rejected-officers-cache:
 *   get:
 *     tags:
 *       - Auth
 *     summary: Get Rejected Officers Cache
 *     description: Retrieve all currently cached rejected officer IDs.
 *     security: []
 *     responses:
 *       200:
 *         description: List of cached rejected IDs.
 */
router.get('/rejected-officers-cache', userAuthEp.getRejectedOfficersCache);

/**
 * @openapi
 * /api/auth/vehicle-types:
 *   get:
 *     tags:
 *       - Auth
 *       - Vehicle
 *     summary: Get supported vehicle types
 *     description: Retrieve list of vehicle types with capacity details from vehicle_type.json asset file.
 *     security: []
 *     responses:
 *       200:
 *         description: Vehicle types retrieved successfully.
 */
router.get('/vehicle-types', vehicleEp.getVehicleTypes);

/**
 * @openapi
 * /api/auth/upload-doc:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Upload Driver Document or Photo
 *     description: Uploads a driver registration document/photo (JPEG, PNG, HEIC, PDF) to Cloudflare R2 and returns the public URL.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Document image or PDF (max 10MB)
 *               category:
 *                 type: string
 *                 enum: [profile, license, insurance, vehicle, documents]
 *                 default: documents
 *     responses:
 *       200:
 *         description: Document uploaded successfully.
 *       400:
 *         description: No file uploaded or unsupported format.
 *       500:
 *         description: Storage upload failed.
 */
router.post('/upload-doc', upload.single('file'), userAuthEp.uploadRegistrationDoc);

/**
 * @openapi
 * /api/auth/check-existing:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Check Existing Records
 *     description: Check database for already registered phone numbers, email, NIC, license ID, insurance policy number, or vehicle registration number.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               phone1:
 *                 type: string
 *               phone2:
 *                 type: string
 *               email:
 *                 type: string
 *               nic:
 *                 type: string
 *               licenseNumber:
 *                 type: string
 *               insurancePolicyNumber:
 *                 type: string
 *               vehicleNumber:
 *                 type: string
 *     responses:
 *       200:
 *         description: Check completed successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 hasDuplicates:
 *                   type: boolean
 *                 duplicates:
 *                   type: object
 */
router.post('/check-existing', userAuthEp.checkExistingRecords);

/**
 * @openapi
 * /api/auth/register-driver:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Register New Driver
 *     description: Submit new driver registration. Inserts record into collectionofficer and vehicleregistration with status 'Not Approved'.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - personal
 *               - residential
 *               - bank
 *               - license
 *               - insurance
 *               - vehicle
 *     responses:
 *       201:
 *         description: Driver application submitted successfully.
 *       400:
 *         description: Validation error or duplicate NIC / phone.
 *       500:
 *         description: Database error.
 */
router.post('/register-driver', loginRateLimiter, userAuthEp.registerDriver);

module.exports = router;
