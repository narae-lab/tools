/* ============================================================
 * pdfParser.js — 고지서 PDF 읽기
 * 각 페이지를 "청구서(앞장) / 산출내역 / 기타"로 구분하고
 * 청구서 페이지에서 보험 종류, 사업장, 고지월, 금액, 납기일을 뽑습니다.
 * (공단 고지서 양식이 바뀌면 이 파일의 정규식만 고치면 됩니다.)
 * ============================================================ */
window.InsApp = window.InsApp || {};

InsApp.pdfParser = (function () {
  /* pdf.worker.min.js 를 <script>로 미리 불러왔기 때문에
   * 별도 워커 없이 화면 안에서 처리됩니다 (더블클릭 실행 시에도 동작). */
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
  }

  var RE = {
    bill:   /(건강|연금|고용|산재)보험료\s*자동이체\s*청구서/,
    ym:     /(\d{4})년\s*(\d{1,2})월\s*(?:건강|연금|고용|산재)보험료\s*고지내역/,
    site:   /사업장관리번호\s*(\d{11})/,
    amount: /납부할\s*금액[^\d]{0,15}([\d,]+)\s*원/,
    due:    /납기내인출일\s*(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일/,
    detail: /산출내역/
  };

  function toNumber(s) { return Number(String(s).replace(/,/g, '')); }

  /* 페이지 1장의 텍스트 → 분석 결과 */
  function parsePageText(text, index) {
    var t = text.replace(/\s+/g, ' ');
    var page = { index: index, kind: 'other' };
    var m = t.match(RE.bill);

    if (m) {
      page.kind = 'bill';
      page.ins = m[1];
      var ym = t.match(RE.ym);
      var site = t.match(RE.site);
      var amt = t.match(RE.amount);
      var due = t.match(RE.due);
      if (ym)   { page.year = Number(ym[1]); page.month = Number(ym[2]); }
      if (site) { page.site = site[1]; }
      if (amt)  { page.amount = toNumber(amt[1]); }
      if (due)  { page.due = new Date(Number(due[1]), Number(due[2]) - 1, Number(due[3])); }
      page.ok = !!(ym && site && amt && due);
    } else if (RE.detail.test(t)) {
      page.kind = 'detail';
    } else if (t.length < 20) {
      page.kind = 'image';   // 글자가 거의 없는 페이지 (이미지형 PDF)
    }
    return page;
  }

  /* File 객체 1개 → { name, bytes, pages[] } */
  async function parseFile(file) {
    var bytes = new Uint8Array(await file.arrayBuffer());
    // pdf.js 가 버퍼를 가져가므로 복사본을 넘김 (원본은 PDF 만들 때 다시 사용)
    var doc = await pdfjsLib.getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
    var pages = [];
    for (var i = 1; i <= doc.numPages; i++) {
      var page = await doc.getPage(i);
      var tc = await page.getTextContent();
      var text = tc.items.map(function (it) { return it.str; }).join(' ');
      pages.push(parsePageText(text, i - 1));
    }
    await doc.destroy();
    return { name: file.name, bytes: bytes, pages: pages };
  }

  return { parseFile: parseFile, parsePageText: parsePageText };
})();
