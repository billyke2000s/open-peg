"""Read every level with level_format.py and with the game's own loader, then compare each field."""
import collections,struct
from rig import Rig,levels
import level_format as L
files=levels()
base={'rolly':(0x38,'f'),'bouncy':(0x34,'f'),'collidable':(0x24,'b'),'visible':(0x25,'b'),'canmove':(0x26,'b'),'background':(0x27,'b'),'foreground':(0x28,'b'),'foreground2':(0x29,'b'),'baseobj':(0x2a,'b'),'ballstopreset':(0x2b,'b'),'drawsort':(0x2c,'b'),'drawshadow':(0x31,'b'),
 'solidcolor':(0x40,'I'),'maxbouncevel':(0x3c,'f'),'imagedx':(0xb8,'f'),'imagedy':(0xbc,'f'),'imagerot':(0xc0,'f'),'sound':(0x54,'I'),'subid':(0xb0,'I'),'flipperflags':(0xcc,'I'),'id':(0x5c,'s'),'image':(0x94,'s'),'logic':(0x78,'s')}
kind={'circle':{'position':(0xec,'2f'),'radius':(0x13c,'f')},
'brick':{'radius':(0x148,'f'),'angle':(0x14c,'f'),'leftangle':(0x150,'f'),'rightangle':(0x154,'f'),'thickness':(0x158,'f'),'brickrotation':(0x15c,'f'),'subdiv':(0x168,'I'),'type':(0x16c,'I'),'texflip':(0x180,'b'),'anchor181':(0x181,'b'),'anchor182':(0x182,'b'),'position':(0x114,'2f'),'growtype':(0x13c,'I'),'scale':(0x124,'f'),'normaldir':(0x134,'i')},
'poly':{'position':(0x114,'2f'),'scale':(0x124,'f'),'normaldir':(0x134,'i'),'growtype':(0x13c,'I'),'imagetile':(0x12f,'b'),'imagemirror':(0x130,'b')},
'hole':{'position':(0xf4,'2f'),'width':(0x104,'i'),'height':(0x108,'i'),'score':(0xf0,'I'),'outdelay':(0xe8,'I'),'circular':(0x10c,'b'),'exitvel':(0xfc,'2f')},
'line':{'onesided':(0x111,'b')},
'emitter':{'emitterimage':(0x12c,'s'),'position':(0xe4,'2f'),'width':(0xf8,'i'),'height':(0xfc,'i'),'max':(0x108,'i'),'fastforward':(0x938,'i'),'randrate':(0x934,'f'),'softwarerate':(0x95c,'f'),'hardwarerate':(0x960,'f'),'spiralcount':(0x948,'f'),'alphafadeat':(0x950,'f'),'alphainto':(0x954,'f'),'duration':(0x958,'f'),'triggerobj':(0x110,'s')}}
mover={'type':(0x10,'i'),'radius':(0x18,'i'),'offset':(0x14,'i'),'time':(0x1c,'I'),'phase':(0x20,'f'),'moverotation':(0x24,'f'),'radius2':(0x28,'i'),'pause1':(0x2c,'I'),'phase1':(0x30,'i'),'pause2':(0x34,'I'),'phase2':(0x38,'i'),'maxangle':(0x3c,'f'),'postdelayphase':(0x40,'f'),'rotation':(0x44,'f'),'anchor':(0x5c,'2f'),'parent_offset':(0x4c,'2f')}
KN={'line':2,'poly':3,'circle':5,'brick':6,'hole':8,'emitter':9}
checks=collections.Counter();bad=collections.Counter();ex={}
def get(r,a,t):
    if t=='f':return r.rf(a)
    if t=='2f':return [r.rf(a),r.rf(a+4)]
    if t=='b':return bool(r.r8(a))
    if t=='I':return r.r32(a)
    if t=='i':return r.i32(a)
    n=r.r32(a+0x14);cap=r.r32(a+0x18);p=a+4 if cap<16 else r.r32(a+4)
    return bytes(r.u.mem_read(p,n)).decode('cp1252')
ok=0;objs=0
for k,d in files.items():
    r=Rig();ptr=r.load(d);lv=L.read_level(d)
    full=r.consumed==len(d) and len(ptr)==len(lv['objects'])
    ok+=full
    if not full:print('MISMATCH',k,r.consumed,len(d),len(ptr),len(lv['objects']))
    for p,o in zip(ptr,lv['objects']):
        objs+=1
        def test(tab,rec,at,tag):
            for f,(off,t) in tab.items():
                v=rec.get(f)
                if v is None:continue
                g=get(r,at+off,t);checks[tag+f]+=1
                same=all(struct.pack('<f',a)==struct.pack('<f',b) for a,b in zip(v,g)) if t=='2f' else (struct.pack('<f',v)==struct.pack('<f',g) if t=='f' else v==g)
                if not same:bad[tag+f]+=1;ex.setdefault(tag+f,(k,o['kind'],v,g))
        test(base,o,p,'');test(kind.get(o['kind'],{}),o,p,o['kind']+'.')
        m=o['mover'];q=r.r32(p+0x48)
        while m:
            assert q;test(mover,m,q,'mover.');m=m.get('parent');q=r.r32(q+0x48)
        if 'peg' in o:
            q=r.r32(p+0xd0);test({'type':(0x10,'I'),'hit':(0x14,'b'),'variable':(0x15,'b'),'crumble':(0x16,'b')},o['peg'],q,'peg.')
        else:assert r.r32(p+0xd0)==0
print('levels',ok,'/',len(files),'objects',objs,'field checks',sum(checks.values()),'mismatches',sum(bad.values()))
for f in bad:print(f,bad[f],'/',checks[f],ex[f])
raise SystemExit(bool(bad) or ok!=len(files))
