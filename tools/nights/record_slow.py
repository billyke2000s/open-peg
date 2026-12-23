"""python tools/nights/record_slow.py OUT_DIR [BALLS]   (OUT_DIR must be outside the repository)

Runs the original's slow motion and writes slow.json. Compare with compare_slow.mjs.
- looks: LastPegAhead (0040dac0) on real boards with one orange left, or a green that would finish the board. It flies a copy of
  the ball with the game's own contact code. AllWithin100 0040d890, FewBalls 0040da80 and WillHit 00493700 run inside it.
- clocks: StepSlowClock (0040e2c0) frame by frame, switched on the way StartSlowMotion (00471b80) and StartFever (0046f1d0) do.
Not run: the few lines in 0040de20 that decide whether to look at all. They were read only.
"""
import sys,json,random
from pathlib import Path
from rig import ROOT,levels
from rules_rig import Rules,QUIET
import level_format as L
QUIET.remove(0x408710)
class Slow(Rules):
    def __init__(s,data,base):
        super().__init__();s.board(data);b,lg=s.b,s.lg;s.w32(b+0x780,650);s.w32(b+0x784,560);s.quiet(0x471b30)
        s.mgr=s.r32(b+0x708);live=[(p,i) for p,i,_ in s.pegs]
        for i,(p,o) in enumerate(zip(s.load(base[0]),base[1])):
            if o['kind'] in('circle','brick','poly') and o['collidable'] and o.get('id') not in('fever','freeballcover','bumperhole','flipper'):live.append((p,None))
        for i,(p,o) in enumerate(zip(s.load(data),L.read_level(data)['objects'])):
            if 'peg' not in o and o['kind'] in('circle','brick','poly') and o['collidable']:s.w8(p+0x24,1);live.append((p,None))
        s.live=[p for p,_ in live];s.arr=s.alloc(12*len(live)+12)
        s.ball=s.alloc(0x200);s.call(0x491ac0,esi=s.ball,ebx=0);s.w32(s.ball+4,1000)
    def pick(s,rng):
        """a board with most pegs gone: returns the colours, 0 for a peg that is gone"""
        lg=s.lg;power=rng.choice([1,1,5,5,9,9]);clear=rng.random()<.25;kind=[0]*len(s.pegs);n=len(kind);some=rng.sample(range(n),min(n,rng.randint(3,14)))
        if power==1:
            for i in some:kind[i]=rng.choice([1,1,3])
            kind[some[0]]=2 if not clear or rng.random()<.5 else 1
            if clear:
                for i in some[1:]:kind[i]=0
        else:
            g=some[0];at=s.pegs[g][2]['position'];close=sorted(range(n),key=lambda i:sum((a-b)**2 for a,b in zip(s.pegs[i][2]['position'],at)))
            for i in some:kind[i]=rng.choice([0,1,3])
            kind[g]=4
            if rng.random()<.2:kind[some[1]]=4
            for i in close[1:1+rng.randint(1,4)]:
                if kind[i]!=4:kind[i]=2
            if rng.random()<.2:kind[some[2]]=2
        it=s.alloc(16);v=s.alloc(8);many=[0,0]
        for off in(0x40c,0x418):s.w32(lg+off+8,0);h=s.r32(lg+off+4);s.w32(h,h);s.w32(h+4,h)
        s.w8(lg+0x107,int(clear));s.w32(lg+0x1ac,0);s.w32(lg+0x250,power)
        k=0
        for (p,_,_),c in zip(s.pegs,kind):
            q=s.r32(p+0xd0);s.w32(q+0x10,c or 1);s.w8(q+0x14,int(not c));s.w8(p+0x24,int(c>0));s.w8(p+0x25,int(c>0))
            if c:s.link(s.r32(lg+0x3f8),p)   # every peg still lit-able, read on boards that must be cleared
            if c:s.w32(v,p);s.call(0x43dfa0,lg+(0x40c if c==2 else 0x418),v,ebx=it)
        for p in s.live:
            if s.r8(p+0x24):s.w32(s.arr+12*k,p);s.w32(s.arr+12*k+4,0);s.w32(s.arr+12*k+8,0);k+=1
        s.w32(s.mgr+4,s.arr);s.w32(s.mgr+8,s.arr);s.w32(s.mgr+0xc,s.arr+12*k);s.w32(s.mgr+0x10,s.arr+12*k)
        return kind,power,clear
    def look(s,x,y,vx,vy,fire):
        b=s.ball
        for o,q in((0xec,x),(0xf0,y),(0xfc,vx),(0x100,vy),(0x13c,11. if fire else 6.)):s.wf(b+o,q)
        s.w8(b+0x165,int(fire));was=[s.rf(b+o) for o in(0xec,0xf0,0xfc,0x100)]
        return was+[int(fire),s.call(0x40dac0,s.b,b)&255]
