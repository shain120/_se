"""PostgreSQL adapter; transaction per operation, row locks for transitions."""
from domain import Missing, check_transition

class PostgresStore:
    def __init__(self, dsn): self.dsn = dsn
    def connect(self):
        import psycopg
        from psycopg.rows import dict_row
        return psycopg.connect(self.dsn, row_factory=dict_row, connect_timeout=3)
    def health(self):
        with self.connect() as conn:
            return conn.execute("SELECT to_regclass('deployments') IS NOT NULL AND to_regclass('deployment_events') IS NOT NULL AS ok").fetchone()['ok']
    def list(self):
        with self.connect() as conn:
            return conn.execute('SELECT * FROM deployments ORDER BY id DESC').fetchall()
    def events(self):
        with self.connect() as conn:
            return conn.execute('SELECT * FROM deployment_events ORDER BY id DESC LIMIT 100').fetchall()
    def create(self, data):
        with self.connect() as conn:
            row = conn.execute('''INSERT INTO deployments (service,version,environment,note)
                VALUES (%(service)s,%(version)s,%(environment)s,%(note)s) RETURNING *''', data).fetchone()
            self._event(conn,row,'created',None,'planned')
            return row
    def transition(self, ident, status):
        with self.connect() as conn:
            row = conn.execute('SELECT * FROM deployments WHERE id=%s FOR UPDATE',(ident,)).fetchone()
            if row is None: raise Missing('找不到部署紀錄')
            check_transition(row['status'], status)
            result = conn.execute('UPDATE deployments SET status=%s, updated_at=now() WHERE id=%s RETURNING *',(status,ident)).fetchone()
            self._event(conn,result,'status_changed',row['status'],status)
            return result
    def delete(self, ident):
        with self.connect() as conn:
            row = conn.execute('DELETE FROM deployments WHERE id=%s RETURNING *',(ident,)).fetchone()
            if row is None: raise Missing('找不到部署紀錄')
            self._event(conn,row,'deleted',row['status'],None)
    @staticmethod
    def _event(conn,row,action,previous,new):
        conn.execute('''INSERT INTO deployment_events (deployment_id,service,version,action,previous_status,new_status)
            VALUES (%s,%s,%s,%s,%s,%s)''',(row['id'],row['service'],row['version'],action,previous,new))
