/* ============================================================
 * pdfBuilder.js — 유첨 / 전체 PDF 만들기 (pdf-lib 사용)
 *  - 유첨 : 사업장별로 청구서(앞장)만 건강→연금→고용→산재 순서로 모음
 *  - 전체 : 사업장별 원본 전체 페이지
 *           (같은 사업장 파일이 여러 개면 하나로 합침:
 *            청구서 페이지 먼저, 나머지 페이지는 파일 순서대로)
 * 원본 PDF 페이지를 그대로 복사하므로 화질·내용이 바뀌지 않습니다.
 * ============================================================ */
window.InsApp = window.InsApp || {};

InsApp.pdfBuilder = (function () {
  var cfg = InsApp.config;
  var order = function (ins) { return cfg.insuranceOrder.indexOf(ins); };

  /* 파일별로 어느 사업장인지 (청구서 페이지 기준) */
  function siteOfFile(file) {
    var b = file.pages.find(function (p) { return p.kind === 'bill' && p.site; });
    return b ? b.site : null;
  }

  async function copyPages(target, file, indexes) {
    var src = await PDFLib.PDFDocument.load(file.bytes, { ignoreEncryption: true });
    var copied = await target.copyPages(src, indexes);
    copied.forEach(function (pg) { target.addPage(pg); });
  }

  /* 유첨: summary.bills → 사업장별 PDF */
  async function buildAttachments(files, summary) {
    var out = [];
    var siteKeys = Object.keys(cfg.sites);
    for (var s = 0; s < siteKeys.length; s++) {
      var site = siteKeys[s];
      var bills = summary.bills
        .filter(function (b) { return b.page.site === site; })
        .sort(function (a, b) { return order(a.page.ins) - order(b.page.ins); });
      if (!bills.length) continue;

      var doc = await PDFLib.PDFDocument.create();
      for (var i = 0; i < bills.length; i++) {
        await copyPages(doc, files[bills[i].fileIdx], [bills[i].page.index]);
      }
      out.push({
        name: cfg.fileNames.attach(summary.year, summary.month, cfg.sites[site].attachSuffix),
        bytes: await doc.save(),
        pageCount: bills.length,
        type: 'attach'
      });
    }
    return out;
  }

  /* 여러 파일을 하나로: 청구서(보험 순서) → 나머지 페이지(파일 순서) */
  async function mergeFiles(fileList) {
    if (fileList.length === 1) return fileList[0].bytes;   // 1개면 원본 그대로
    var doc = await PDFLib.PDFDocument.create();
    var bills = [];
    fileList.forEach(function (f) {
      f.pages.forEach(function (p) { if (p.kind === 'bill') bills.push({ f: f, p: p }); });
    });
    bills.sort(function (a, b) { return order(a.p.ins) - order(b.p.ins); });
    for (var i = 0; i < bills.length; i++) await copyPages(doc, bills[i].f, [bills[i].p.index]);
    for (var j = 0; j < fileList.length; j++) {
      var rest = fileList[j].pages.filter(function (p) { return p.kind !== 'bill'; }).map(function (p) { return p.index; });
      if (rest.length) await copyPages(doc, fileList[j], rest);
    }
    return await doc.save();
  }

  /* 연금 청구서만 들어있는 파일인지 */
  function isPensionOnly(file) {
    var bills = file.pages.filter(function (p) { return p.kind === 'bill'; });
    return bills.length > 0 && bills.every(function (p) { return p.ins === '연금'; });
  }

  /* 국민연금이 별도 파일로 들어왔는지 (화면에 옵션 표시 여부) */
  function hasSeparatePensionFile(files) {
    return files.some(function (f) { return siteOfFile(f) === '21188959350' && isPensionOnly(f); }) &&
           files.some(function (f) { return siteOfFile(f) === '21188959350' && !isPensionOnly(f); });
  }

  /* 전체: separatePension = true 이면 국민연금 단독 파일은 (국민연금)으로 따로 저장 */
  async function buildFulls(files, summary, separatePension) {
    var out = [];
    var siteKeys = Object.keys(cfg.sites);
    for (var s = 0; s < siteKeys.length; s++) {
      var site = siteKeys[s];
      var siteFiles = files.filter(function (f) { return siteOfFile(f) === site; });
      if (!siteFiles.length) continue;

      var main = siteFiles, pension = [];
      if (separatePension && site === '21188959350') {
        pension = siteFiles.filter(isPensionOnly);
        main = siteFiles.filter(function (f) { return !isPensionOnly(f); });
        if (!main.length) { main = pension; pension = []; }
      }
      out.push({
        name: cfg.fileNames.full(summary.year, summary.month, cfg.sites[site].fullSuffix),
        bytes: await mergeFiles(main), type: 'full'
      });
      if (pension.length) {
        out.push({
          name: cfg.fileNames.full(summary.year, summary.month, cfg.fileNames.fullPensionSuffix),
          bytes: await mergeFiles(pension), type: 'full'
        });
      }
    }
    return out;
  }

  return {
    buildAttachments: buildAttachments,
    buildFulls: buildFulls,
    hasSeparatePensionFile: hasSeparatePensionFile
  };
})();
