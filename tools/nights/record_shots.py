"""Record native ground truth: mover positions, brick outlines, edges and complete ball flights.

python tools/nights/record_shots.py OUT_DIR [level ...]   (OUT_DIR must be outside the repository)
With NIGHTS_BOUNCY=1 or 2 the balls are bouncier, as the game allows (+0x1a4).
"""
import os,sys,json,math,struct
from pathlib import Path
from rig import Rig,ROOT,levels
import level_format as L
dest=Path(sys.argv[1]).resolve()
if ROOT in [dest,*dest.parents]:raise SystemExit('Choose a folder outside the repository: these files contain level data.')
dest.mkdir(parents=True,exist_ok=True)
files=levels(packs=False);names=sys.argv[2:] or [n for n in sorted(files) if n!='_base']
base=files['_base'];out={};BOUNCY=int(os.environ.get('NIGHTS_BOUNCY',0))
SKIP=('fever','freeballcover','bumperhole','flipper')
for name in names:
    d=files[name];r=Rig()
    objs=list(zip(r.load(d),L.read_level(d)['objects']))+list(zip(r.load(base),L.read_level(base)['objects']))
    rec=out[name]={'movers':[],'bricks':[],'edges':[],'shots':[]}
    seen=set()
    for i,(p,o) in enumerate(objs):
        if o['kind']=='brick':
            a,b=r.r32(p+0xe8),r.r32(p+0xec)
            rec['bricks'].append([i,[[r.rf(q),r.rf(q+4)] for q in range(a,b,8)]])
        if o['kind'] in('brick','poly'):
            r.call(0x4a2f30,eax=p)
            a,b=r.r32(p+0x108),r.r32(p+0x10c);e=[]
            for q in range(a,b,4):
                l=r.r32(q);e.append([r.rf(l+k) for k in(0xec,0xf4,0xf0,0xf8,0x104,0x108)]+[r.r8(l+0x111),r.r8(l+0x110)])
            rec['edges'].append([i,e,r.r8(p+0x12d),r.r8(p+0x12e)])
        m=o['mover']
        if m and not m.get('parent') and m['ref'] not in seen:
            seen.add(m['ref']);q=r.r32(p+0x48)
            for t in(0,1,37,250,1234,5003):
                r.call(0x49d430,t,0.0,eax=q)
                rec['movers'].append([i,t,r.rf(q+0x54),r.rf(q+0x58),r.rf(q+0x64)])
            r.call(0x49d430,0,0.0,eax=q)
    # full flights: fresh load each time so moving objects start at tick 0
    for deg in (17,38,61,83,104,127,149,166):
        r=Rig();objs=list(zip(r.load(d),L.read_level(d)['objects']))+list(zip(r.load(base),L.read_level(base)['objects']))
        ball=r.call(0x428380,4);r.w32(ball+0x10,2);r.w32(ball+4,1000)
        a=math.radians(deg);vt=r.r32(ball)
        r.wf(ball+0x13c,6.0);r.w32(ball+0x1a4,BOUNCY);r.w8(ball+0x140,0);r.w8(ball+0x24,1)
        sx,sy=325+42*math.cos(a),30+42*math.sin(a)
        r.call(r.r32(vt+0x44),sx,sy,ecx=ball);r.call(r.r32(vt+0x4c),4*math.cos(a),4*math.sin(a),ecx=ball)
        for p,o in objs:
            if 'peg' in o:r.w8(p+0x24,1);r.w8(p+0x25,1)     # the game switches every peg on at level start
        live=[(p,o) for p,o in objs if (o['collidable'] or 'peg' in o) and o['kind'] in('circle','brick','poly') and o.get('id') not in SKIP]
        vec=r.alloc(16);arr=r.alloc(4*len(live)+4);r.w32(vec+4,arr);r.w32(vec+12,arr+4*len(live)+4)
        path=[];hits=[]
        for tick in range(1,900):
            for p,o in objs:
                if o['mover'] and o['kind'] in('circle','brick','poly','line'):r.call(r.r32(r.r32(p)+0x58),ecx=p)
            r.call(r.r32(vt+0x58),ecx=ball)
            bx=[r.rf(ball+k) for k in(0x14,0x18,0x1c,0x20)];n=0
            for p,o in live:
                l,t,R,b=struct.unpack('<4f',r.u.mem_read(p+0x14,16))
                if l<=bx[2] and R>=bx[0] and t<=bx[3] and b>=bx[1]:r.w32(arr+4*n,p);n+=1
            r.w32(vec+8,arr+4*n)
            if n:hits.append(tick) if r.call(0x493390,ball,vec,0)&255 else None
            if r.r8(ball+0x141)==0:
                r.call(r.r32(vt+0x44),r.rf(ball+0xec)+r.rf(ball+0xfc),r.rf(ball+0xf0)+r.rf(ball+0x100),ecx=ball)
            x,y=r.rf(ball+0xec),r.rf(ball+0xf0);path.append([x,y,r.rf(ball+0xfc),r.rf(ball+0x100)])
            if y-6>570 or not -20<x<680:break
        rec['shots'].append({'deg':deg,'bouncy':BOUNCY,'path':path,'hits':hits})
    print(name,[len(s['path']) for s in rec['shots']],[len(s['hits']) for s in rec['shots']],flush=True)
(dest/'native.json').write_text(json.dumps(out))
(dest/'levels.json').write_text(json.dumps({k:L.read_level(v) for k,v in files.items()}))
