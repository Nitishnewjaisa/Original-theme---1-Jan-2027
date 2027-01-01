/* Spare parts collection page: apply filters/sort on change, open the filter panel on phones. */
(function () {
  var root = document.querySelector("[data-njpc]");
  if (!root) return;
  root.classList.add("njpc--js");
  var form = root.querySelector("[data-njpc-form]");
  var toggle = root.querySelector("[data-njpc-toggle]");
  var panel = root.querySelector("[data-njpc-filters]");
  if (toggle && panel) {
    toggle.addEventListener("click", function () {
      toggle.setAttribute("aria-expanded", String(panel.classList.toggle("is-open")));
    });
  }
  if (!form) return;
  function apply() {
    var params = new URLSearchParams();
    new FormData(form).forEach(function (value, key) {
      if (value !== "") params.append(key, value);
    });
    var sort = root.querySelector("[name=sort_by]");
    if (sort && sort.value === sort.getAttribute("data-default")) params.delete("sort_by");
    var view = new URLSearchParams(window.location.search).get("view");
    if (view) params.set("view", view);
    var query = params.toString();
    window.location.href = form.getAttribute("action") + (query ? "?" + query : "");
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); apply(); });
  root.addEventListener("change", function (e) {
    if (e.target.matches("[data-njpc-auto]")) apply();
  });
})();
