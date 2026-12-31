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

    it("uses po.amount for subscription orders", () => {
      const rowWithAmount = {
        id: 102,
        orderId: 502,
        userId: 11,
        ordType: "Subscription",
        paymentMethod: "Card",
        isPaid: 1,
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
      expect(settlementWithAmount.breakdown.returnCancelTransaction).toEqual({
        orderId: 102,
        note: "The order was returned by the driver.",
        amount: 1450,
      });
    });

    it("builds returncanceltransaction for regular isPaid=1 orders using todaysDeliveryCharge and skips when isPaid=0", () => {
      const paidRegularRow = {
        id: 205,
        orderId: 605,
        userId: 25,
        ordType: "regular",
        paymentMethod: "Card",
        isPaid: 1,
        fullTotal: 2500,
        amount: 2500,
        moneyPaid: 2500,
        creditPaid: 0,
        currentDeliveryCharge: 300,
        isCoupon: 0,
        couponType: null,
      };

      // orderValue = 2500 - 300 = 2200; + todaysDeliveryCharge(400) = 2600 (<= 4000 => handlingFee = 250)
      // returncanceltransaction amount = 2500 - (250 + 400) = 1850
      const paidSettlement = returnDao.calculateOrderReturnSettlement(
        paidRegularRow,
        { 605: "Colombo" },
        { Colombo: 400 },
      );
      expect(paidSettlement.breakdown.returnCancelTransaction).toEqual({
        orderId: 205,
        note: "The order was returned by the driver.",
        amount: 1850,
      });

      const unpaidRegularRow = { ...paidRegularRow, id: 206, isPaid: 0 };
      const unpaidSettlement = returnDao.calculateOrderReturnSettlement(
        unpaidRegularRow,
        { 605: "Colombo" },
        { Colombo: 400 },
      );
      expect(unpaidSettlement.breakdown.returnCancelTransaction).toBeNull();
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
    function createMockConnection({
      invoiceRows,
      failOnSubscriptionUpdate = false,
      failOnReturnCancelInsert = false,
    }) {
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
          if (sql.includes("UPDATE collection_officer.processorders SET amount")) {
            return cb(null, { affectedRows: 1, changedRows: 1 });
          }
          if (sql.includes("INSERT INTO collection_officer.orderhandlingfee")) {
            return cb(null, { affectedRows: invoiceRows.length });
          }
          if (sql.includes("INSERT INTO collection_officer.returncanceltransaction")) {
            if (failOnReturnCancelInsert) {
              return cb(new Error("DB write error on returncanceltransaction"));
            }
            return cb(null, { affectedRows: invoiceRows.filter((r) => Number(r.isPaid) === 1).length });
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

    it("inserts into returncanceltransaction for regular and subscription orders with isPaid=1 and skips isPaid=0", async () => {
      const invoiceRows = [
        {
          id: 101,
          invNo: "INV-SUB-PAID",
          paymentMethod: "Subscription",
          isPaid: 1,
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
        {
          id: 201,
          invNo: "INV-REG-PAID",
          paymentMethod: "Card",
          isPaid: 1,
          creditPaid: 0,
          moneyPaid: 2500,
          orderId: 601,
          fullTotal: 2500,
          amount: 2500,
          currentDeliveryCharge: 300,
          ordType: "regular",
          buildingType: "House",
          isCoupon: 0,
          couponType: null,
          userId: 88,
          phoneCode: "+94",
          phoneNumber: "771234568",
        },
        {
          id: 202,
          invNo: "INV-REG-UNPAID",
          paymentMethod: "Cash",
          isPaid: 0,
          creditPaid: 0,
          moneyPaid: 0,
          orderId: 602,
          fullTotal: 1500,
          amount: 0,
          currentDeliveryCharge: 200,
          ordType: "regular",
          buildingType: "House",
          isCoupon: 0,
          couponType: null,
          userId: 89,
          phoneCode: "+94",
          phoneNumber: "771234569",
        },
      ];

      const { mockConn, executedQueries } = createMockConnection({ invoiceRows });
      db.collectionofficer.getConnection.mockImplementation((cb) => cb(null, mockConn));
      db.collectionofficer.query.mockImplementation((sql, params, cb) => {
        if (typeof params === "function") cb = params;
        if (cb) cb(null, [{ rsnEnglish: "Customer Unavailable" }]);
      });

      const res = await returnDao.submitReturn({
        orderIds: [101, 201, 202],
        returnReasonId: 1,
        note: "",
        userId: 1,
      });

      // Subscription: 4500 - (350 + 350) = 3800
      // Regular Card paid (city Colombo todaysDeliveryCharge=400):
      //   orderValue = 2500 - 300 = 2200; + 400 = 2600 => handlingFee = 250
      //   2500 - (250 + 400) = 1850
      // Regular Cash unpaid (isPaid=0): skipped
      expect(res.returnCancelTransactionResults).toEqual([
        {
          orderId: 101,
          note: "The order was returned by the driver.",
          amount: 3800,
        },
        {
          orderId: 201,
          note: "The order was returned by the driver.",
          amount: 1850,
        },
      ]);

      const rctQuery = executedQueries.find((q) =>
        q.sql.includes("INSERT INTO collection_officer.returncanceltransaction"),
      );
      expect(rctQuery).toBeDefined();
      expect(rctQuery.params[0]).toHaveLength(2);
      expect(rctQuery.params[0][0].slice(0, 3)).toEqual([
        101,
        "The order was returned by the driver.",
        3800,
      ]);
      expect(rctQuery.params[0][0][3]).toBeInstanceOf(Date);
      expect(rctQuery.params[0][1].slice(0, 3)).toEqual([
        201,
        "The order was returned by the driver.",
        1850,
      ]);
      expect(rctQuery.params[0][1][3]).toBeInstanceOf(Date);

      // Regular Card paid (201, isPaid=1): amount = (2500 - 300) + 400 = 2600
      // Subscription (101) and unpaid Cash (202, isPaid=0): not updated
      expect(res.paidAmountUpdateResults).toEqual([
        {
          processOrderId: 201,
          orderId: 601,
          newAmount: 2600,
          affectedRows: 1,
          changedRows: 1,
        },
      ]);
      const amountQuery = executedQueries.find((q) =>
        q.sql.includes("UPDATE collection_officer.processorders SET amount"),
      );
      expect(amountQuery).toBeDefined();
      expect(amountQuery.params).toEqual([2600, 201]);

      expect(mockConn.commit).toHaveBeenCalledTimes(1);
    });

    it("rolls back the transaction if returncanceltransaction insert fails", async () => {
      const invoiceRows = [
        {
          id: 201,
          invNo: "INV-REG-PAID-ERR",
          paymentMethod: "Card",
          isPaid: 1,
          creditPaid: 0,
          moneyPaid: 2500,
          orderId: 601,
          fullTotal: 2500,
          amount: 2500,
          currentDeliveryCharge: 300,
          ordType: "regular",
          buildingType: "House",
          isCoupon: 0,
          couponType: null,
          userId: 88,
        },
      ];

      const { mockConn } = createMockConnection({
        invoiceRows,
        failOnReturnCancelInsert: true,
      });
      db.collectionofficer.getConnection.mockImplementation((cb) => cb(null, mockConn));

      await expect(
        returnDao.submitReturn({
          orderIds: [201],
          returnReasonId: 1,
          note: "",
          userId: 1,
        }),
      ).rejects.toThrow("Failed to save return cancel transaction");

      expect(mockConn.rollback).toHaveBeenCalledTimes(1);
      expect(mockConn.commit).not.toHaveBeenCalled();
    });
  });
});
