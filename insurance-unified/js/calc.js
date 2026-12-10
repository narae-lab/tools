/* ============================================================
 * calc.js — 읽어온 고지서 정리·합산
 * 여러 파일의 청구서 페이지를 모아서
 *  - 보험별 당월 금액 (산재는 두 사업장 합산)
 *  - 사업장별로 어떤 파일·페이지가 있는지
 *  - 확인이 필요한 점(경고)
 * 을 만들어 줍니다.
 * ============================================================ */
window.InsApp = window.InsApp || {};

InsApp.calc = (function () {
  var cfg = InsApp.config;

  function summarize(files) {
    var warnings = [];
    var bills = [];          // { fileIdx, page }
    var seen = {};           // 사업장+보험 중복 확인

    files.forEach(function (f, fi) {
      var hasBill = false;
      f.pages.forEach(function (p) {
        if (p.kind !== 'bill') return;
        hasBill = true;
        if (!p.ok) {
          warnings.push('「' + f.name + '」 ' + (p.index + 1) + '페이지(' + p.ins + ')에서 일부 값을 읽지 못했어요. 금액을 직접 확인해주세요.');
        }
        if (p.site && !cfg.sites[p.site]) {
          warnings.push('「' + f.name + '」에 등록되지 않은 사업장관리번호(' + p.site + ')가 있어요. config.js에 추가가 필요해요.');
          return;
        }
        var key = p.site + '|' + p.ins;
        if (seen[key]) {
          warnings.push(cfg.sites[p.site].label + ' ' + p.ins + '보험 청구서가 두 번 들어왔어요(「' + seen[key] + '」, 「' + f.name + '」). 첫 번째 것만 사용했어요.');
          return;
        }
        seen[key] = f.name;
        bills.push({ fileIdx: fi, page: p });
      });
      if (!hasBill) {
        var img = f.pages.every(function (p) { return p.kind === 'image'; });
        warnings.push('「' + f.name + '」에서 청구서 페이지를 찾지 못했어요.' +
          (img ? ' 글자가 없는 이미지형 PDF예요. 공단에서 받은 원본 PDF를 올려주세요.' : ''));
      }
    });

    // 고지월 확인
    var months = {};
    bills.forEach(function (b) { if (b.page.year) months[b.page.year + '-' + b.page.month] = true; });
    var monthKeys = Object.keys(months);
    if (monthKeys.length > 1) warnings.push('서로 다른 고지월이 섞여 있어요: ' + monthKeys.join(', '));
    var first = bills[0] ? bills[0].page : {};

    // 보험별 합계 (산재 = 사업장 합산)
    var amounts = {};
    cfg.insuranceOrder.forEach(function (ins) { amounts[ins] = 0; });
    bills.forEach(function (b) { amounts[b.page.ins] += b.page.amount || 0; });

    // 빠진 보험 확인 (350 사업장은 4종, 356은 산재)
    var need = { '21188959350': cfg.insuranceOrder, '21188959356': ['산재'] };
    Object.keys(need).forEach(function (site) {
      need[site].forEach(function (ins) {
        if (!seen[site + '|' + ins]) warnings.push(cfg.sites[site].label + ' ' + ins + '보험 청구서가 없어요.');
      });
    });

    // 납기일 (가장 이른 날)
    var due = null;
    bills.forEach(function (b) { if (b.page.due && (!due || b.page.due < due)) due = b.page.due; });

    return {
      year: first.year, month: first.month, due: due,
      amounts: amounts, bills: bills, warnings: warnings
    };
  }

  function total(amounts) {
    return Object.keys(amounts).reduce(function (s, k) { return s + (Number(amounts[k]) || 0); }, 0);
  }

  function fmt(n) { return Number(n || 0).toLocaleString('ko-KR'); }

  return { summarize: summarize, total: total, fmt: fmt };
})();
