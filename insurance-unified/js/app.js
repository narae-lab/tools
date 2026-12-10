/* ============================================================
 * app.js — 화면 연결
 * 업로드 → 읽기(pdfParser) → 정리(calc) → 메일(mailTemplate) / PDF(pdfBuilder)
 * ============================================================ */
(function () {
  var cfg = InsApp.config, du = InsApp.dateUtil, calc = InsApp.calc;
  var mail = InsApp.mailTemplate, builder = InsApp.pdfBuilder, clip = InsApp.clipboard;
  var $ = function (id) { return document.getElementById(id); };

  var state = { files: [], summary: null, amounts: {}, payDate: null, submitDate: null, outputs: [] };

  /* ---------- 업로드 ---------- */
  var drop = $('drop');
  $('fileInput').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
  });
  drop.addEventListener('drop', function (e) { addFiles(e.dataTransfer.files); });
  $('resetBtn').addEventListener('click', function () {
    state.files = []; state.summary = null; state.submitDate = null;
    $('submitDate').value = '';
    render();
  });

  async function addFiles(list) {
    var pdfs = Array.prototype.filter.call(list, function (f) { return /\.pdf$/i.test(f.name); });
    if (!pdfs.length) { toast('PDF 파일만 올릴 수 있어요'); return; }
    toast('고지서를 읽는 중이에요…');
    for (var i = 0; i < pdfs.length; i++) {
      try {
        state.files.push(await InsApp.pdfParser.parseFile(pdfs[i]));
      } catch (err) {
        console.error(err);
        toast('「' + pdfs[i].name + '」을 읽지 못했어요');
      }
    }
    state.summary = calc.summarize(state.files);
    state.amounts = Object.assign({}, state.summary.amounts);
    state.payDate = state.summary.due ? du.shiftWeekend(state.summary.due) : null;
    await render();
    window.InsDraft.onPdfLoaded(state.summary);
    toast(state.summary.warnings.length ? '다 읽었어요. 노란 칸의 확인사항을 봐주세요' : '다 읽었어요');
  }

  /* ---------- 화면 그리기 ---------- */
  async function render() {
    renderFileList();
    var s = state.summary;
    $('resetBtn').hidden = !state.files.length;
    renderWarnings(s ? s.warnings : []);
    var ready = s && s.bills.length && s.year;
    $('result').hidden = !ready;
    if (!ready) return;

    renderSummary();
    $('payDate').value = du.toInput(state.payDate);
    $('pensionOpt').hidden = !builder.hasSeparatePensionFile(state.files);
    renderMail();
    await renderPdfs();
  }

  function renderFileList() {
    $('fileList').innerHTML = state.files.map(function (f) {
      var tags = f.pages.map(function (p) {
        if (p.kind === 'bill') {
          var site = cfg.sites[p.site] ? cfg.sites[p.site].attachSuffix : '?';
          return '<span class="tag' + (p.ok ? '' : ' bad') + '">' + site + ' ' + p.ins + '</span>';
        }
        return '';
      }).join('');
      var etc = f.pages.filter(function (p) { return p.kind !== 'bill'; }).length;
      return '<li><span class="fname">' + esc(f.name) + '</span>' + tags +
        (etc ? '<span class="tag gray">기타 ' + etc + '쪽</span>' : '') + '</li>';
    }).join('');
  }

  function renderWarnings(list) {
    var box = $('warnings');
    box.hidden = !list.length;
    box.innerHTML = list.length ? '<b>확인이 필요해요</b><ul>' +
      list.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '';
  }

  function renderSummary() {
    var s = state.summary;
    $('sumMonth').textContent = s.year + '년 ' + String(s.month).padStart(2, '0') + '월';
    $('sumBody').innerHTML = cfg.insuranceOrder.map(function (ins) {
      return '<tr><th>' + cfg.tableLabels[ins] + '</th><td><input data-ins="' + ins +
        '" inputmode="numeric" value="' + calc.fmt(state.amounts[ins]) + '"></td></tr>';
    }).join('');
    $('sumTotal').textContent = calc.fmt(calc.total(state.amounts));

    // 산재 사업장별 내역 (참고)
    var parts = s.bills.filter(function (b) { return b.page.ins === '산재'; }).map(function (b) {
      return cfg.sites[b.page.site].attachSuffix + ' ' + calc.fmt(b.page.amount);
    });
    $('billInfo').textContent = parts.length > 1 ? '산재보험 = ' + parts.join(' + ') : '';

    Array.prototype.forEach.call($('sumBody').querySelectorAll('input'), function (inp) {
      inp.addEventListener('change', function () {
        var n = Number(inp.value.replace(/[^\d]/g, '')) || 0;
        state.amounts[inp.dataset.ins] = n;
        inp.value = calc.fmt(n);
        $('sumTotal').textContent = calc.fmt(calc.total(state.amounts));
        renderMail();
        window.InsDraft.onAmountEdited();
      });
    });
  }

  function mailData() {
    var s = state.summary;
    return {
      year: s.year, month: s.month, amounts: state.amounts, total: calc.total(state.amounts),
      payDate: state.payDate || new Date(), submitDate: state.submitDate
    };
  }

  function renderMail() {
    var d = mailData();
    $('recip').textContent = '받는 사람: ' + cfg.mail.toNote + '  ·  참조: ' + cfg.mail.ccNote;
    $('subject').textContent = mail.subject(d);
    $('mailPreview').innerHTML = mail.bodyHtml(d);
  }

  async function renderPdfs() {
    var s = state.summary;
    var sep = $('separatePension').checked;
    var attach = await builder.buildAttachments(state.files, s);
    var fulls = await builder.buildFulls(state.files, s, sep);
    state.outputs = attach.concat(fulls);
    var li = function (o, i) {
      return '<li><div>' + esc(o.name) + (o.pageCount ? ' <span class="meta">(' + o.pageCount + '쪽)</span>' : '') +
        '</div><button class="btn small" data-dl="' + i + '">다운로드</button></li>';
    };
    $('attachList').innerHTML = state.outputs.map(function (o, i) { return o.type === 'attach' ? li(o, i) : ''; }).join('');
    $('fullList').innerHTML = state.outputs.map(function (o, i) { return o.type === 'full' ? li(o, i) : ''; }).join('');
  }

  /* ---------- 입력 변경 ---------- */
  $('payDate').addEventListener('change', function (e) {
    state.payDate = du.fromInput(e.target.value); renderMail(); window.InsDraft.onAmountEdited();
  });
  $('submitDate').addEventListener('change', function (e) {
    state.submitDate = du.fromInput(e.target.value); renderMail(); window.InsDraft.onAmountEdited();
  });
  $('separatePension').addEventListener('change', renderPdfs);

  /* ---------- 복사 / 다운로드 ---------- */
  document.addEventListener('click', async function (e) {
    var c = e.target.closest('[data-copy]');
    if (c) {
      var d = mailData(), ok = false;
      if (c.dataset.copy === 'subject') ok = await clip.copyText(mail.subject(d));
      if (c.dataset.copy === 'body') ok = await clip.copyHtml(mail.bodyHtml(d), mail.bodyText(d));
      if (c.dataset.copy === 'table') ok = await clip.copyHtml(mail.tableHtml(d), mail.tableText(d));
      toast(ok ? '복사했어요. 아웃룩에 Ctrl+V 하세요' : '복사에 실패했어요. 미리보기를 직접 드래그해서 복사해주세요');
      return;
    }
    var dl = e.target.closest('[data-dl]');
    if (dl) { var o = state.outputs[Number(dl.dataset.dl)]; clip.download(o.name, o.bytes); }
  });
  $('downloadAll').addEventListener('click', function () {
    state.outputs.forEach(function (o, i) { setTimeout(function () { clip.download(o.name, o.bytes); }, i * 400); });
    toast(state.outputs.length + '개 파일을 내려받아요 (여러 파일 허용 창이 뜨면 "허용")');
  });

  window.InsDraft.init(function () {
    if (!state.summary || !state.summary.year || !state.summary.month) return null;
    return {month: state.summary.year + '-' + String(state.summary.month).padStart(2,'0'),
      amounts: Object.assign({}, state.amounts), payDate: du.toInput(state.payDate),
      submitDate: du.toInput(state.submitDate), warnings: state.summary.warnings.slice(),
      parts: state.summary.bills.filter(function (b) { return b.page.ins === '산재'; })
        .map(function (b) { return {site: b.page.site, amount: b.page.amount}; })};
  });

  /* ---------- 기타 ---------- */
  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
})();
