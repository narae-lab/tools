/* ============================================================
 * clipboard.js — 복사 / 다운로드
 * 서식 있는 HTML로 복사해서 아웃룩에 붙여넣어도 표 모양이 유지됩니다.
 * ============================================================ */
window.InsApp = window.InsApp || {};

InsApp.clipboard = (function () {
  /* 화면에 잠깐 붙였다가 선택해서 복사 (가장 호환성 좋은 방식) */
  function copyBySelection(html) {
    var box = document.createElement('div');
    box.contentEditable = 'true';
    box.style.cssText = 'position:fixed;left:-9999px;top:0;background:#fff;';
    box.innerHTML = html;
    document.body.appendChild(box);
    var range = document.createRange();
    range.selectNodeContents(box);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    sel.removeAllRanges();
    document.body.removeChild(box);
    return ok;
  }

  async function copyHtml(html, plain) {
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' })
        })]);
        return true;
      }
    } catch (e) { /* 아래 방식으로 재시도 */ }
    return copyBySelection(html);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      return copyBySelection(text.replace(/&/g, '&amp;').replace(/</g, '&lt;'));
    }
  }

  function download(name, bytes) {
    var blob = new Blob([bytes], { type: 'application/pdf' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
  }

  return { copyHtml: copyHtml, copyText: copyText, download: download };
})();
