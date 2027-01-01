/* ================================================================
   NewJaisa — Student Experience
   File    : assets/student-landing.js
   Purpose : Landing page detection ONLY.
             Reads data-college off the supported landing-page root and
             automatically saves the student cookie on load.
             Nothing else — no rendering, no config lookups.
   Exposes : window.StudentLanding
   Requires: student-cookie.js must load before this file.
   ================================================================ */

window.StudentLanding = (function () {
  'use strict';

  var PAGE_SELECTOR = '.njc-page[data-college], .ncp-page[data-college]';

  function init() {
    if (!window.NJStudentCookie) return;

    var pageRoot = document.querySelector(PAGE_SELECTOR);
    if (!pageRoot) return;

    var collegeCode = pageRoot.getAttribute('data-college');
    if (!collegeCode) return;

    window.NJStudentCookie.set(collegeCode);
    window.NJStudentCookie.setLandingEntry();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    init: init
  };
})();
