"""Record what the native Electrobolt, Space Blast, Flower Power and aim-help functions do on real boards.

python tools/nights/record_powers.py OUT_DIR   (OUT_DIR must be outside the repository)
"""
import sys,json,math,random
from pathlib import Path
from rig import Rig,ROOT,levels
from check_rules import st0
import level_format as L
def setup(g,data,rng):
    """a LogicMgr with just the fields these functions read; peg colours are drawn here, not by the game"""
    objs=list(zip(g.load(data),L.read_level(data)['objects']))
    lg=g.alloc(0x500);board=g.alloc(0xa00);g.w32(lg+0x184,board)
    for o in(0x710,0x724,0xd4):g.w32(board+o,g.alloc(0x1000))
    head=g.alloc(16);g.w32(lg+0x3f8,head);g.w32(head,head);g.w32(head+4,head);last=head;pegs=[]
    for i,(p,o) in enumerate(objs):
        if 'peg' not in o or o['kind'] not in('circle','brick'):continue
        g.w8(p+0x24,1);g.w8(p+0x25,1);n=g.alloc(16);g.w32(n,head);g.w32(n+4,last);g.w32(n+8,p);g.w32(last,n);g.w32(head+4,n);last=n
        pegs.append((p,i))
    kinds=[2]*25+[4]*2+[3]+[1]*max(0,len(pegs)-28);rng.shuffle(kinds);kinds=kinds[:len(pegs)]
    for (p,i),k in zip(pegs,kinds):g.w32(g.r32(p+0xd0)+0x10,k);g.w8(g.r32(p+0xd0)+0x14,0)
    g.w32(lg+0x414,kinds.count(2));bolt=g.alloc(0x80);g.w32(lg+0x74,bolt);ball=g.alloc(0x400)
    return lg,bolt,ball,pegs,kinds
def main():
    dest=Path(sys.argv[1]).resolve()
    if ROOT in [dest,*dest.parents]:raise SystemExit('Choose a folder outside the repository: these files contain level data.')
    out={};rng=random.Random(1)
    for name,data in sorted(levels(packs=False).items()):
        if name=='_base':continue
        g=Rig();hits=[];lg,bolt,ball,pegs,kinds=setup(g,data,rng);ids={p:i for p,i in pegs}
        def hit():hits.append(ids[g.arg(1)]);g.leave(0,12);return None
        g.patch(0x4701b0,hit)
        for a,n in((0x478a50,12),(0x456fd0,20),(0x45d590,8),(0x45e6b0,12),(0x46fda0,0)):g.patch(a,(lambda n:lambda:g.leave(0,n))(n))
        g.patch(0x428260,lambda:0);one=pegs[0][0];g.patch(0x40f0e0,lambda:one)
        pos={};piece={}
        for p,i in pegs:
            vt=g.r32(p);pos[i]=[st0(g,g.r32(vt+0x78),ecx=p),st0(g,g.r32(vt+0x7c),ecx=p)]
            if g.call(g.r32(vt+0xc),ecx=p)==6:
                g.call(0x4a2f30,eax=p);piece[i]=[]
                for q in range(g.r32(p+0x108),g.r32(p+0x10c),4):
                    l=g.r32(q);v=g.r32(l);piece[i].append([st0(g,g.r32(v+0x78),ecx=l),st0(g,g.r32(v+0x7c),ecx=l)])
                g.call(0x496720,g.alloc(64),esi=p);piece[i].append([g.i32(p+0x170+4*k) for k in range(4)])
        rec=out[name]={'kinds':dict(zip((i for _,i in pegs),kinds)),'pos':pos,'piece':piece,'runs':[]}
        greens=[(p,i) for (p,i),k in zip(pegs,kinds) if k==4]+rng.sample(pegs,4)
        for p,i in greens:
            pk=g.r32(p+0xd0)
            was=g.r8(pk+0x14);g.w8(pk+0x14,1)
            tx,ty=rng.randint(66,586),rng.choice([586.0,512.0])
            for big in(0,1) if p==greens[0][0] else (0,):
                hits.clear();g.w32(bolt+0xc,tx);g.wf(bolt+0x10,ty);g.w8(lg+0x1f8,big)
                g.call(0x46d290,lg,ball,p);rec['runs'].append(['bolt',i,[tx,ty,big],hits[:]])
            tx,ty=rng.randint(66,586),512.0;g.w32(bolt+0xc,tx);g.wf(bolt+0x10,ty);vp,vv=g.alloc(16),g.alloc(16);g.call(0x46cd10,vp,vv,ecx=lg,eax=p)
            rec['runs'].append(['glow',i,[tx,ty,0],[[ids[g.r32(q)],g.rf(v)] for q,v in zip(range(g.r32(vp+4),g.r32(vp+8),4),range(g.r32(vv+4),g.r32(vv+8),4))]])
            for f,k in((0x46c610,'blast'),(0x46c9c0,'flower')):
                hits.clear()
                if k=='blast':g.call(f,lg,ball,eax=p)
                else:g.call(f,lg,ball,ecx=p)
                rec['runs'].append([k,i,[],hits[:]])
            g.w8(pk+0x14,was)
        print(name,len(pegs),[(r[0],len(r[3])) for r in rec['runs'][:4]],flush=True)
    g=Rig();lg=g.alloc(0x500);board=g.alloc(0xa00);gun=g.alloc(0x400);g.w32(lg+0x184,board);g.w32(board+0xd4,gun)
    for o,v in((0x114,325.),(0x118,30.),(0x16c,0.),(0x170,86.),(0x160,4.)):g.wf(gun+o,v)
    aims=[]
    for _ in range(1500):
        x,y=rng.randint(0,650),rng.randint(-20,560);aims.append([x,y,st0(g,0x4689d0,float(x),float(y),eax=lg)])
    out['_aim']=aims
    (dest/'powers.json').write_text(json.dumps(out))
if __name__=='__main__':main()
