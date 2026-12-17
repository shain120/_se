import io, json, pathlib, sys, unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'api'))
from app import create_app
from domain import Missing, check_transition, now

class MemoryStore:
    def __init__(self): self.rows={}; self.log=[]; self.ident=0; self.ok=True
    def health(self): return self.ok
    def list(self): return list(self.rows.values())
    def events(self): return self.log
    def event(self,row,action,old,new): self.log.append({'deployment_id':row['id'],'action':action,'previous_status':old,'new_status':new})
    def create(self,data):
        self.ident+=1; row={**data,'id':self.ident,'status':'planned','created_at':now(),'updated_at':now()}; self.rows[self.ident]=row; self.event(row,'created',None,'planned'); return row
    def get(self,i):
        if i not in self.rows: raise Missing('找不到部署紀錄')
        return self.rows[i]
    def transition(self,i,status):
        row=self.get(i); old=row['status']; check_transition(old,status); row['status']=status; self.event(row,'status_changed',old,status); return row
    def delete(self,i):
        row=self.get(i); del self.rows[i]; self.event(row,'deleted',row['status'],None)

class ApiTests(unittest.TestCase):
    def setUp(self): self.store=MemoryStore(); self.app=create_app(self.store)
    def req(self,method,path,data=None,raw=None,ctype='application/json'):
        if raw is None: raw=b'' if data is None else json.dumps(data).encode()
        meta=[]
        result=b''.join(self.app({'REQUEST_METHOD':method,'PATH_INFO':path,'CONTENT_TYPE':ctype,'CONTENT_LENGTH':str(len(raw)),'wsgi.input':io.BytesIO(raw)},lambda s,h:meta.extend([s,h])))
        self.assertEqual(int(dict(meta[1])['Content-Length']),len(result)); return int(meta[0].split()[0]),json.loads(result) if result else None
    def create(self): return self.req('POST','/api/deployments',{'service':'api','version':'v1','environment':'staging','note':'部署'})
    def test_health(self): self.assertEqual(self.req('GET','/api/health'),(200,{'api':'ok','database':'ok'}))
    def test_unhealthy(self): self.store.ok=False; self.assertEqual(self.req('GET','/api/health')[0],503)
    def test_create(self):
        code,row=self.create(); self.assertEqual(code,201); self.assertEqual(row['status'],'planned')
    def test_list(self): self.create(); self.assertEqual(len(self.req('GET','/api/deployments')[1]),1)
    def test_required(self): self.assertEqual(self.req('POST','/api/deployments',{'service':'','version':'v1','environment':'staging'})[0],400)
    def test_environment(self): self.assertEqual(self.req('POST','/api/deployments',{'service':'a','version':'v1','environment':'x'})[0],400)
    def test_length(self): self.assertEqual(self.req('POST','/api/deployments',{'service':'x'*81,'version':'v1','environment':'staging'})[0],400)
    def test_invalid_json(self): self.assertEqual(self.req('POST','/api/deployments',raw=b'{bad')[0],400)
    def test_wrong_content_type(self): self.assertEqual(self.req('POST','/api/deployments',raw=b'{}',ctype='text/plain')[0],400)
    def test_oversize(self): self.assertEqual(self.req('POST','/api/deployments',raw=b'x'*8193)[0],400)
    def test_transition(self):
        self.create(); self.assertEqual(self.req('PATCH','/api/deployments/1',{'status':'running'})[1]['status'],'running'); self.assertEqual(self.req('PATCH','/api/deployments/1',{'status':'success'})[0],200); self.assertEqual(self.req('PATCH','/api/deployments/1',{'status':'rolled_back'})[0],200)
    def test_retry(self):
        self.create()
        for status in ['running','failed','running']: self.assertEqual(self.req('PATCH','/api/deployments/1',{'status':status})[0],200)
    def test_invalid_transition(self): self.create(); self.assertEqual(self.req('PATCH','/api/deployments/1',{'status':'success'})[0],409); self.assertEqual(self.store.rows[1]['status'],'planned')
    def test_unknown_status(self): self.create(); self.assertEqual(self.req('PATCH','/api/deployments/1',{'status':'x'})[0],400)
    def test_not_found(self): self.assertEqual(self.req('DELETE','/api/deployments/42')[0],404)
    def test_audit_after_delete(self):
        self.create(); self.assertEqual(self.req('DELETE','/api/deployments/1'),(204,None)); self.assertEqual(self.req('GET','/api/deployments')[1],[]); self.assertEqual([x['action'] for x in self.req('GET','/api/events')[1]],['created','deleted'])
    def test_bad_method(self): self.assertEqual(self.req('PUT','/api/deployments')[0],405)
    def test_unknown_path(self): self.assertEqual(self.req('GET','/api/nope')[0],404)
    def test_extra_field(self): self.create(); self.assertEqual(self.req('PATCH','/api/deployments/1',{'status':'running','note':'x'})[0],400)
if __name__=='__main__': unittest.main()