def clocks(g,rng):
    b=g.b;out=[]
    for n in range(300):
        g.w8(g.lg+0x105,1);g.w8(b+0xda,1)
        for o in(0xdb,0xdc):g.w8(b+o,0)
        for o in(0xe4,0xe8,0xf0,0xf4):g.w32(b+o,0)
        g.w32(b+0xec,100);run=[];op='slow' if n%2 else 'fever'
        g.w32(b+0xe4,100 if n%2 else 10000)
        if op=='fever':g.w32(b+0xf0,500);g.w32(b+0xf4,1)
        when=rng.randint(1,900)
        for t in range(1700):
            act=''
            if t==when and op=='fever' and g.r8(b+0xda) and g.i32(b+0xf0)==0:g.w32(b+0xf0,1000);g.w32(b+0xf4,1);act='calm'
            if t==when and op=='slow' and rng.random()<.6 and g.r8(b+0xda) and g.i32(b+0xe4):g.w32(b+0xe4,1);act='click'
            g.call(0x40e2c0,eax=b);on=g.r8(b+0xda);run.append([act,int(not g.r8(b+0xdb)),on,g.i32(b+0xec) if on else 0,g.i32(b+0xe8) if on else 0])
            if not on:break
        out.append([op,run])
    return out
def main():
    out=Path(sys.argv[1]).resolve();n=int(sys.argv[2]) if len(sys.argv)>2 else 20000
    if ROOT in [out,*out.parents]:raise SystemExit('Choose a folder outside the repository.')
    lv=levels(packs=False);base=(lv['_base'],L.read_level(lv['_base'])['objects']);names=[k for k in sorted(lv) if k!='_base'];rng=random.Random(11);looks=[];yes=total=0
    names=[k for k in names if sum('peg' in o and o['kind'] in('circle','brick') for o in L.read_level(lv[k])['objects'])>20]
    boards=max(1,n//100)
    for k in range(boards):
        name=names[k%len(names)];g=Slow(lv[name],base);kind,power,clear=g.pick(rng);balls=[]
        near=[i for i,c in enumerate(kind) if c in(2,4)] or [i for i,c in enumerate(kind) if c]
        for _ in range(n//boards):
            x,y=g.pegs[rng.choice(near)][2]['position'];x+=rng.uniform(-75,75);y+=rng.uniform(-75,75)
            balls.append(g.look(x,y,rng.uniform(-6,6),rng.uniform(-6,8),rng.random()<.1))
        yes+=sum(b[-1] for b in balls);total+=len(balls);looks.append(dict(level=name,kind=kind,index=[i for _,i,_ in g.pegs],power=power,clear=clear,balls=balls))
        if k%50==0:print(k,name,flush=True)
    out.mkdir(parents=True,exist_ok=True);(out/'slow.json').write_text(json.dumps(dict(looks=looks,clocks=clocks(g,rng))))
    (out/'levels.json').write_text(json.dumps({k:L.read_level(v) for k,v in lv.items()}));print(total,'balls,',yes,'seen coming')
if __name__=='__main__':main()
