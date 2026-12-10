/* Monthly records are stored only in the current browser. Never upload to GitHub. */
window.InsStore=(function(){
  'use strict';
  var KEY='four-insurance-unified-v1';
  function empty(){return {version:1,months:{}};}
  function all(){try{var v=JSON.parse(localStorage.getItem(KEY)||'null');return v&&v.version===1&&v.months&&typeof v.months==='object'?v:empty();}catch(e){return empty();}}
  function validMonth(s){return /^20\d\d-(0[1-9]|1[0-2])$/.test(String(s));}
  function read(m){return validMonth(m)?all().months[m]||null:null;}
  function put(m,patch){if(!validMonth(m))throw Error('고지월 형식이 잘못되었습니다.');var db=all();db.months[m]=Object.assign({},db.months[m]||{},patch,{updatedAt:new Date().toISOString()});localStorage.setItem(KEY,JSON.stringify(db));return db.months[m];}
  function overwrite(db){if(!db||db.version!==1||!db.months||typeof db.months!=='object'||Array.isArray(db.months))throw Error('지원하지 않는 백업 형식');Object.keys(db.months).forEach(function(m){if(!validMonth(m))throw Error('잘못된 월: '+m);});localStorage.setItem(KEY,JSON.stringify(db));}
  return {all:all,read:read,put:put,overwrite:overwrite,validMonth:validMonth};
})();