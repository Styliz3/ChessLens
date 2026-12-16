from pathlib import Path
import zipfile,io,zlib,json,hashlib
expected='f51c713b737ba5bb49a3e93acfbc81120ace07ecb00bf589e67afd29237a46aa'
assert hashlib.sha256(Path('free.apk').read_bytes()).hexdigest()==expected
with zipfile.ZipFile('free.apk') as base,open('pieces/changes.bin','rb') as updates,open('ChessLens-1.0.5.apk','wb') as apk:
 for length,name,start,n,pack in json.loads(Path('pieces/map.json').read_text()):
  apk.write(updates.read(length))
  data=base.read(name)
  if pack:data=zlib.compress(data)[2:-4]
  apk.write(data[start:start+n])
 apk.write(updates.read())
