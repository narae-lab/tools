window.InsDraft=(function(){
'use strict';
var $=function(id){return document.getElementById(id);};
var store=window.InsStore, getter=null, current='', salesParsed=false;
var ins=['건강','연금','고용','산재'];
var labels={건강:'건강보험',연금:'국민연금',고용:'고용보험',산재:'산재보험'};
var brands=[['paul','폴바셋 (커피유통 포함)'],['il','일뽀르노'],['cj','크리스탈제이드']];
function fmt(n){return Number(n||0).toLocaleString('ko-KR');}
function num(v){return Number(String(v||'').replace(/[^\d-]/g,''))||0;}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function prev(m){var a=m.split('-').map(Number);return a[1]===1?(a[0]-1)+'-12':a[0]+'-'+String(a[1]-1).padStart(2,'0');}
function validInsurance(r){return !!(r&&r.insurance&&r.insurance.status==='confirmed');}
function total(a){return ins.reduce(function(s,k){return s+num(a&&a[k]);},0);}
function change(cur,old){if(old===null)return '—';var dif=cur-old;return (dif>0?'+':'')+fmt(dif);}
function rate(cur,old){if(old===null||!old)return '—';return ((cur-old)/old*100).toFixed(2)+'%';}
function notify(id,s){$(id).textContent=s;}
function view(v){['mail','draft','archive'].forEach(function(n){$(n+'View').hidden=n!==v;});document.querySelectorAll('[data-view]').forEach(function(b){b.classList.toggle('active',b.dataset.view===v);});if(v==='archive')archive();if(v==='draft')load(false);}
function init(fn){getter=fn;document.querySelectorAll('[data-view]').forEach(function(b){b.addEventListener('click',function(){view(b.dataset.view);});});
 $('saveInsuranceBtn').addEventListener('click',saveInsurance);
 $('loadDraftBtn').addEventListener('click',function(){load(true);});$('draftMonth').addEventListener('change',function(){load(false);});
 $('parseSalesBtn').addEventListener('click',parseSales);
 $('salesPaste').addEventListener('input',function(){salesParsed=false;notify('salesStatus','매출 텍스트가 수정되었습니다. 다시 자동 인식해 주세요.');});
 $('financeBody').addEventListener('input',function(e){if(e.target.matches('[data-cost]')){saveFinance(false);preview();}});
 $('reviewFields').addEventListener('input',function(){saveFinance(false);preview();});
 $('draftNote').addEventListener('input',function(){saveFinance(false);preview();});
 $('saveDraftBtn').addEventListener('click',function(){saveFinance(true);});
 $('copyDraftBtn').addEventListener('click',copyDraft);
 $('copyLegacyDraftBtn').addEventListener('click',copyLegacyDraft);
 $('printDraftBtn').addEventListener('click',function(){if(!canOutput())return;window.print();});
 $('exportBackupBtn').addEventListener('click',backup);
 $('importBackupInput').addEventListener('change',restore);
 var d=new Date();$('draftMonth').value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
 load(false);
}
function onPdfLoaded(s){if(!s||!s.year||!s.month)return;current=s.year+'-'+String(s.month).padStart(2,'0');$('draftMonth').value=current;onAmountEdited();}
function onAmountEdited(){var x=getter&&getter();if(!x)return;var rec=store.read(x.month);notify('saveState',rec&&validInsurance(rec)?'이 달 확정 저장 기록이 있습니다. 변경 후 다시 저장해야 기안에 반영됩니다.':'확정 저장 전');}
function saveInsurance(){var a=getter&&getter();if(!a){alert('고지서 PDF를 먼저 올려주세요.');return;}
 if(a.warnings.some(function(w){return w.indexOf('서로 다른 고지월')!==-1;})){alert('서로 다른 고지월이 섞여 있습니다. 같은 고지월 자료만 다시 올려주세요.');return;}
 if(a.warnings.length&&!confirm('고지서 확인 경고가 '+a.warnings.length+'건 있습니다. 실제 금액과 고지월을 검토하셨나요?'))return;
 var old=store.read(a.month);
 if(old&&validInsurance(old)&&!confirm(a.month+' 확정 보험료가 이미 있습니다. 기존 기록을 덮어쓸까요?'))return;
 if(!confirm(a.month+' 보험료 '+fmt(total(a.amounts))+'원을 확정 저장할까요?'))return;
 try{store.put(a.month,{insurance:{status:'confirmed',amounts:a.amounts,parts:a.parts,payDate:a.payDate,submitDate:a.submitDate,confirmedAt:new Date().toISOString()}});notify('saveState',a.month+' 저장 완료');}catch(e){alert('저장 실패: '+e.message+'\n브라우저 저장 공간 또는 보안 설정을 확인하세요.');}
}
function salesObj(raw){var entries={};var matches=[];raw.split(/\r?\n/).forEach(function(line){var m=line.match(/(?:^|[-•\s])\s*(폴\s*바셋|커피\s*유통|일\s*뽀르노|크리스탈\s*제이드|싱하\s*식당\s*샤브|상하\s*샤브)\s*[:：]\s*([\d,]+)\s*(?:원)?/);if(m){var k=m[1].replace(/\s/g,'');(entries[k]||(entries[k]=[])).push(num(m[2]));matches.push(k);}});
 var keys=['폴바셋','커피유통','일뽀르노','크리스탈제이드'];var problem=keys.filter(function(k){return !entries[k]||entries[k].length!==1;});
 return {sales:{paul:(entries['폴바셋']||[0])[0]+(entries['커피유통']||[0])[0],il:(entries['일뽀르노']||[0])[0],cj:(entries['크리스탈제이드']||[0])[0]},valid:problem.length===0,problems:problem,ignored:(entries['싱하식당샤브']||[]).concat(entries['상하샤브']||[]).length};}
function parseSales(){var s=salesObj($('salesPaste').value);if(!s.valid){salesParsed=false;notify('salesStatus','필수 항목 누락·중복: '+s.problems.join(', ')+' — 저장하지 않았습니다.');return;}
 salesParsed=true;brands.forEach(function(b){var e=document.querySelector('[data-sales="'+b[0]+'"]');if(e)e.value=fmt(s.sales[b[0]]);});
 notify('salesStatus','인식 완료 · 폴바셋에 커피유통 합산 · 싱하식당 샤브 제외');saveFinance(false);preview();}
function draftValues(){var sales={},costs={},notes={};brands.forEach(function(b){sales[b[0]]=num(document.querySelector('[data-sales="'+b[0]+'"]').value);costs[b[0]]=num(document.querySelector('[data-cost="'+b[0]+'"]').value);});ins.forEach(function(i){notes[i]=$('note_'+i).value;});return {sales:sales,costs:costs,notes:notes,overall:$('draftNote').value,source:$('salesPaste').value,salesValidated:salesParsed};}
function saveFinance(manual){var m=$('draftMonth').value;if(!store.validMonth(m))return;try{store.put(m,{draft:draftValues()});if(manual)notify('draftStatus',m+' 기안 입력자료 저장 완료');}catch(e){if(manual)alert('저장 실패: '+e.message);}}
function load(showMessage){var m=$('draftMonth').value;if(!store.validMonth(m))return;current=m;var r=store.read(m)||{},dr=r.draft||{};salesParsed=!!dr.salesValidated;
 $('salesPaste').value=dr.source||'';$('draftNote').value=dr.overall||'';
 $('financeBody').innerHTML=brands.map(function(b){return '<tr><th>'+b[1]+'</th><td><input data-sales="'+b[0]+'" value="'+fmt((dr.sales||{})[b[0]])+'" readonly title="메일을 붙여넣은 뒤 자동 인식하세요"></td><td><input inputmode="numeric" data-cost="'+b[0]+'" value="'+fmt((dr.costs||{})[b[0]])+'"></td></tr>';}).join('');
 $('reviewFields').innerHTML=ins.map(function(i){return '<label class="field-block">'+labels[i]+' 증감 사유<textarea rows="2" id="note_'+i+'">'+esc((dr.notes||{})[i]||'')+'</textarea></label>';}).join('');
 $('financeBody').querySelectorAll('[data-cost]').forEach(function(el){el.addEventListener('change',function(){el.value=fmt(num(el.value));saveFinance(false);preview();});});
 var ok=validInsurance(r);notify('draftStatus',ok?m+' 보험료 확정 기록을 불러왔습니다.':m+' 확정 보험료가 없습니다. 메일 작성 탭에서 먼저 저장하세요.');
 notify('salesStatus',salesParsed?'저장된 매출 인식 결과를 불러왔습니다.':'매출 메일을 붙여넣고 자동 인식하세요.');
 compare();preview();if(showMessage&&!ok)alert(m+' 보험료가 확정 저장되지 않았습니다.');}
function compare(){var m=$('draftMonth').value,r=store.read(m)||{},p=store.read(prev(m))||{},a=validInsurance(r)?r.insurance.amounts:null,b=validInsurance(p)?p.insurance.amounts:null;
 $('insuranceCompare').innerHTML=ins.map(function(i){var c=a?num(a[i]):null,o=b?num(b[i]):null;return '<tr><th>'+labels[i]+'</th><td>'+ (o===null?'미저장':fmt(o)) +'</td><td>'+(c===null?'미저장':fmt(c))+'</td><td>'+(c===null?'—':change(c,o))+'</td><td>'+(c===null?'—':rate(c,o))+'</td></tr>';}).join('');
 $('insuranceFoot').innerHTML='<tr><th>합계</th><th>'+(b?fmt(total(b)):'미저장')+'</th><th>'+(a?fmt(total(a)):'미저장')+'</th><th>'+(a?change(total(a),b?total(b):null):'—')+'</th><th>'+(a?rate(total(a),b?total(b):null):'—')+'</th></tr>';}
function canOutput(){var r=store.read($('draftMonth').value);if(!validInsurance(r)){alert('확정 보험료가 없는 달은 출력할 수 없습니다.');return false;}if(!salesParsed){alert('경영기획팀 매출을 먼저 자동 인식해 주세요.');return false;}return true;}
function preview(){var m=$('draftMonth').value,r=store.read(m)||{},p=store.read(prev(m))||{},d=draftValues(),a=validInsurance(r)?r.insurance.amounts:null,b=validInsurance(p)?p.insurance.amounts:null;
 var prior=p.draft||{},oldSales=prior.sales||{},oldCosts=prior.costs||{};
 var currentSales=brands.reduce(function(s,t){return s+num(d.sales[t[0]]);},0),currentCosts=brands.reduce(function(s,t){return s+num(d.costs[t[0]]);},0);
 var previousSales=brands.every(function(t){return Object.prototype.hasOwnProperty.call(oldSales,t[0]);})?brands.reduce(function(s,t){return s+num(oldSales[t[0]]);},0):null;
 var previousCosts=brands.every(function(t){return Object.prototype.hasOwnProperty.call(oldCosts,t[0]);})?brands.reduce(function(s,t){return s+num(oldCosts[t[0]]);},0):null;
 var it=a?total(a):null,oldIt=b?total(b):null,oldMonth=prev(m);
 function amount(v){return v===null?'—':fmt(v);}
 function diff(v,o){return v===null||o===null?'—':change(v,o);}
 function pct(v,o){return v===null||o===null||o===0?'—':(v/o*100).toFixed(2)+'%';}
 function line(name,oldValue,newValue,strong){return '<tr'+(strong?' class="report-total"':'')+'><th scope="row">'+esc(name)+'</th><td style="text-align:right">'+amount(oldValue)+'</td><td style="text-align:right">'+amount(newValue)+'</td><td style="text-align:right">'+diff(newValue,oldValue)+'</td></tr>';}
 function subsection(title){return '<tr class="report-section"><th colspan="4" style="background:#e9ebee;text-align:left;font-weight:700;padding:8px 10px">'+esc(title)+'</th></tr>';}
 var html='<div id="exportReport" style="color:#222;font-family:Malgun Gothic,Arial,sans-serif;font-size:12px"><h3 style="margin:0 0 12px;font-size:15px">'+esc(m.replace('-','년 '))+'월 4대 사회보험료 납부 기안</h3>';
 html+='<table class="report-table" style="width:100%;border-collapse:collapse;table-layout:fixed"><thead><tr><th style="width:34%;background:#e9ebee;text-align:center">구분</th><th style="width:22%;background:#e9ebee;text-align:center">'+esc(oldMonth.replace('-','년 '))+'월</th><th style="width:22%;background:#e9ebee;text-align:center">'+esc(m.replace('-','년 '))+'월</th><th style="width:22%;background:#e9ebee;text-align:center">전월대비</th></tr></thead><tbody>';
 html+=subsection('4대 사회보험료');
 ins.forEach(function(i){html+=line(labels[i],b?num(b[i]):null,a?num(a[i]):null,false);});
 html+=line('보험료 합계',oldIt,it,true);
 html+=subsection('브랜드별 매출액');
 brands.forEach(function(t){var key=t[0];html+=line(t[1],Object.prototype.hasOwnProperty.call(oldSales,key)?num(oldSales[key]):null,d.sales[key],false);});
 html+=line('매출액 합계',previousSales,currentSales,true);
 html+='<tr><th>매출액 대비 보험료 비율</th><td style="text-align:right">'+pct(oldIt,previousSales)+'</td><td style="text-align:right">'+pct(it,currentSales)+'</td><td style="text-align:right">—</td></tr>';
 html+=subsection('브랜드별 인건비');
 brands.forEach(function(t){var key=t[0];html+=line(t[1],Object.prototype.hasOwnProperty.call(oldCosts,key)?num(oldCosts[key]):null,d.costs[key],false);});
 html+=line('인건비 합계',previousCosts,currentCosts,true);
 html+='<tr><th>인건비 대비 보험료 비율</th><td style="text-align:right">'+pct(oldIt,previousCosts)+'</td><td style="text-align:right">'+pct(it,currentCosts)+'</td><td style="text-align:right">—</td></tr>';
 html+='</tbody></table>';
 var hasNotes=ins.some(function(i){return d.notes[i].trim();});if(hasNotes||d.overall.trim()){html+='<h4 style="margin:16px 0 6px">비고</h4>';ins.forEach(function(i){if(d.notes[i].trim())html+='<p><b>'+labels[i]+'</b>: '+esc(d.notes[i]).replace(/\\n/g,'<br>')+'</p>';});if(d.overall.trim())html+='<p>'+esc(d.overall).replace(/\\n/g,'<br>')+'</p>';}
 html+='<p class="hint">고지월: '+esc(m)+(r.insurance&&r.insurance.payDate?' · 납부일: '+esc(r.insurance.payDate):'')+' · 작성 전 최종 검증 필요</p></div>';
 // 비율 행은 문자열이므로 전월대비를 산술 계산하지 않습니다.
 $('draftPreview').innerHTML=html;$('financeFoot').innerHTML='<tr><th>합계</th><th>'+fmt(currentSales)+'</th><th>'+fmt(currentCosts)+'</th></tr>';}


function legacyDraftHtml(){
 var m=$('draftMonth').value,oldMonth=prev(m),r=store.read(m)||{},p=store.read(oldMonth)||{},d=draftValues();
 var cur=validInsurance(r)?r.insurance.amounts:null,old=validInsurance(p)?p.insurance.amounts:null;
 var oldDraft=p.draft||{},oldSales=oldDraft.sales||{},oldCosts=oldDraft.costs||{};
 var salesTotal=brands.reduce(function(s,b){return s+num(d.sales[b[0]]);},0),costTotal=brands.reduce(function(s,b){return s+num(d.costs[b[0]]);},0);
 function sumIfComplete(obj){return brands.every(function(b){return Object.prototype.hasOwnProperty.call(obj,b[0]);})?brands.reduce(function(s,b){return s+num(obj[b[0]]);},0):null;}
 var oldSalesTotal=sumIfComplete(oldSales),oldCostsTotal=sumIfComplete(oldCosts),curIns=cur?total(cur):null,oldIns=old?total(old):null;
 function val(v){return v===null?'':fmt(v);}
 function delta(v,o){return v===null||o===null?'':change(v,o);}
 function percent(v,base){return v===null||base===null||base===0?'':(v/base*100).toFixed(2)+'%';}
 var border='border:1px solid #666;padding:5px 8px;font-size:12px;';
 function td(v){return '<td style="'+border+'text-align:right;">'+esc(v)+'</td>';}
 function row(label,o,n){return '<tr><td style="'+border+'text-align:left;">'+esc(label)+'</td>'+td(val(o))+td(val(n))+td(delta(n,o))+'</tr>';}
 function pctRow(label,o,n){return '<tr><td style="'+border+'text-align:left;">'+esc(label)+'</td>'+td(o)+td(n)+td('')+'</tr>';}
 function section(label){return '<tr><th colspan="4" style="'+border+'text-align:left;background-color:#f2f2f2;font-size:12px;">'+esc(label)+'</th></tr>';}
 function header(label){return '<tr><th style="'+border+'background-color:#ececec;text-align:center;">구분</th><th style="'+border+'background-color:#ececec;text-align:center;">'+esc(oldMonth.replace('-','년 '))+'월</th><th style="'+border+'background-color:#ececec;text-align:center;">'+esc(m.replace('-','년 '))+'월</th><th style="'+border+'background-color:#ececec;text-align:center;">전월대비</th></tr>';}
 var html='<div id="legacyExportReport" style="font-family:Malgun Gothic,Arial,sans-serif;color:#111;font-size:12px;line-height:1.5;">';
 html+='<p style="margin:0 0 10px;"><b>'+esc(m.replace('-','년 '))+'월 4대 사회보험료 납부 건</b></p>';
 html+='<table style="border-collapse:collapse;width:100%;table-layout:fixed;"><thead>'+header()+'</thead><tbody>';
 html+=section('4대보험료');
 ins.forEach(function(i){html+=row(labels[i],old?num(old[i]):null,cur?num(cur[i]):null);});
 html+=row('합계',oldIns,curIns);
 html+=section('매출액');
 brands.forEach(function(b){var k=b[0];html+=row(b[1],Object.prototype.hasOwnProperty.call(oldSales,k)?num(oldSales[k]):null,num(d.sales[k]));});
 html+=row('합계',oldSalesTotal,salesTotal);
 html+=pctRow('매출액 대비 보험료 비율',percent(oldIns,oldSalesTotal),percent(curIns,salesTotal));
 html+=section('인건비');
 brands.forEach(function(b){var k=b[0];html+=row(b[1],Object.prototype.hasOwnProperty.call(oldCosts,k)?num(oldCosts[k]):null,num(d.costs[k]));});
 html+=row('합계',oldCostsTotal,costTotal);
 html+=pctRow('인건비 대비 보험료 비율',percent(oldIns,oldCostsTotal),percent(curIns,costTotal));
 html+='</tbody></table>';
 if(ins.some(function(i){return d.notes[i].trim();})||d.overall.trim()){
 html+='<p style="margin:10px 0 4px;"><b>비고</b></p>';
 ins.forEach(function(i){if(d.notes[i].trim())html+='<p style="margin:3px 0;">'+esc(labels[i])+': '+esc(d.notes[i]).replace(/\n/g,'<br>')+'</p>';});
 if(d.overall.trim())html+='<p style="margin:3px 0;">'+esc(d.overall).replace(/\n/g,'<br>')+'</p>';
 }
 html+='<p style="margin:10px 0 0;">납부기한: '+esc(r.insurance&&r.insurance.payDate||'확인 필요')+'</p></div>';
 return html;
}
async function copyLegacyDraft(){
 if(!canOutput())return;
 saveFinance(false);
 var html=legacyDraftHtml();
 var holder=document.createElement('div');holder.innerHTML=html;
 var plain=holder.innerText||holder.textContent||'';
 try{
  var ok=await InsApp.clipboard.copyHtml(html,plain);
  if(!ok)throw new Error('복사 실패');
  notify('draftStatus','이전 기안지 형식으로 복사했습니다. e-HR에 붙여넣어 확인하세요.');
 }catch(e){alert('이전 기안지 양식 복사에 실패했습니다. 브라우저 권한을 확인하세요.');}
}

async function copyDraft(){if(!canOutput())return;saveFinance(false);var html=$('exportReport').outerHTML;var plain=$('exportReport').innerText;try{if(navigator.clipboard&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]);}else{var range=document.createRange();range.selectNodeContents($('exportReport'));var sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);if(!document.execCommand('copy'))throw Error('복사 실패');sel.removeAllRanges();}notify('draftStatus','기안 표 복사 완료');}catch(e){alert('복사에 실패했습니다. 미리보기 표를 직접 선택하여 복사해 주세요.');}}
function archive(){var a=store.all().months;var keys=Object.keys(a).sort().reverse();$('archiveList').innerHTML=keys.length?'<table class="report-table"><thead><tr><th>고지월</th><th>보험료</th><th>기안</th><th>최종 수정</th></tr></thead><tbody>'+keys.map(function(k){var r=a[k];return '<tr><th>'+k+'</th><td>'+(validInsurance(r)?fmt(total(r.insurance.amounts))+'원':'미확정')+'</td><td>'+(r.draft?'입력 있음':'미입력')+'</td><td>'+esc((r.updatedAt||'').slice(0,10))+'</td></tr>';}).join('')+'</tbody></table>':'<p>저장된 기록이 없습니다.</p>';}
function backup(){var data=JSON.stringify(store.all(),null,2);var url=URL.createObjectURL(new Blob([data],{type:'application/json'}));var a=document.createElement('a');a.href=url;a.download='4대보험_월별백업_'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);}
function restore(e){var f=e.target.files[0];if(!f)return;var reader=new FileReader();reader.onload=function(){try{var db=JSON.parse(reader.result);if(!confirm('현재 브라우저의 월별 기록 전체를 백업 파일로 교체합니다. 계속하시겠습니까?'))return;store.overwrite(db);archive();load(false);alert('백업 복원을 완료했습니다.');}catch(err){alert('복원 실패: '+err.message);}finally{e.target.value='';}};reader.readAsText(f);}
return {init:init,onPdfLoaded:onPdfLoaded,onAmountEdited:onAmountEdited};
})();