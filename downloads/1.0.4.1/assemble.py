import json,zlib,hashlib
from pathlib import Path
src=Path('base.apk').read_bytes()
assert hashlib.sha256(src).hexdigest()=='db3d76a4f49d70cc2c4bb0c6504ea4585ea302ab4b205b88adbe759045dae292'
data=zlib.decompress(Path('android.delta').read_bytes())
def apply(src,ops):
 out=bytearray()
 for op in ops:
  offset,size=op[:2]
  if len(op)==2:out.extend(data[offset:offset+size])
  elif op[2] is None:out.extend(src[offset:offset+size])
  else:
   inner=apply(zlib.decompress(src[offset:offset+size],-15),op[2])
   out.extend(zlib.compress(inner,6,wbits=-15))
 return out
apk=apply(src,json.loads(Path('map.json').read_text()))
assert hashlib.sha256(apk).hexdigest()=='0b33bdb69db6c0ab92b1bf7e2848bf3a3cdee7cf4a5e1ba5769411d2188aaf02'
Path('ChessLens-1.0.4.1.apk').write_bytes(apk)
