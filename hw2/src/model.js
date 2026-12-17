/* Campus Hub: demo domain model, independent of DOM and storage. */
(function(root){
'use strict';
const DAYS=['一','二','三','四','五'];
const LIMIT=25;
const clone=x=>JSON.parse(JSON.stringify(x));
const fail=m=>{throw new Error(m)};
const seed=()=>({version:1,term:'115-1',students:[{id:'S001',name:'示範學生 A',dept:'資訊工程學系',year:4,passed:['CS101']},{id:'S002',name:'示範學生 B',dept:'資訊工程學系',year:3,passed:[]},{id:'S003',name:'示範學生 C',dept:'電子工程學系',year:2,passed:['CS101']}],teachers:[{id:'T01',name:'示範教師 林',dept:'資訊工程學系'},{id:'T02',name:'示範教師 陳',dept:'資訊工程學系'},{id:'T03',name:'示範教師 王',dept:'通識教育中心'}],courses:[
{id:'CS301',name:'現代軟體工程',teacher:'T01',credits:3,day:0,start:2,end:4,room:'理工 A201',capacity:35,base:23,prereq:[],type:'必修'},
{id:'CS302',name:'電腦網路',teacher:'T02',credits:3,day:1,start:2,end:4,room:'理工 A305',capacity:40,base:32,prereq:[],type:'必修'},
{id:'CS303',name:'資料庫系統',teacher:'T01',credits:3,day:2,start:5,end:7,room:'理工 B102',capacity:35,base:26,prereq:['CS101'],type:'選修'},
{id:'CS304',name:'雲端運算與容器技術',teacher:'T02',credits:3,day:0,start:3,end:5,room:'理工 B203',capacity:30,base:18,prereq:[],type:'選修'},
{id:'CS305',name:'人工智慧導論',teacher:'T01',credits:3,day:3,start:2,end:4,room:'理工 A302',capacity:30,base:30,prereq:['CS101'],type:'選修'},
{id:'CS306',name:'無線通訊網路',teacher:'T02',credits:3,day:4,start:5,end:7,room:'理工 A305',capacity:30,base:16,prereq:[],type:'選修'},
{id:'GE101',name:'科技與社會',teacher:'T03',credits:2,day:3,start:5,end:6,room:'綜合 102',capacity:50,base:35,prereq:[],type:'通識'},
{id:'GE102',name:'英文溝通與表達',teacher:'T03',credits:2,day:4,start:2,end:3,room:'綜合 201',capacity:35,base:20,prereq:[],type:'通識'}],enrollments:[{student:'S001',course:'CS301',grade:92},{student:'S001',course:'CS302',grade:86},{student:'S001',course:'GE101',grade:null},{student:'S002',course:'CS301',grade:88},{student:'S002',course:'CS302',grade:null},{student:'S003',course:'GE101',grade:83}],announcements:[{id:1,title:'第二階段加退選開放',body:'本系統為教學模擬，請使用課程查詢功能體驗加退選與衝堂檢查。',date:'2026-12-14',kind:'教務'},{id:2,title:'學期成績查詢',body:'教師可切換示範身分登錄成績，學生端會立即反映結果。',date:'2026-12-10',kind:'成績'},{id:3,title:'校務系統操作指南',body:'所有操作僅儲存在目前瀏覽器。可從系統設定重設示範資料。',date:'2026-12-01',kind:'系統'}],audit:[]});
class Campus {
 constructor(state=seed()){if(state.version!==1)fail('不支援的資料版本');this.state=clone(state)}
 student(id){return this.state.students.find(x=>x.id===id)||fail('找不到學生')}
 teacher(id){return this.state.teachers.find(x=>x.id===id)||fail('找不到教師')}
 course(id){return this.state.courses.find(x=>x.id===id)||fail('找不到課程')}
 enrolled(id){this.student(id);return this.state.enrollments.filter(e=>e.student===id)}
 count(id){return this.course(id).base+this.state.enrollments.filter(e=>e.course===id).length}
 credits(id){return this.enrolled(id).reduce((n,e)=>n+this.course(e.course).credits,0)}
 conflict(a,b){return a.day===b.day&&a.start<=b.end&&b.start<=a.end}
 audit(action,detail){this.state.audit.unshift({time:new Date().toISOString(),action,detail});this.state.audit=this.state.audit.slice(0,100)}
 enroll(actor,id){if(actor.role!=='student')fail('僅學生可以選課');const s=this.student(actor.id),c=this.course(id),rows=this.enrolled(s.id);if(rows.some(e=>e.course===id))fail('已選修此課程');if(this.count(id)>=c.capacity)fail('課程已額滿');if(c.prereq.some(p=>!s.passed.includes(p)))fail('尚未完成先修課程：'+c.prereq.join('、'));if(rows.some(e=>this.conflict(c,this.course(e.course))))fail('與現有課表衝堂');if(this.credits(s.id)+c.credits>LIMIT)fail('超過 25 學分上限');this.state.enrollments.push({student:s.id,course:id,grade:null});this.audit('加選',s.id+' / '+id)}
 drop(actor,id){if(actor.role!=='student')fail('僅學生可以退選');const e=this.enrolled(actor.id).find(e=>e.course===id);if(!e)fail('尚未選修此課程');if(e.grade!==null)fail('已有成績，不可退選');this.state.enrollments=this.state.enrollments.filter(x=>x!==e);this.audit('退選',actor.id+' / '+id)}
 grade(actor,sid,cid,value){const c=this.course(cid);if(actor.role!=='teacher'||actor.id!==c.teacher)fail('僅授課教師可登錄成績');const e=this.enrolled(sid).find(e=>e.course===cid);if(!e)fail('學生未選修此課程');if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>100)fail('成績須為 0–100 的數字');e.grade=value;this.audit('登錄成績',sid+' / '+cid)}
 stats(id){const rows=this.enrolled(id).filter(e=>e.grade!==null);const graded=rows.reduce((n,e)=>n+this.course(e.course).credits,0);const avg=graded?rows.reduce((n,e)=>n+e.grade*this.course(e.course).credits,0)/graded:null;return {credits:this.credits(id),graded,avg,earned:rows.reduce((n,e)=>n+(e.grade>=60?this.course(e.course).credits:0),0)}}
 register(actor,s){if(actor.role!=='admin')fail('需要管理員權限');if(!/^S[0-9]{3,6}$/.test(s.id)||!s.name.trim()||!s.dept.trim()||!Number.isInteger(s.year)||s.year<1||s.year>6)fail('學生資料格式錯誤（學號 S 加 3–6 位數字）');if(this.state.students.some(x=>x.id===s.id))fail('學號已存在');this.state.students.push({...s,passed:[]});this.audit('新增學生',s.id)}
 addCourse(actor,c){if(actor.role!=='admin')fail('需要管理員權限');this.teacher(c.teacher);if(!/^[A-Z0-9]{3,12}$/.test(c.id)||!c.name.trim()||!c.room.trim()||!['必修','選修','通識'].includes(c.type)||!Number.isInteger(c.credits)||c.credits<1||c.credits>6||!Number.isInteger(c.capacity)||c.capacity<1||c.capacity>300||!Number.isInteger(c.day)||c.day<0||c.day>4||!Number.isInteger(c.start)||!Number.isInteger(c.end)||c.start<1||c.end>9||c.start>c.end)fail('課程欄位不合法');if(this.state.courses.some(x=>x.id===c.id))fail('課程代碼已存在');if(this.state.courses.some(x=>this.conflict(x,c)&&(x.teacher===c.teacher||x.room===c.room)))fail('教師或教室時段衝突');this.state.courses.push({...c,base:0,prereq:[]});this.audit('新增課程',c.id)}
 announce(actor,title,body){if(actor.role!=='admin')fail('需要管理員權限');if(!title.trim()||!body.trim())fail('請填寫標題與內容');this.state.announcements.unshift({id:Date.now(),title:title.trim(),body:body.trim(),date:new Date().toISOString().slice(0,10),kind:'教務'});this.audit('發布公告',title)}
}
const api={Campus,seed,DAYS,LIMIT};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CampusModel=api;
})(typeof globalThis!=='undefined'?globalThis:this);
