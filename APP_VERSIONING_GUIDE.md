# App Version Handling Guide (`appVersion.middleware.js`)

This guide explains how **`Transporter-Mobile-API`** and **`Transporter-Mobile-Front`** handle different backend functions and response formats for different mobile app versions **without forcing users to update**.

---

## 1. How It Works

### Frontend (`Transporter-Mobile-Front`)
In `app/App.tsx`, a global Axios request interceptor automatically attaches two headers to every outgoing Axios API request:

- `X-App-Version`: Installed app version from `getInstalledVersion()` (e.g., `"1.1.10"`).
- `X-App-Platform`: Device OS from `getPlatform()` (`"ios"` or `"android"`).

> **Note:** Older app builds (`< 1.1.10`) already in production do **not** send these headers. Any `fetch()` call (instead of `axios`) also will not include them unless added manually.

### Backend (`Transporter-Mobile-API`)
`middlewares/appVersion.middleware.js` is registered globally in `startup/middleware.js` and attaches the following to every `req`:

| Property | Example Value | When Header Is Missing (Legacy `< 1.1.10`) |
| :--- | :--- | :--- |
| `req.appVersion` | `"1.1.10"` | `null` |
| `req.appPlatform` | `"ios"` or `"android"` | `null` |
| `req.isAppVersionAtLeast("1.1.10")` | `true` / `false` | `false` |

---

## 2. Patterns for Handling Different Versions

### Pattern 1: Route-Level Dispatcher (Best When Entire Function Changes)
Keep legacy and new handlers completely separate, and let a wrapper function dispatch based on version:

```js
// endpoint/order-ep.js
const getOrdersV1 = async (req, res) => {
  // Legacy logic for < 1.1.10
};

const getOrdersV2 = async (req, res) => {
  // New logic for >= 1.1.10
};

const getOrdersV3 = async (req, res) => {
  // Future logic for >= 1.2.0
};

exports.getOrders = asyncHandler(async (req, res) => {
  // ALWAYS check from NEWEST version down to OLDEST
  if (req.isAppVersionAtLeast("1.2.0")) {
    return getOrdersV3(req, res);
  }
  if (req.isAppVersionAtLeast("1.1.10")) {
    return getOrdersV2(req, res);
  }
  return getOrdersV1(req, res);
});
```

**Why use this:** Zero `if/else` clutter inside business logic. When old versions are retired, deleting `getOrdersV1` is a 1-step cleanup.

---

### Pattern 2: Version Strategy Table (Best for Calculations or Business Rules)
When a specific rule (e.g., fee calculation, commission, or validation) changes across versions, use an ordered lookup table:

```js
// services/versionRules/feeRule.js
const VERSION_HANDLERS = [
  { minVersion: "1.2.0", handler: calculateFeeV3 },
  { minVersion: "1.1.10", handler: calculateFeeV2 },
];

function calculateFee(req, order) {
  const match = VERSION_HANDLERS.find((entry) =>
    req.isAppVersionAtLeast(entry.minVersion)
  );
  const fn = match ? match.handler : calculateFeeLegacy;
  return fn(order);
}

module.exports = { calculateFee };
```

**Why use this:** Supporting a new version later only requires adding one entry at the top of `VERSION_HANDLERS`.

---

### Pattern 3: Separate Response Adapter (Best When Only Output Shape Changes)
If the database query/DAO remains the same and only the JSON returned to the app changes, format the response in a separate adapter file:

```js
// services/versionAdapters/profile.adapter.js
function formatProfileForVersion(userProfile, req) {
  if (req.isAppVersionAtLeast?.("1.2.0")) {
    return {
      ...userProfile,
      displayName: `${userProfile.firstNameEnglish || ""} ${userProfile.lastNameEnglish || ""}`.trim(),
    };
  }

  if (req.isAppVersionAtLeast?.("1.1.10")) {
    return {
      ...userProfile,
      appPlatform: req.appPlatform,
    };
  }

  // Legacy (< 1.1.10 or missing X-App-Version header)
  return userProfile;
}

module.exports = { formatProfileForVersion };
```

Usage in `endpoint/userAuth-ep.js`:

```js
const { formatProfileForVersion } = require("../services/versionAdapters/profile.adapter");

exports.getProfile = asyncHandler(async (req, res) => {
  const empId = req.user.empId;
  const officerId = req.user.id;
  const userProfile = await userDao.getUserProfile(empId, officerId);

  return res.status(200).json({
    success: true,
    status: "success",
    message: "User profile fetched successfully",
    data: formatProfileForVersion(userProfile, req),
  });
});
```

---

### Pattern 4: Platform + Version Combined (iOS vs Android Differences)
Use `req.appPlatform` alongside `req.isAppVersionAtLeast()` when a behavior differs by OS:

```js
const isNewIos = req.appPlatform === "ios" && req.isAppVersionAtLeast("1.1.10");
const isNewAndroid = req.appPlatform === "android" && req.isAppVersionAtLeast("1.1.11");

if (isNewIos || isNewAndroid) {
  // Platform-specific versioned behavior
}
```

---

## 3. Rules & Best Practices

1. **Always check newest version first:**
   Check `"1.2.0"` before `"1.1.10"`. Because `req.isAppVersionAtLeast("1.1.10")` is also `true` for `"1.2.0"`, checking `"1.1.10"` first would swallow newer versions.
2. **Never require `X-App-Version` to be present:**
   Old builds in production do not send this header. `req.isAppVersionAtLeast(...)` returns `false` when missing, safely falling back to legacy behavior.
3. **Prefer additive changes when possible:**
   If you only need to add a new optional field to a response, old apps will ignore it automatically — no version check needed.
4. **Never use `X-App-Version` for security or authorization:**
   HTTP headers can be spoofed. Always enforce authentication, permissions, and validation on the server regardless of client version.
5. **Major breaking changes:**
   If an entire flow or request/response contract changes drastically, prefer creating a new route (e.g., `/api/v2/order/...`) rather than mixing large conditional blocks in one handler.
