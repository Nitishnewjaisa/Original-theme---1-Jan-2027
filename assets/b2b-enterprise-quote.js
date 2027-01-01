// 🔗 GOOGLE APPS SCRIPT URL — unchanged, this is your live deployment.
// Just upgrade the Apps Script code behind this same URL using
// Code-LIVE.gs (redeploying a new version keeps this URL the same).
const scriptURL = "https://script.google.com/macros/s/AKfycbyg6i_wE5Kg4RcwqJdM8vGrqrbzw7Af0QXl_w-8XHzr_8-21Qq0gD7OnhE4Ev_ygwDI/exec";

// ================= FORMAT FUNCTION =================
function fmtINR(n) {
  if (n >= 10000000) return '₹' + (n/10000000).toFixed(1) + ' Cr';
  if (n >= 100000)   return '₹' + (n/100000).toFixed(1) + ' L';
  return '₹' + n.toLocaleString('en-IN');
}

// ================= UPDATE SAVINGS =================
function updateSavings() {
  const qtyInput = document.getElementById('qty');
  if (!qtyInput) return;

  const qty = parseInt(qtyInput.value) || 1;
  let disc = 0;

  if (qty >= 500) { disc = .15; }
  else if (qty >= 100) { disc = .12; }
  else if (qty >= 50) { disc = .08; }
  else if (qty >= 10) { disc = .05; }

  document.getElementById('qty-disc').textContent = qty + " Quantity";

  const sel = document.querySelector('#tiles .tile.on');
  const njBase = sel ? parseInt(sel.dataset.nj) : 21000;
  const nwBase = sel ? parseInt(sel.dataset.new) : 45000;

  const saving = (nwBase - Math.round(njBase * (1 - disc))) * qty;
  const pct = Math.round(saving / (nwBase * qty) * 100);

  document.getElementById('sv-amt').textContent = fmtINR(saving);
  document.getElementById('sv-pct').textContent = pct + '%';

  updateLinks();
}

// ================= TILE SELECTION =================
function toggleTile(el) {
  document.querySelectorAll('#tiles .tile').forEach(t => t.classList.remove('on'));
  el.classList.add('on');
  updateSavings();
}

// ================= QUANTITY CHANGE =================
function changeQty(d) {
  const el = document.getElementById('qty');
  const steps = [1,5,10,20,50,100,200,500,1000];
  let cur = parseInt(el.value) || 1;

  let idx = steps.findIndex(s => s >= cur);

  if (d > 0) idx = Math.min(steps.length - 1, (idx < 0 ? steps.length - 1 : idx) + 1);
  else idx = Math.max(0, idx <= 0 ? 0 : idx - 1);

  el.value = steps[idx];
  updateSavings();
}

// ================= UPDATE LINKS =================
function updateLinks() {
  const name = document.getElementById('name').value;
  const company = document.getElementById('company').value;
  const qty = document.getElementById('qty').value;
  const devices = document.querySelector('#tiles .tile.on')?.dataset.v || 'Laptops';

  const msg = encodeURIComponent(`Hi NewJaisa Team, I'm ${name} from ${company}. I need a quote for ${qty} ${devices}.`);

  document.getElementById('wa-link').href = `https://wa.me/919535698866?text=${msg}`;
  document.getElementById('email-link').href = `mailto:business@newjaisa.com?subject=Quote Request&body=${msg}`;
}

// ================= CLEAR ERROR =================
function clearErr(el, fId) {
  document.getElementById(fId).classList.remove('has-err');
}

// ================= FORM SUBMIT =================
function submitForm(e) {
  e.preventDefault();

  const btn = document.getElementById('submit-btn');

  const name = document.getElementById('name').value.trim();
  const company = document.getElementById('company').value.trim();
  const email = document.getElementById('email').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const industry = document.getElementById('industry').value;

  // ✅ VALIDATIONS
  if (!company) {
    alert("Please enter your company name");
    return;
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email)) {
    alert("Please enter a valid email address");
    return;
  }

  if (!phone) {
    alert("Please enter your phone number");
    return;
  }

  if (!industry || industry === "Select your industry") {
    alert("Please select your industry");
    return;
  }

  btn.textContent = "Processing...";

  const selectedTile = document.querySelector('#tiles .tile.on');

  const data = {
    name: name,
    company: company,
    email: email,
    phone: phone,
    industry: industry,
    device: selectedTile ? selectedTile.dataset.v : 'Laptops',
    quantity: document.getElementById('qty').value
  };

  const formData = new FormData();
  formData.append("name", data.name);
  formData.append("company", data.company);
  formData.append("email", data.email);
  formData.append("phone", data.phone);
  formData.append("industry", data.industry);
  formData.append("device", data.device);
  formData.append("quantity", data.quantity);

  const storedParams = localStorage.getItem("utm_params") || "";
  const cleanUrl = window.location.origin + window.location.pathname;
  const finalURL = storedParams ? cleanUrl + storedParams : window.location.href;
  formData.append("page_url", finalURL);

  let referrer = document.referrer || "Direct";
  formData.append("referrer", referrer);

  fetch(scriptURL, {
    method: "POST",
    body: formData
  })
  .then(response => response.json())
  .then(result => {
    console.log("Submit result:", result);

    if (result.sheetSuccess) {
      document.getElementById('quoteForm').style.display = 'none';
      document.getElementById('success').style.display = 'flex';

      document.getElementById('s-email').textContent = data.email;
      document.getElementById('s-ref').textContent =
        'NJ-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    } else {
      alert("Something went wrong saving your request. Please try again or reach us on WhatsApp.");
    }

    if (!result.zohoSuccess) {
      console.warn("Zoho CRM lead creation failed:", result.zohoError);
    }

    btn.textContent = "Submit Quote Request →";
  })
  .catch(error => {
    console.error("Error:", error);
    alert("Something went wrong. Please try again.");
    btn.textContent = "Submit Quote Request →";
  });
}

// ================= RESET =================
function resetForm() {
  location.reload();
}

// ================= INIT =================
window.addEventListener('DOMContentLoaded', function () {
  updateSavings();

  const form = document.getElementById('quoteForm');
  if (form) {
    form.addEventListener('submit', submitForm);
  }
});