function validateAndCalculate() {
  const purchaseDateInput = document.getElementById("purchaseDate");
  const systemPriceInput = document.getElementById("systemPrice");
  const resultEl = document.getElementById("result");

  if (!purchaseDateInput || !systemPriceInput || !resultEl) return;

  const purchaseDate = purchaseDateInput.value;
  const systemPrice = Number(systemPriceInput.value);

  if (!purchaseDate || !systemPrice) {
    alert("Please fill in all required fields before calculating.");
    return;
  }

  const enteredDate = new Date(purchaseDate);
  const today = new Date();

  enteredDate.setHours(0,0,0,0);
  today.setHours(0,0,0,0);

  if (enteredDate > today) {
    alert("Purchase date cannot be in the future.");
    return;
  }

  calculateBuyback(enteredDate, systemPrice, resultEl);
}

function calculateBuyback(purchaseDate, systemPrice, resultEl) {
  const today = new Date();
  today.setHours(0,0,0,0);

  const daysElapsed = Math.max(
    0,
    Math.floor((today - purchaseDate) / 86400000)
  );

  const fullMonths = Math.floor(daysElapsed / 30);
  const remainingDays = daysElapsed % 30;

  const valueAfter12 = systemPrice * 0.88;

  const depreciationFactor =
    Math.pow(0.95, fullMonths + remainingDays / 30);

  const valueAfterReducing =
    systemPrice * depreciationFactor;

  const finalBuyback =
    Math.max(
      0,
      Math.min(valueAfter12, valueAfterReducing)
    );

  resultEl.innerHTML = `
    <div>
      <span style="color:#0D77B6;"><strong>Total Days:</strong></span> ${daysElapsed},
      <span style="color:#0D77B6;"><strong>Months:</strong></span> ${fullMonths},
      <span style="color:#0D77B6;"><strong>Remaining Days:</strong></span> ${remainingDays}<br>
      <span style="color:#0D77B6;"><strong>Maximum Buyback Value:</strong></span>
      ₹${finalBuyback.toFixed(2)}
    </div>
  `;
}