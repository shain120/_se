"""Run against an actual Compose stack; stdlib only. Create and later check persistence."""
import json, os, sys, urllib.request, urllib.error
base=os.getenv('BASE_URL','http://127.0.0.1:8080')
def req(path,method='GET',data=None,expected=200):
    r=urllib.request.Request(base+path,method=method,data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json'} if data is not None else {})
    try: response=urllib.request.urlopen(r,timeout=10)
    except urllib.error.HTTPError as e: response=e
    with response:
        raw=response.read(); assert response.status==expected,(response.status,raw); return json.loads(raw) if raw else None
if sys.argv[1]=='create':
    assert req('/api/health')['database']=='ok'
    assert 'server' in urllib.request.urlopen(base+'/runtime.js',timeout=10).read().decode()
    r=req('/api/deployments','POST',{'service':'integration-smoke','version':'v1','environment':'staging','note':'compose persistence test'},201)
    i=r['id']; p=f'/api/deployments/{i}'; req(p,'PATCH',{'status':'success'},409); req(p,'PATCH',{'status':'running'}); req(p,'PATCH',{'status':'success'}); print(i)
elif sys.argv[1]=='verify':
    i=int(sys.argv[2]); p=f'/api/deployments/{i}'; assert any(r['id']==i and r['status']=='success' for r in req('/api/deployments')); req(p,'DELETE',expected=204); assert any(e['deployment_id']==i and e['action']=='deleted' for e in req('/api/events')); print('PASS: reverse proxy, REST API, PostgreSQL, volume persistence, audit')
else: raise SystemExit('create or verify')
