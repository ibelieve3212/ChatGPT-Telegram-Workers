"""Exercise an isolated production bundle using a real sqlite file and synthetic inputs."""
import hashlib, json, os, sqlite3, subprocess, sys, tempfile, time
from contextlib import closing
from pathlib import Path

here = Path(__file__).resolve().parent
prod = Path(sys.argv[1]).resolve()
seed = Path(sys.argv[2]).resolve()
example = json.loads((seed/'config.sqlite.example.json').read_bytes())
assert example == {'mode':'polling', 'database':{'type':'sqlite','path':'/app/data/bot.sqlite','migrateFrom':'/app/data/data.json','maxSizeMB':256}}
assert (prod/'package.json').read_bytes() == (seed/'packages/apps/local/package-docker.json').read_bytes()
print('Bundle SHA256:', hashlib.sha256((prod/'dist/index.js').read_bytes()).hexdigest())
print('Node:',subprocess.check_output(['node','--version'], cwd=prod, text=True).strip())

def dump(x): return json.dumps(x, ensure_ascii=False, separators=(',',':'))
def record(v, exp=None): return {'info':{'type':'string', 'expiration':exp}, 'value': v if isinstance(v,str) else dump(v)}

def run(cmd=None, i=0, expect=(), shift=0, duplicate=False, tick=False, err=None):
    opts = dict(init=cmd is None, command=cmd, id=i, shift=shift, expect=expect, duplicate=duplicate, tick=tick)
    args = ['node','--require',str(here/'offline.cjs'),'dist/index.js']
    if cmd is None: args += ['--sqlite-init']
    env = dict(os.environ, CONFIG_PATH=str(conf), TOML_PATH=str(toml), CTG_TEST_CASE=dump(opts))
    p = subprocess.run(args,cwd=prod,env=env,capture_output=True,text=True,encoding='utf-8',timeout=40)
    if err:
        assert p.returncode != 0 and err in p.stderr and 'PASS polling' not in p.stdout and 'Webhook deleted' not in p.stdout, (p.stdout,p.stderr)
        print('PASS fail closed:',err,'exit',p.returncode)
    else:
        print(p.stdout.strip())
        if p.stderr: print(p.stderr)
        assert not p.returncode and ('初始化完成，未启动 Telegram' if cmd is None else 'PASS polling') in p.stdout, p.stderr
        assert '[diag]' not in p.stderr and 'FAIL' not in p.stderr and 'Error:' not in p.stderr
    return p.stdout

def query(sql,*params):
    with closing(sqlite3.connect(db.as_uri()+'?mode=ro',uri=True)) as conn:
        return conn.execute(sql,params).fetchall()

def entry(key): return query('SELECT value, expiration FROM CACHES_v2 WHERE key=?',key)
def integrity():
    assert query('PRAGMA integrity_check') == [('ok',)]
    assert query('SELECT name FROM ctg_migrations') == [('local-v1',)]
    assert query('PRAGMA journal_mode') == [('delete',)]
    print('PASS integrity_check=ok, journal=delete, marker=1, rows=',query('SELECT COUNT(*) FROM CACHES_v2')[0][0], 'bytes=',db.stat().st_size)

