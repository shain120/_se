"""Small WSGI REST API; run in production container with Gunicorn."""
import json
import os
import re
import logging
from datetime import datetime
from domain import Invalid, Missing, Conflict, clean_create
from store import PostgresStore

LOG = logging.getLogger(__name__)
RECORD = re.compile(r'^/api/deployments/([1-9][0-9]{0,17})$')
MAX_BODY = 8192

def serialize(value):
    if isinstance(value, datetime): return value.isoformat()
    raise TypeError(type(value).__name__)

def respond(start, status, payload=None):
    body = b'' if payload is None else json.dumps(payload,ensure_ascii=False,default=serialize).encode('utf-8')
    start(status,[('Content-Type','application/json; charset=utf-8'),('Content-Length',str(len(body))),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff')])
    return [body]

def read_json(env):
    if env.get('CONTENT_TYPE','').split(';')[0].strip().lower() != 'application/json':
        raise Invalid('需要 application/json')
    try: n = int(env.get('CONTENT_LENGTH') or 0)
    except ValueError: raise Invalid('Content-Length 錯誤')
    if n <= 0 or n > MAX_BODY: raise Invalid('JSON 大小必須為 1–8192 bytes')
    try: data = json.loads(env['wsgi.input'].read(n).decode('utf-8'))
    except (ValueError,UnicodeError): raise Invalid('無效 JSON')
    if not isinstance(data,dict): raise Invalid('請提供 JSON 物件')
    return data

def create_app(store):
    def app(env,start):
        path, method = env.get('PATH_INFO',''), env.get('REQUEST_METHOD','GET')
        try:
            if path == '/api/health' and method == 'GET':
                try: healthy = bool(store.health())
                except Exception: healthy = False
                return respond(start,'200 OK' if healthy else '503 Service Unavailable',{'api':'ok','database':'ok' if healthy else 'unavailable'})
            if path == '/api/deployments':
                if method == 'GET': return respond(start,'200 OK',store.list())
                if method == 'POST': return respond(start,'201 Created',store.create(clean_create(read_json(env))))
                return respond(start,'405 Method Not Allowed',{'error':'方法不支援'})
            if path == '/api/events':
                if method == 'GET': return respond(start,'200 OK',store.events())
                return respond(start,'405 Method Not Allowed',{'error':'方法不支援'})
            match = RECORD.fullmatch(path)
            if match:
                ident = int(match[1])
                if method == 'PATCH':
                    data = read_json(env)
                    if set(data) != {'status'}: raise Invalid('只能修改 status 欄位')
                    return respond(start,'200 OK',store.transition(ident,data['status']))
                if method == 'DELETE':
                    store.delete(ident)
                    return respond(start,'204 No Content')
                return respond(start,'405 Method Not Allowed',{'error':'方法不支援'})
            return respond(start,'404 Not Found',{'error':'找不到 API'})
        except Invalid as exc: return respond(start,'400 Bad Request',{'error':str(exc)})
        except Missing as exc: return respond(start,'404 Not Found',{'error':str(exc)})
        except Conflict as exc: return respond(start,'409 Conflict',{'error':str(exc)})
        except Exception:
            LOG.exception('Request failed')
            return respond(start,'503 Service Unavailable',{'error':'服務暫時無法使用，請檢查 API 與資料庫'})
    return app

application = create_app(PostgresStore(os.getenv('DATABASE_URL','postgresql://deploylog:classroom-only@db:5432/deploylog')))
