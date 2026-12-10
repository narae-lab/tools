/* ============================================================
 * dateUtil.js — 날짜 계산/표시
 * ============================================================ */
window.InsApp = window.InsApp || {};

InsApp.dateUtil = (function () {
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  /* 토·일이면 다음 월요일로 (공휴일은 판단하지 않음 → 화면에서 직접 수정) */
  function shiftWeekend(date) {
    var d = new Date(date.getTime());
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return d;
  }

  /* Date → "11/10" */
  function md(date) {
    return (date.getMonth() + 1) + '/' + date.getDate();
  }

  /* Date → "11/10(화)" */
  function mdWeek(date) {
    return md(date) + '(' + WEEK[date.getDay()] + ')';
  }

  /* Date → "2026-11-10" (input[type=date] 값) */
  function toInput(date) {
    if (!date) return '';
    return date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  }

  /* "2026-11-10" → Date (없으면 null) */
  function fromInput(str) {
    if (!str) return null;
    var p = str.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }

  return { shiftWeekend: shiftWeekend, md: md, mdWeek: mdWeek, toInput: toInput, fromInput: fromInput };
})();
