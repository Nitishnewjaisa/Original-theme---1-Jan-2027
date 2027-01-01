// // WebEngage <> Whatsapp op-in Script <> Kavach Flow
// window.addEventListener("breeze-send-otp", (e) => {
//   // WhatsApp opt-in → WebEngage
//   var data = e.detail && e.detail.data;
//   console.log("WE Data:", data);
//   if (!data || data.userOptInStatus !== "true" || !data.userMobileNumber) return;

//   if (typeof webengage === "undefined" || !webengage.user) return;

//   webengage.user.setAttribute("we_whatsapp_opt_in", true);
//   console.log("we_whatsapp_opt_in sent");
//   var phone = (data.userMobileNumber || "").replace(/\D/g, "");
//   console.log("phone updated:", phone);
//   if (phone) {
//     webengage.user.setAttribute("we_phone", "+91" + phone);
//     console.log("we_phone sent");
//   }
// });

// WebEngage <> Whatsapp opt-in Script <> Kavach Flow

// ─── Utilities ───────────────────────────────────────────────────────────────

function isWebEngageReady() {
  return typeof webengage !== "undefined" && webengage.user;
}

function setWebEngageAttributes(attributes) {
  if (!isWebEngageReady()) return false;
  Object.entries(attributes).forEach(([key, value]) => {
    webengage.user.setAttribute(key, value);
    console.log(`${key} sent:`, value);
  });
  return true;
}

function registerKavachEvent(eventName, handler) {
  window.addEventListener(eventName, (e) => {
    var data = e.detail && e.detail.data;
    console.log(`[${eventName}] WE Data:`, data);
    handler(data);
  });
}

// ─── Event Handlers ──────────────────────────────────────────────────────────

function handleSendOtp(data) {
  if (!data || data.userOptInStatus !== "true" || !data.userMobileNumber) return;

  var attributes = { we_whatsapp_opt_in: true };

  var phone = (data.userMobileNumber || "").replace(/\D/g, "");
  if (phone) attributes["we_phone"] = "+91" + phone;

  setWebEngageAttributes(attributes);
}

// Add new handlers here as needed, e.g.:
// function handleUserLoggedIn(data) {
//   if (!data?.userId) return;
//   setWebEngageAttributes({ we_user_id: data.userId });
// }

// ─── Event Registrations ─────────────────────────────────────────────────────

registerKavachEvent("breeze-send-otp", handleSendOtp);

// Register new events here, e.g.:
// registerKavachEvent("breeze-user-logged-in", handleUserLoggedIn);