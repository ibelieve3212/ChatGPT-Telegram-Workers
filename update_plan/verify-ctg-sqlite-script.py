"""Host-script smoke tests on disposable fixtures. Mock only Docker/host boundaries; use real built SQLite init."""
from pathlib import Path
import tempfile, json, subprocess, shutil, os

root = Path(__file__).resolve().parents[1]
script = (root/'scripts/migrate-ctg-sqlite.sh').read_text(encoding='utf-8')
assert '$PWD' not in script and '$(pwd)' not in script
assert '/root/ctg/config.json:/app/config.json:ro' in script
assert '/root/ctg/wrangler.toml:/app/wrangler.toml:ro' in script
assert '/root/ctg/data:/app/data' in script
mock = r'''
flock() { return 0; }
docker() {
    echo "$1" >> "$root/calls"
    case "$1" in
    inspect)
        if [[ "$3" == *Running* ]]; then echo true; else
            for file in config.json wrangler.toml data; do echo "$root/$file /app/$file"; done
        fi ;;
    pull|stop|rename|rm) return 0 ;;
    create) echo new-id ;;
    start) if [[ $2 == new-id && $SCENARIO == start-error ]]; then return 1; fi ;;
    run)
        if [[ "${!#}" == --sqlite-init ]]; then
            config=${6%:/app/config.json:ro}
            node -e 'const fs=require("node:fs");const cfg=JSON.parse(fs.readFileSync(process.argv[1]));const path=process.argv[2];cfg.database.path=path+"/data/bot.sqlite";cfg.database.migrateFrom=path+"/data/data.json";fs.writeFileSync(path+"/init.json",JSON.stringify(cfg));' "$config" "$root"
            CONFIG_PATH="$root/init.json" node packages/apps/local/dist/index.js --sqlite-init
        else
            code=${10}
            code=${code//\/app\/dist\/index.js/packages\/apps\/local\/dist\/index.js}
            code=${code//\/app\/config.json/$root\/config.json}
            node -e "$code" "${!#}"
        fi ;;
    *) return 90 ;;
    esac
}
'''
for scenario in ['normal','bad-json','start-error','existing-db']:
    with tempfile.TemporaryDirectory(dir=root/'update_plan',prefix='script-test-') as d:
        host=Path(d)
        (host/'data').mkdir()
        conf={'database':{'type':'local','path':'/app/data/data.json'},'mode':'polling','anotherField':123}
        (host/'config.json').write_text(json.dumps(conf))
        (host/'wrangler.toml').write_text('[vars]')
        data='not JSON' if scenario=='bad-json' else json.dumps({'old':{'value':'hello','info':{'type':'string','expiration':None}}})
        (host/'data/data.json').write_text(data)
        target=host/'data/bot.sqlite'
        if scenario=='existing-db': target.write_text('untouched')
        check=host/'check.sh'
        check.write_text(script.replace('/root/ctg',host.relative_to(root).as_posix()).replace('umask 077','umask 077\n'+mock),encoding='utf-8',newline='\n')
        result=subprocess.run([shutil.which('bash'),check.relative_to(root).as_posix()],cwd=root,env={**os.environ,'SCENARIO':scenario,'MSYS_NO_PATHCONV':'1'},capture_output=True,timeout=40)
        def output():return (result.stdout+result.stderr).decode('utf-8',errors='replace')
        calls=(host/'calls').read_text().splitlines() if (host/'calls').exists() else []
        assert (host/'data/data.json').read_text()==data,output()
        cfg=json.loads((host/'config.json').read_text())
        if scenario=='normal':
            assert result.returncode==0 and cfg['database']['type']=='sqlite' and cfg['anotherField']==123,output()
            assert target.stat().st_size>0 and calls[-1]=='start',output()
        elif scenario=='existing-db':
            assert result.returncode!=0 and not calls and cfg==conf and target.read_text()=='untouched',output()
        else:
            assert result.returncode!=0 and not target.exists() and cfg==conf and calls[-1:] == ['start'], output()
        if scenario!='existing-db':
            backup=next(host.glob('backup-before-sqlite-*'))
            assert (backup/'data.json').read_text()==data and json.loads((backup/'config.json').read_text())==conf,output()
        print('PASS',scenario,'mocked Docker commands:',', '.join(calls))
