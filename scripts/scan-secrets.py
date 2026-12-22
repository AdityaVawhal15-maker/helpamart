"""Report only paths and rule names. No secret values in CI logs."""
import re, subprocess, sys
rules = {
    'private key': rb'-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----',
    'provider token': rb'(?:gh[porsu]_[a-zA-Z0-9]{32,}|github_pat_[a-zA-Z0-9_]{45,}|sb_secret_[a-zA-Z0-9_-]{18,}|GOCSPX-[\w-]{20,}|ya29\.[\w-]{30,}|1//[\w-]{35,}|AKIA[A-Z0-9]{16})',
    'inline credential': rb'''(?i)(?:secret_key|client_secret|admin_secret|service_role_key|smtp_pass|refresh_token|access_token|webhook_secret)\s*["']?[ \t]*[:=][ \t]*["']?([a-zA-Z0-9_.\-/+=]{18,})''',
    'database credentials': rb'postgres(?:ql)?://[^\s:@]+:[^\s@]{8,}@',
}
def git(*args):
    return subprocess.check_output(['git', *args])
history = '--history' in sys.argv
if history:
    targets = {line[:40]: line[41:] for line in git('rev-list','--objects','--all').splitlines() if len(line)>41}
else:
    targets = {b':'+p: p for p in git('ls-files','-z').split(b'\0') if p}
proc = subprocess.Popen(['git','cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
flags=set()
count=0
for ref,path in targets.items():
    proc.stdin.write(ref+b'\n')
    proc.stdin.flush()
    header=proc.stdout.readline().split()
    if len(header)!=3: raise RuntimeError('Unable to inspect tracked object')
    data=proc.stdout.read(int(header[2]))
    assert proc.stdout.read(1)==b'\n'
    if header[1]!=b'blob' or b'\0' in data: continue
    count+=1
    name=path.decode(errors='replace')
    if re.search(r'(^|/)\.env($|\.(local|development|production|preview|test)(\.local)?$)',name):
        flags.add((name,'environment file'))
    for label,pattern in rules.items():
        for hit in re.finditer(pattern,data):
            if label=='inline credential':
                if b"'" not in hit[0] and b'"' not in hit[0] and not name.startswith('.env'): continue
                if name.startswith('tests/') and re.fullmatch(rb'[a-z]+(-[a-z0-9]+)+',hit[1]): continue
            if label=='inline credential' and re.match(rb'(?i)(?:your[_-]|placeholder|process\.env\.|example|test[_-]|import\.meta\.|env\.|Deno\.env\.)',hit[1]): continue
            flags.add((name,label))
    import base64, json
    for body in re.findall(rb'eyJ[\w-]+\.([\w-]+)\.[\w-]{12,}',data):
        try:
            if json.loads(base64.urlsafe_b64decode(body+b'===')).get('role')=='service_role':
                flags.add((name,'privileged JWT'))
        except (ValueError,AttributeError): pass
proc.stdin.close()
assert proc.wait()==0
print('Inspected',count,'text blobs. Review flags',len(flags))
for pair in sorted(flags): print(*pair)
sys.exit(int(bool(flags)))