with tempfile.TemporaryDirectory(dir=prod,prefix='fixtures-') as tmp:
    d=Path(tmp); conf=d/'config.json'; toml=d/'wrangler.toml'; source=d/'data.json'; db=d/'bot.sqlite'; av=d/'jr_ltx.json'
    av.write_bytes(b'{}')
    cfg=example['database']; cfg.update(path=str(db),migrateFrom=str(source))
    conf.write_text(dump(example),encoding='utf-8')
    now=int(time.time()); day=86400
    history='history:-10090:42'; state='companion:state:42:-10090'; model='global_config:42'
    records={f'processed:last_message_id:{history}/{i}':record('1',now+day*2) for i in range(1,10001) if i not in range(101,111)}
    records.update({history:record([{'role':'user','content':'保留历史🗨️'}]), model:record({'OPENAI_CHAT_MODEL':'local-smoke','DEFINE_KEYS':['OPENAI_CHAT_MODEL']}),
        'companion:image-budget:42:-10090':record([dict(key='msg:71',status='committed',userKey='10',createdAt=now*1000,proactive=False)],now+2*day),
        'companion:gate-budget:42:-10090':record([{'at':now*1000,'tokens':123}],now+2*day),
        'generated-image:42:-10090:71':record('1'), 'expire-in-60s':record('ttl',now+60),
        'companion:state:42:-10091':record({'mutedUntil':'permanent','sentAt':[],'unanswered':0}),
        'never.zero':record('0',0),'never.negative':record('negative',-1),'plain':record('Hello'), 'test.1':record('a'),
        'expired':record('skip',now-3600)})
    original=dump(records).encode('utf-8'); source.write_bytes(original)
    assert '导入 10001 条，跳过过期 1 条' in run()
    imported={k:(v,t,e) for k,v,t,e in query('SELECT key,value,type,expiration FROM CACHES_v2')}
    expected={k:(r['value'],'string',r['info']['expiration'] if r['info']['expiration'] is not None else -1) for k,r in records.items() if k!='expired'}
    assert imported == expected
    integrity()
    assert '跳过旧文件' in run()
    assert source.read_bytes()==original
    print('PASS all 10001 live values, types, absolute TTLs + second offline boot; no TOML supplied')
    toml.write_text('''[vars]
TELEGRAM_AVAILABLE_TOKENS = "42:offline"
TELEGRAM_BOT_NAME = "fixturebot"
ADMIN_USER_IDS = "10"
TELEGRAM_API_DOMAIN = "https://tg.invalid"
CHAT_GROUP_WHITE_LIST = "-10090"
GROUP_COMPANION_CHATS = "-10090"
GROUP_COMPANION_ENABLE = true
GROUP_PROACTIVE_ENABLE = true
GROUP_PROACTIVE_DRY_RUN = true
SAFE_MODE = true
AV_LTX_FILE = "'''+av.as_posix()+'"\n',encoding='utf-8')
    run('.群友状态',101,['长轮询','未静音','生图与改图：1 /','判断用量：123 /'],duplicate=True,tick=True)
    assert not entry('expire-in-60s') and not entry(state) and entry('never.zero')
    print('PASS fired registered 300000ms cleanup with +360s clock; imported duplicate ignored')
    run('.闭嘴',102,['永久暂停'],shift=360)
    raw,expiry=entry(state)[0]; assert json.loads(raw)['mutedUntil']=='permanent' and expiry<=0
    run('.群友状态',103,['永久静音','生图与改图：0 /'],shift=30*day)
    assert not entry('companion:image-budget:42:-10090') and not entry('processed:last_message_id:'+history+'/99')
    run('.说话',104,['已解除静音'],shift=30*day)
    run('.闭嘴 10',105,['已闭嘴 10 分钟'],shift=30*day)
    run('.群友状态',106,['定时静音'],shift=30*day+60)
    run('.群友状态',107,['未静音'],shift=30*day+660)
    for key in (history,model,'companion:state:42:-10091','generated-image:42:-10090:71'):
        assert entry(key)[0][0]==records[key]['value']
    assert av.read_bytes()==b'{}' and source.read_bytes()==original
    integrity()
    print('PASS original JSON, AV index, chat history, model, other group and image source unchanged')
    cfg.update(path=str(d/'bad.sqlite'),migrateFrom=str(d/'bad.json'))
    conf.write_text(dump(example),encoding='utf-8'); (d/'bad.json').write_text('{"partial":')
    run('.群友状态',108,err='旧文件不是有效的 UTF-8 JSON')
    cfg.update(path=str(d/'full.sqlite'),migrateFrom=str(d/'full.json'),maxSizeMB=1)
    conf.write_text(dump(example),encoding='utf-8'); (d/'full.json').write_text(dump({'ok':record('one'),'big':record('z'*1100000)}))
    run(err='SQLITE_FULL'); db=d/'full.sqlite'
    assert db.stat().st_size<=1048576 and query('SELECT count(*) FROM CACHES_v2')==[(0,)]
    assert query('PRAGMA integrity_check')==[('ok',)]
    print('PASS capacity rollback, 0 partial rows, integrity_check=ok')
print('PASS production smoke completed')
