(function(root){
'use strict';
const transitions={planned:['running'],running:['success','failed'],failed:['running'],success:['rolled_back'],rolled_back:[]};
const envs=['development','staging','production'];
function clean(d){const out={};for(const [k,max] of [['service',80],['version',40],['note',500]]){const v=d[k]??(k==='note'?'':null);if(typeof v!=='string'||v.trim().length>max||(k!=='note'&&!v.trim()))throw Error(k+' 格式錯誤');out[k]=v.trim()}if(!envs.includes(d.environment))throw Error('環境無效');out.environment=d.environment;return out}
function empty(){return {next:1,eventNext:1,records:[],events:[]}}
class DemoStore{
 constructor(state=empty()){this.state=JSON.parse(JSON.stringify(state))}
 event(row,action,previous_status,new_status){this.state.events.unshift({id:this.state.eventNext++,deployment_id:row.id,service:row.service,version:row.version,action,previous_status,new_status,created_at:new Date().toISOString()});this.state.events=this.state.events.slice(0,100)}
 create(d){const now=new Date().toISOString(),row={...clean(d),id:this.state.next++,status:'planned',created_at:now,updated_at:now};this.state.records.unshift(row);this.event(row,'created',null,'planned');return row}
 transition(id,status){const r=this.state.records.find(x=>x.id===id);if(!r)throw Error('找不到部署紀錄');if(!transitions[r.status].includes(status))throw Error('不允許的狀態轉換');const old=r.status;r.status=status;r.updated_at=new Date().toISOString();this.event(r,'status_changed',old,status);return r}
 delete(id){const r=this.state.records.find(x=>x.id===id);if(!r)throw Error('找不到部署紀錄');this.state.records=this.state.records.filter(x=>x.id!==id);this.event(r,'deleted',r.status,null)}
}
function seeded(){const m=new DemoStore();let a=m.create({service:'campus-web',version:'v1.4.0',environment:'staging',note:'示範：新版網頁'});m.transition(a.id,'running');m.transition(a.id,'success');let b=m.create({service:'wifi-lab-api',version:'v2.0.0',environment:'development',note:'示範：API 測試'});m.transition(b.id,'running');m.create({service:'research-worker',version:'v0.9.1',environment:'production',note:'示範：等待部署'});return m}
function csv(rows){const keys=['id','service','version','environment','status','note','created_at','updated_at'];const quote=x=>{let v=String(x??'');if(/^[\t\r\n ]*[=+@-]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};return [keys.join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n')}
const api={transitions,clean,empty,DemoStore,seeded,csv};if(typeof module==='object'&&module.exports)module.exports=api;else root.DeployModel=api;
})(globalThis);
