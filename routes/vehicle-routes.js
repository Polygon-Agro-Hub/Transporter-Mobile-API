const express = require("express");
const router = express.Router();
const vehicleEp = require("../endpoint/vehicle-ep");

/**
 * @openapi
 * /api/vehicle-types:
 *   get:
 *     tags:
 *       - Vehicle
 *     summary: Get Supported Vehicle Types
 *     description: Retrieve list of supported vehicle types with capacity details (in kg) and category classification. Supports optional filtering by driver category.
 *     security: []
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: ["Light Weight Driver", "Heavy Weight Driver"]
 *         description: Optional category filter to return only light or heavy weight delivery vehicles.
 *         example: "Light Weight Driver"
 *     responses:
 *       200:
 *         description: Vehicle types retrieved successfully.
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
 *                   example: "Vehicle types fetched successfully"
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name:
 *                         type: string
 *                         example: "Three Wheeler"
 *                       capacity:
 *                         type: number
 *                         example: 100
 *                       category:
 *                         type: string
 *                         example: "Light Weight Driver"
 *       500:
 *         description: Failed to load vehicle types asset file.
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
 *                   example: "Failed to load vehicle types"
 *                 error:
 *                   type: string
 *                   example: "ENOENT: no such file or directory"
 */
router.get("/", vehicleEp.getVehicleTypes);

module.exports = router;
