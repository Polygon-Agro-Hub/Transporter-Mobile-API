const returnDao = require("../../dao/return-dao");
const db = require("../../startup/database");
const polygonNotificationService = require("../../services/polygon-notification-service");

jest.mock("../../startup/database", () => ({
  collectionofficer: {
    getConnection: jest.fn(),
    query: jest.fn(),
  },
}));

jest.mock("../../services/polygon-notification-service", () => ({
  notifyOrderReturned: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("axios", () => ({
  post: jest.fn().mockResolvedValue({ data: { ok: true } }),
}));

describe("return-dao subscription vs regular return logic", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("calculateOrderReturnSettlement", () => {
    it("computes Amount - (Handling Fee + Delivery Fee) for subscription orders using po.deliveryCharge", () => {
      const row = {
        id: 101,
        orderId: 501,
        userId: 10,
        ordType: "subscription",
        paymentMethod: "Subscription",
        fullTotal: 3500,
        amount: 3500,
        currentDeliveryCharge: 300,
        isCoupon: 0,
        couponType: null,
      };

      // Handling fee for 3500 (<= 4000) is 250; deliveryFee = 300
      // 3500 - (250 + 300) = 2950
      const settlement = returnDao.calculateOrderReturnSettlement(row, {}, {});

      expect(settlement.isCash).toBe(false);
      expect(settlement.creditBalanceDelta).toBe(0);
      expect(settlement.subscriptionUsedAllocatedDelta).toBe(2950);
      expect(settlement.breakdown).toMatchObject({
        processOrderId: 101,
        orderId: 501,
        isSubscription: true,
        resolvedTodaysDeliveryCharge: 300,
        handlingFee: 250,
        creditBalanceDelta: 0,
        subscriptionUsedAllocatedDelta: 2950,
      });
    });

    it("uses po.amount first, and falls back to po.fullTotal when po.amount is 0 or null", () => {
      const rowWithAmount = {
        id: 102,
        orderId: 502,
        userId: 11,
        ordType: "Subscription",
        paymentMethod: "Card",
        fullTotal: 2500,
        amount: 1800,
        currentDeliveryCharge: 200,
      };

      // Uses po.amount = 1800 (not fullTotal = 2500)
      // Handling fee for 1800 (<= 2000) is 150; deliveryFee = 200 => 1800 - 350 = 1450
      const settlementWithAmount = returnDao.calculateOrderReturnSettlement(
        rowWithAmount,
        {},
        {},
      );
      expect(settlementWithAmount.subscriptionUsedAllocatedDelta).toBe(1450);

      const rowWithoutAmount = {
        id: 103,
        orderId: 503,
        userId: 12,
        ordType: "subscription",
        paymentMethod: "Subscription",
        fullTotal: 3000,
        amount: 0,
        currentDeliveryCharge: 350,
      };

      // Falls back to fullTotal = 3000; handlingFee = 250; deliveryFee = 350 => 3000 - 600 = 2400
      const settlementFallback = returnDao.calculateOrderReturnSettlement(
        rowWithoutAmount,
        {},
        {},
      );
      expect(settlementFallback.subscriptionUsedAllocatedDelta).toBe(2400);
      expect(settlementFallback.breakdown.handlingFee).toBe(250);
      expect(settlementFallback.breakdown.resolvedTodaysDeliveryCharge).toBe(350);
    });

    it("keeps existing regular Cash calculation intact (today's deliverycharge + handlingFee)", () => {
      const row = {
        id: 201,
        orderId: 601,
        userId: 20,
        ordType: "regular",
        paymentMethod: "Cash",
        fullTotal: 5000,
        currentDeliveryCharge: 350,
        creditPaid: 500,
        isCoupon: 0,
        couponType: null,
      };

      const settlement = returnDao.calculateOrderReturnSettlement(
        row,
        { 601: "Colombo" },
        { Colombo: 400 },
      );

      // orderValue = 5000 - 350 = 4650; + todaysDeliveryCharge(400) = 5050 (> 4000 => fee 350)
      // delta = -(400 + 350) + 500 = -250
      expect(settlement.isCash).toBe(true);
      expect(settlement.creditBalanceDelta).toBe(-250);
      expect(settlement.subscriptionUsedAllocatedDelta).toBe(0);
      expect(settlement.breakdown.handlingFee).toBe(350);
      expect(settlement.breakdown.resolvedTodaysDeliveryCharge).toBe(400);
    });

    it("keeps existing regular Card calculation intact", () => {
      const row = {
        id: 202,
        orderId: 602,
        userId: 21,
        ordType: "regular",
        paymentMethod: "Card",
        fullTotal: 2500,
        moneyPaid: 2200,
        creditPaid: 300,
        currentDeliveryCharge: 300,
        isCoupon: 0,
        couponType: null,
      };

      const settlement = returnDao.calculateOrderReturnSettlement(
        row,
        { 602: "Gampaha" },
        { Gampaha: 350 },
      );

      // orderValue = 2500 - 300 = 2200; + 350 = 2550 (<= 4000 => fee 250)
      // delta = 2200 - 350 - 250 + 300 = 1900
      expect(settlement.isCash).toBe(false);
      expect(settlement.creditBalanceDelta).toBe(1900);
      expect(settlement.subscriptionUsedAllocatedDelta).toBe(0);
    });
  });

  describe("submitReturn transaction execution", () => {
    function createMockConnection({ invoiceRows, failOnSubscriptionUpdate = false }) {
      const executedQueries = [];
      const mockConn = {
        beginTransaction: jest.fn((cb) => cb(null)),
        commit: jest.fn((cb) => cb(null)),
        rollback: jest.fn((cb) => cb()),
        release: jest.fn(),
        escape: jest.fn((val) => JSON.stringify(val)),
        query: jest.fn((sql, params, cb) => {
          if (typeof params === "function") {
            cb = params;
            params = [];
          }
          executedQueries.push({ sql: sql.replace(/\s+/g, " ").trim(), params });

          if (sql.includes("FROM collection_officer.processorders po")) {
            return cb(null, invoiceRows);
          }
          if (sql.includes("UPDATE collection_officer.processorders") && sql.includes("SET status = 'Return'")) {
            return cb(null, { affectedRows: invoiceRows.length });
          }
          if (sql.includes("FROM collection_officer.driverorders")) {
            return cb(
              null,
              invoiceRows.map((r, idx) => ({ id: 900 + idx })),
            );
          }
          if (sql.includes("FROM collection_officer.driverreturnorders")) {
            return cb(null, []);
          }
          if (sql.includes("FROM collection_officer.driverorders do")) {
            return cb(
              null,
              invoiceRows.map((_, idx) => ({ driverOrderId: 900 + idx, slvPayout: 100 })),
            );
          }
          if (sql.includes("UPDATE collection_officer.driverorders")) {
            return cb(null, { affectedRows: invoiceRows.length });
          }
          if (sql.includes("INSERT INTO collection_officer.driverreturnorders")) {
            return cb(null, { affectedRows: invoiceRows.length });
          }
          if (sql.includes("UPDATE collection_officer.ordersubcriptions")) {
            if (failOnSubscriptionUpdate) {
              return cb(new Error("DB write error on ordersubcriptions"));
            }
            return cb(null, { affectedRows: 1, changedRows: 1 });
          }
          if (sql.includes("UPDATE collection_officer.marketplaceusers")) {
            return cb(null, { affectedRows: 1, changedRows: 1 });
          }
          if (sql.includes("UPDATE collection_officer.processorders SET curDlvrCharge")) {
            return cb(null, { affectedRows: 1, changedRows: 1 });
          }
          if (sql.includes("INSERT INTO collection_officer.orderhandlingfee")) {
            return cb(null, { affectedRows: invoiceRows.length });
          }
          if (sql.includes("FROM collection_officer.orderhouse")) {
            return cb(null, [{ orderId: 601, city: "Colombo" }]);
          }
          if (sql.includes("FROM collection_officer.deliverycharge")) {
            return cb(null, [{ city: "Colombo", charge: 400 }]);
          }
          return cb(null, []);
        }),
      };

      return { mockConn, executedQueries };
    }

    it("updates ordersubscriptions.usedallocated, curDlvrCharge, and orderhandlingfee without touching creditBalance for subscription orders", async () => {
      const invoiceRows = [
        {
          id: 101,
          invNo: "INV-SUB-01",
          paymentMethod: "Subscription",
          creditPaid: 0,
          moneyPaid: 0,
          orderId: 501,
          fullTotal: 4500,
          amount: 4500,
          currentDeliveryCharge: 350,
          ordType: "subscription",
          buildingType: "House",
          isCoupon: 0,
          couponType: null,
          userId: 77,
          phoneCode: "+94",
          phoneNumber: "771234567",
        },
      ];

      const { mockConn, executedQueries } = createMockConnection({ invoiceRows });
      db.collectionofficer.getConnection.mockImplementation((cb) => cb(null, mockConn));
      db.collectionofficer.query.mockImplementation((sql, params, cb) => {
        if (typeof params === "function") cb = params;
        if (cb) cb(null, [{ rsnEnglish: "Customer Unavailable" }]);
      });

      const res = await returnDao.submitReturn({
        orderIds: [101],
        returnReasonId: 1,
        note: "",
        userId: 1,
      });

      // 4500 > 4000 => handlingFee = 350; deliveryFee = 350; delta = 4500 - 700 = 3800
      expect(res.creditBalanceUpdateResults).toEqual([]);
      expect(res.subscriptionUpdateResults).toEqual([
        { orderId: 501, usedAllocatedDelta: 3800, affectedRows: 1, changedRows: 1 },
      ]);
      expect(res.deliveryChargeUpdateResults).toEqual([
        {
          processOrderId: 101,
          orderId: 501,
          newCharge: 350,
          affectedRows: 1,
          changedRows: 1,
        },
      ]);
      expect(res.handlingFeeInsertResults).toEqual([{ processOrderId: 101, fee: 350 }]);

      // Ensure marketplaceusers creditBalance was never updated
      const creditQueries = executedQueries.filter((q) =>
        q.sql.includes("UPDATE collection_officer.marketplaceusers"),
      );
      expect(creditQueries).toHaveLength(0);

      // Ensure ordersubcriptions was updated with 3800 for orderId 501
      const subQuery = executedQueries.find((q) =>
        q.sql.includes("UPDATE collection_officer.ordersubcriptions"),
      );
      expect(subQuery).toBeDefined();
      expect(subQuery.params).toEqual([3800, 501]);

      // Ensure processorders curDlvrCharge received po.deliveryCharge (350)
      const dcQuery = executedQueries.find((q) =>
        q.sql.includes("UPDATE collection_officer.processorders SET curDlvrCharge"),
      );
      expect(dcQuery).toBeDefined();
      expect(dcQuery.params).toEqual([350, 101]);

      expect(mockConn.commit).toHaveBeenCalledTimes(1);
      expect(polygonNotificationService.notifyOrderReturned).toHaveBeenCalled();
    });

    it("rolls back the transaction if ordersubscriptions update fails", async () => {
      const invoiceRows = [
        {
          id: 101,
          invNo: "INV-SUB-02",
          paymentMethod: "Subscription",
          creditPaid: 0,
          moneyPaid: 0,
          orderId: 501,
          fullTotal: 1500,
          amount: 1500,
          currentDeliveryCharge: 200,
          ordType: "subscription",
          buildingType: "House",
          isCoupon: 0,
          couponType: null,
          userId: 77,
        },
      ];

      const { mockConn } = createMockConnection({
        invoiceRows,
        failOnSubscriptionUpdate: true,
      });
      db.collectionofficer.getConnection.mockImplementation((cb) => cb(null, mockConn));

      await expect(
        returnDao.submitReturn({
          orderIds: [101],
          returnReasonId: 1,
          note: "",
          userId: 1,
        }),
      ).rejects.toThrow("Failed to update ordersubscriptions.usedallocated");

      expect(mockConn.rollback).toHaveBeenCalledTimes(1);
      expect(mockConn.commit).not.toHaveBeenCalled();
    });
  });
});
