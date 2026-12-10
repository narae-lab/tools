/* ============================================================
 * config.js — 설정값 모음
 * 사업장 번호, 파일명 규칙, 메일 문구에 들어가는 이름 등
 * "바뀔 수 있는 값"은 전부 여기서만 고치면 됩니다.
 * ============================================================ */
window.InsApp = window.InsApp || {};

InsApp.config = {
  /* 사업장관리번호 → 사업장 구분
   * attachSuffix : 유첨 파일명 괄호 안 이름
   * fullSuffix   : 전체 파일명 괄호 안 이름 */
  sites: {
    '21188959350': { key: 'jeonsa',   label: '전사(350)',     attachSuffix: '전사',     fullSuffix: '전사' },
    '21188959356': { key: 'hyunjang', label: '현장산재(356)', attachSuffix: '현장산재', fullSuffix: '산재보험' }
  },

  /* 보험 순서 (유첨 PDF 페이지 순서, 메일 표 순서) */
  insuranceOrder: ['건강', '연금', '고용', '산재'],

  /* 메일 표에 표시할 이름 */
  tableLabels: { '건강': '건강보험', '연금': '국민연금', '고용': '고용보험', '산재': '산재보험' },

  /* 파일명 규칙 (폴더 사진 기준)
   *  - 유첨: 유첨.26년 10월 4대보험료(전사).pdf   ← 연도 2자리, 월 2자리
   *  - 전체: 2026년 10월 4대보험료(전사).pdf      ← 연도 4자리, 월 0 없이 */
  fileNames: {
    attach: function (y, m, suffix) {
      return '유첨.' + String(y).slice(2) + '년 ' + String(m).padStart(2, '0') + '월 4대보험료(' + suffix + ').pdf';
    },
    full: function (y, m, suffix) {
      return y + '년 ' + m + '월 4대보험료(' + suffix + ').pdf';
    },
    fullPensionSuffix: '국민연금'   // 국민연금을 따로 저장할 때 괄호 이름
  },

  /* 메일 관련 */
  mail: {
    team: 'HR팀',
    senderName: '정나래',
    fontFamily: "'맑은 고딕', 'Malgun Gothic', sans-serif",
    fontSize: '10pt',
    /* 화면에 참고용으로만 표시 (메일 본문에는 안 들어감) */
    toNote: '서승우, 주아름, 윤승아 (재무팀)',
    ccNote: '양민아, 안현아 (HR팀)'
  }
};
