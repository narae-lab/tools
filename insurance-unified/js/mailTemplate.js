/* ============================================================
 * mailTemplate.js — 메일 제목·본문·표 만들기
 * 9월 발송 메일과 같은 문구·형식입니다.
 * 문구를 바꾸고 싶으면 bodyHtml() 안의 문장만 고치면 됩니다.
 * 아웃룩에 붙여넣을 때 서식이 유지되도록 스타일을 태그에 직접 넣었습니다.
 * ============================================================ */
window.InsApp = window.InsApp || {};

InsApp.mailTemplate = (function () {
  var cfg = InsApp.config;
  var du = InsApp.dateUtil;
  var fmt = function (n) { return InsApp.calc.fmt(n); };

  var BASE = 'font-family:' + cfg.mail.fontFamily + ';font-size:' + cfg.mail.fontSize + ';color:#000;';
  var CELL = 'border:1px solid #000;padding:3px 6px;' + BASE;
  var HEAD = CELL + 'background:#F2F2F2;font-weight:bold;text-align:center;padding:8px 6px;';

  /* 9월 4대보험료 납부금액 송부의 건(10/12 납부) */
  function subject(d) {
    return d.month + '월 4대보험료 납부금액 송부의 건(' + du.md(d.payDate) + ' 납부)';
  }

  /* 당월금액 표 (HTML) */
  function tableHtml(d) {
    var rows = cfg.insuranceOrder.map(function (ins, i) {
      return '<tr>' +
        (i === 0 ? '<td rowspan="5" style="' + CELL + 'text-align:center;width:70px;">사회보험</td>' : '') +
        '<td style="' + CELL + 'text-align:center;width:80px;">' + cfg.tableLabels[ins] + '</td>' +
        '<td style="' + CELL + 'text-align:right;width:120px;">' + fmt(d.amounts[ins]) + '</td></tr>';
    }).join('');
    return '<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;' + BASE + '">' +
      '<tr><td colspan="2" style="' + HEAD + '">구분</td>' +
      '<td style="' + HEAD + '">' + d.year + '년 ' + String(d.month).padStart(2, '0') + '월</td></tr>' +
      rows +
      '<tr><td style="' + CELL + 'text-align:center;font-weight:bold;">합계</td>' +
      '<td style="' + CELL + 'text-align:right;font-weight:bold;">' + fmt(d.total) + '</td></tr>' +
      '</table>';
  }

  /* 표 (일반 텍스트, 엑셀 붙여넣기용 탭 구분) */
  function tableText(d) {
    var lines = ['구분\t\t' + d.year + '년 ' + String(d.month).padStart(2, '0') + '월'];
    cfg.insuranceOrder.forEach(function (ins, i) {
      lines.push((i === 0 ? '사회보험' : '') + '\t' + cfg.tableLabels[ins] + '\t' + fmt(d.amounts[ins]));
    });
    lines.push('\t합계\t' + fmt(d.total));
    return lines.join('\n');
  }

  function submitText(d) {
    return d.submitDate ? du.mdWeek(d.submitDate) : '○/○(○)';
  }

  /* 메일 본문 전체 (HTML) */
  function bodyHtml(d) {
    var p = function (txt) { return '<p style="margin:0;' + BASE + '">' + txt + '</p>'; };
    var blank = p('&nbsp;');
    var submit = d.submitDate ? submitText(d)
      : '<span style="background:#FFF59D;">' + submitText(d) + '</span>';
    return '<div style="' + BASE + '">' +
      p('안녕하세요.') +
      p(cfg.mail.team + ' ' + cfg.mail.senderName + '입니다.') +
      blank +
      p(d.month + '월 4대보험료(' + du.md(d.payDate) + ' 납부) 총 금액 먼저 공유드리며, 관련 고지 내역은 첨부파일로 전달 드립니다.') +
      p('4대보험료 납부 기안은 매출액 및 인건비 자료 반영하여 ' + submit + '까지 상신 예정입니다.') +
      blank +
      p('<b><u>총 납부금액:&nbsp; ' + fmt(d.total) + '원</u></b>') +
      blank +
      tableHtml(d) +
      blank + blank +
      p('감사합니다.') +
      p(cfg.mail.senderName + ' 드림') +
      '</div>';
  }

  /* 메일 본문 (일반 텍스트, 서식 미지원 프로그램용) */
  function bodyText(d) {
    return [
      '안녕하세요.',
      cfg.mail.team + ' ' + cfg.mail.senderName + '입니다.',
      '',
      d.month + '월 4대보험료(' + du.md(d.payDate) + ' 납부) 총 금액 먼저 공유드리며, 관련 고지 내역은 첨부파일로 전달 드립니다.',
      '4대보험료 납부 기안은 매출액 및 인건비 자료 반영하여 ' + submitText(d) + '까지 상신 예정입니다.',
      '',
      '총 납부금액:  ' + fmt(d.total) + '원',
      '',
      tableText(d),
      '',
      '감사합니다.',
      cfg.mail.senderName + ' 드림'
    ].join('\n');
  }

  return { subject: subject, tableHtml: tableHtml, tableText: tableText, bodyHtml: bodyHtml, bodyText: bodyText };
})();
