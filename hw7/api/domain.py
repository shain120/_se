"""Validation and deployment state machine (no dependencies)."""
import re
from datetime import datetime, timezone

ENVIRONMENTS = ('development', 'staging', 'production')
STATUSES = ('planned', 'running', 'success', 'failed', 'rolled_back')
TRANSITIONS = {
    'planned': {'running'}, 'running': {'success', 'failed'},
    'failed': {'running'}, 'success': {'rolled_back'}, 'rolled_back': set(),
}

class Invalid(ValueError): pass
class Missing(LookupError): pass
class Conflict(ValueError): pass

def now():
    return datetime.now(timezone.utc).isoformat()

def clean_create(data):
    if not isinstance(data, dict): raise Invalid('請提供 JSON 物件')
    if set(data) - {'service', 'version', 'environment', 'note'}: raise Invalid('包含不支援的欄位')
    result = {}
    for key, limit in [('service', 80), ('version', 40), ('note', 500)]:
        value = data.get(key, '' if key == 'note' else None)
        if not isinstance(value, str) or len(value.strip()) > limit or (key != 'note' and not value.strip()):
            raise Invalid(f'{key} 欄位格式或長度錯誤')
        result[key] = value.strip()
    if data.get('environment') not in ENVIRONMENTS: raise Invalid('環境無效')
    result['environment'] = data['environment']
    return result

def check_transition(old, new):
    if not isinstance(new, str) or new not in STATUSES: raise Invalid('狀態無效')
    if new not in TRANSITIONS[old]: raise Conflict(f'不可從 {old} 轉換為 {new}')
