const orderDao = require("../../dao/order-dao");
const db = require("../../startup/database");

jest.mock("../../startup/database", () => ({
  collectionofficer: {
    getConnection: jest.fn(),
    query: jest.fn(),
  },
}));

jest.mock("../../services/polygon-notification-service", () => ({
  notifyOrderDelivered: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../services/salesdash-notification-service", () => ({
  notifySalesDashOrderDelivered: jest.fn().mockResolvedValue(undefined),
}));

describe("order-dao saveSignatureAndUpdateStatusDAO subscription delivery", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function createMockConnection({ paymentRows, cityChargeMap = {} }) {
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

        if (sql.includes("FROM collection_officer.processorders po") && sql.includes("JOIN collection_officer.orders o")) {
          return cb(null, paymentRows);
        }
        if (sql.includes("FROM collection_officer.orderhouse")) {
          return cb(null, paymentRows.map((r) => ({ orderId: r.orderId, city: "Colombo" })));
        }
        if (sql.includes("FROM collection_officer.orderapartment")) {
          return cb(null, []);
        }
        if (sql.includes("FROM collection_officer.deliverycharge")) {
          const rows = Object.entries(cityChargeMap).map(([city, charge]) => ({ city, charge }));
          return cb(null, rows);
        }
        if (sql.includes("FROM collection_officer.driverorders do")) {
          return cb(
            null,
            paymentRows.map((r, idx) => ({
              driverOrderId: 800 + idx,
              orderId: r.processOrderId,
              drvOrderMainId: 10,
              slvPayout: 150,
            })),
          );
        }
        if (sql.includes("UPDATE collection_officer.driverorders")) {
          return cb(null, { affectedRows: paymentRows.length });
        }
        if (sql.includes("UPDATE collection_officer.processorders") && sql.includes("status = 'Delivered'")) {
          return cb(null, { affectedRows: paymentRows.length });
        }
        if (sql.includes("UPDATE collection_officer.processorders SET curDlvrCharge")) {
          return cb(null, { affectedRows: 1, changedRows: 1 });
        }
        if (sql.includes("UPDATE collection_officer.processorders") && sql.includes("SET amount = CASE id")) {
          return cb(null, { affectedRows: 1, changedRows: 1 });
        }
        if (sql.includes("UPDATE collection_officer.processorders") && sql.includes("isPaid = 1")) {
          return cb(null, { affectedRows: 1, changedRows: 1 });
        }
        if (sql.includes("UPDATE collection_officer.marketplaceusers")) {
          return cb(null, { affectedRows: 1, changedRows: 1 });
        }
        return cb(null, []);
      }),
    };

    return { mockConn, executedQueries };
  }

  it("sets processorders.curDlvrCharge = processorders.deliveryCharge for subscription orders without city lookup or payment/credit changes", async () => {
    const paymentRows = [
      {
        processOrderId: 101,
        paymentMethod: "Card",
        orderId: 501,
        paidAmount: 2500,
        creditPaid: 0,
        fullTotal: 2500,
        userId: 77,
        currentDeliveryCharge: 350,
        ordType: "subscription",
        buildingType: "House",
        isCoupon: 0,
        couponType: null,
        couponValue: 0,
        creditBalance: 0,
        buyerType: "Retail",
      },
    ];

    const { mockConn, executedQueries } = createMockConnection({
      paymentRows,
      cityChargeMap: { Colombo: 500 },
    });
    db.collectionofficer.getConnection.mockImplementation((cb) => cb(null, mockConn));
    db.collectionofficer.query.mockImplementation((sql, params, cb) => {
      if (typeof params === "function") cb = params;
      if (sql.includes("SELECT id, invNo")) {
        return cb(null, [{ id: 101, invNo: "INV-SUB-DELIV" }]);
      }
      if (cb) cb(null, []);
    });

    const result = await orderDao.saveSignatureAndUpdateStatusDAO(
      [101],
      "https://r2.example.com/sig.png",
      5,
      6.9271,
      79.8612,
    );

    expect(result.subscriptionOrdersCount).toBe(1);
    expect(result.cardOrdersCount).toBe(0);
    expect(result.cashOrdersCount).toBe(0);
    expect(result.deliveryChargeUpdateResults).toEqual([
      { orderId: 501, newCharge: 350, affectedRows: 1, changedRows: 1 },
    ]);
    expect(result.creditBalanceUpdateResults).toEqual([]);

    // Ensure no city/deliverycharge lookup queries ran for subscription-only batch
    expect(executedQueries.some((q) => q.sql.includes("collection_officer.orderhouse"))).toBe(false);
    expect(executedQueries.some((q) => q.sql.includes("collection_officer.deliverycharge"))).toBe(false);

    // Ensure no isPaid/amount/creditBalance mutations ran
    expect(executedQueries.some((q) => q.sql.includes("isPaid = 1"))).toBe(false);
    expect(executedQueries.some((q) => q.sql.includes("UPDATE collection_officer.marketplaceusers"))).toBe(false);

    // Ensure curDlvrCharge received po.deliveryCharge (350)
    const curDlvrQuery = executedQueries.find((q) =>
      q.sql.includes("UPDATE collection_officer.processorders SET curDlvrCharge"),
    );
    expect(curDlvrQuery).toBeDefined();
    expect(curDlvrQuery.params).toEqual([350, 101]);
    expect(mockConn.commit).toHaveBeenCalledTimes(1);
  });

  it("handles subscription deliveryCharge=0 (e.g. free coupon) and leaves regular Card orders using city charge", async () => {
    const paymentRows = [
      {
        processOrderId: 102,
        paymentMethod: "Subscription",
        orderId: 502,
        paidAmount: 2000,
        creditPaid: 0,
        fullTotal: 2000,
        userId: 78,
        currentDeliveryCharge: 0,
        ordType: "Subscription",
        buildingType: "House",
        isCoupon: 1,
        couponType: "free delivery",
        couponValue: 0,
        creditBalance: 0,
        buyerType: "Retail",
      },
      {
        processOrderId: 202,
        paymentMethod: "Card",
        orderId: 602,
        paidAmount: 0,
        creditPaid: 0,
        fullTotal: 3000,
        userId: 88,
        currentDeliveryCharge: 300,
        ordType: "regular",
        buildingType: "House",
        isCoupon: 0,
        couponType: null,
        couponValue: 0,
        creditBalance: 0,
        buyerType: "Retail",
      },
    ];

    const { mockConn, executedQueries } = createMockConnection({
      paymentRows,
      cityChargeMap: { Colombo: 450 },
    });
    db.collectionofficer.getConnection.mockImplementation((cb) => cb(null, mockConn));
    db.collectionofficer.query.mockImplementation((sql, params, cb) => {
      if (typeof params === "function") cb = params;
      if (sql.includes("SELECT id, invNo")) {
        return cb(null, [
          { id: 102, invNo: "INV-SUB-FREE" },
          { id: 202, invNo: "INV-REG-CARD" },
        ]);
      }
      if (cb) cb(null, []);
    });

    const result = await orderDao.saveSignatureAndUpdateStatusDAO(
      [102, 202],
      "https://r2.example.com/sig2.png",
      5,
      6.9271,
      79.8612,
    );

    expect(result.subscriptionOrdersCount).toBe(1);
    expect(result.cardOrdersCount).toBe(1);
    expect(result.deliveryChargeUpdateResults).toEqual(
      expect.arrayContaining([
        { orderId: 502, newCharge: 0, affectedRows: 1, changedRows: 1 },
        { orderId: 602, newCharge: 450, affectedRows: 1, changedRows: 1 },
      ]),
    );
    expect(result.creditBalanceUpdateResults).toEqual([
      { userId: 88, delta: -150, affectedRows: 1, changedRows: 1 },
    ]);

    // Only regular Card order (202) should be updated with isPaid=1, amount=fullTotal
    const cardPayableQuery = executedQueries.find(
      (q) => q.sql.includes("SET po.isPaid = 1, po.amount = po.fullTotal"),
    );
    expect(cardPayableQuery).toBeDefined();
    expect(cardPayableQuery.params).toEqual([[202]]);
  });

  it("updates amount = (amount - deliveryCharge) + deliverycharge.charge when isPaid = 1 on delivery", async () => {
    const paymentRows = [
      {
        processOrderId: 301,
        paymentMethod: "Card",
        isPaid: 1,
        orderId: 701,
        paidAmount: 2500,
        creditPaid: 0,
        fullTotal: 2500,
        userId: 91,
        currentDeliveryCharge: 300,
        ordType: "regular",
        buildingType: "House",
        isCoupon: 0,
        couponType: null,
        couponValue: 0,
        creditBalance: 0,
        buyerType: "Retail",
      },
      {
        processOrderId: 302,
        paymentMethod: "Cash",
        isPaid: 1,
        orderId: 702,
        paidAmount: 3000,
        creditPaid: 0,
        fullTotal: 3000,
        userId: 92,
        currentDeliveryCharge: 350,
        ordType: "regular",
        buildingType: "House",
        isCoupon: 0,
        couponType: null,
        couponValue: 0,
        creditBalance: 0,
        buyerType: "Retail",
      },
      {
        processOrderId: 303,
        paymentMethod: "Card",
        isPaid: 1,
        orderId: 703,
        paidAmount: 1800,
        creditPaid: 0,
        fullTotal: 1800,
        userId: 93,
        currentDeliveryCharge: 0,
        ordType: "regular",
        buildingType: "House",
        isCoupon: 1,
        couponType: "Free Delivery",
        couponValue: 0,
        creditBalance: 0,
        buyerType: "Retail",
      },
    ];

    const { mockConn, executedQueries } = createMockConnection({
      paymentRows,
      cityChargeMap: { Colombo: 450 },
    });
    db.collectionofficer.getConnection.mockImplementation((cb) => cb(null, mockConn));
    db.collectionofficer.query.mockImplementation((sql, params, cb) => {
      if (typeof params === "function") cb = params;
      if (sql.includes("SELECT id, invNo")) {
        return cb(null, [
          { id: 301, invNo: "INV-PAID-CARD" },
          { id: 302, invNo: "INV-PAID-CASH" },
          { id: 303, invNo: "INV-PAID-FREE" },
        ]);
      }
      if (cb) cb(null, []);
    });

    const result = await orderDao.saveSignatureAndUpdateStatusDAO(
      [301, 302, 303],
      "https://r2.example.com/sig3.png",
      5,
      6.9271,
      79.8612,
    );

    // 301: 2500 - 300 + 450 = 2650
    // 302: 3000 - 350 + 450 = 3100
    // 303: free delivery coupon -> skipped
    expect(result.paidAmountUpdateResults).toEqual(
      expect.arrayContaining([
        { processOrderId: 301, orderId: 701, amount: 2650 },
        { processOrderId: 302, orderId: 702, amount: 3100 },
      ]),
    );
    expect(result.paidAmountUpdateResults).toHaveLength(2);

    const paidAmountQuery = executedQueries.find(
      (q) => q.sql.includes("UPDATE collection_officer.processorders SET amount = CASE id"),
    );
    expect(paidAmountQuery).toBeDefined();
    expect(paidAmountQuery.params).toEqual([[302, 301]]);
    expect(paidAmountQuery.sql).toContain("WHEN 301 THEN 2650");
    expect(paidAmountQuery.sql).toContain("WHEN 302 THEN 3100");

    // Paid Card/Cash orders should not trigger unpaid payable/cash-payment updates
    expect(
      executedQueries.some((q) => q.sql.includes("SET po.isPaid = 1, po.amount = po.fullTotal")),
    ).toBe(false);
    expect(
      executedQueries.some((q) => q.sql.includes("moneyPaid = CASE id")),
    ).toBe(false);
  });
});
