"""Record small native pieces: two balls meeting, the CPU's flipper timing and the Magic Hat's flight.

python tools/nights/record_misc.py OUT_DIR   (OUT_DIR must be outside the repository)
"""
import sys,json,random
from pathlib import Path
from rig import ROOT,levels
from rules_rig import Rules
def main():
    out=Path(sys.argv[1]).resolve()
    if ROOT in [out,*out.parents]:raise SystemExit('Choose a folder outside the repository.')
    g=Rules();lg=g.board(levels()['bjorn1']);b=g.b;rng=random.Random(3)
    F=(0xec,0xf0,0xfc,0x100)
    def ball():p=g.alloc(0x200);g.call(0x491ac0,esi=p,ebx=0);g.wf(p+0x13c,6.);return p
    p,q=ball(),ball();pairs=[]
    for _ in range(2000):
        x,y=rng.uniform(50,600),rng.uniform(100,500);s=[x,y,rng.uniform(-8,8),rng.uniform(-8,8),x+rng.uniform(-13,13),y+rng.uniform(-13,13),rng.uniform(-8,8),rng.uniform(-8,8)]
        for o,v in zip(F,s):g.wf(p+o,v)
        for o,v in zip(F,s[4:]):g.wf(q+o,v)
        was=[g.rf(z+o) for z in(p,q) for o in F];hit=g.call(0x492830,ecx=p,edx=q)&255   # also swaps the speeds (00492ab0)
        pairs.append([was,hit,[g.rf(z+o) for z in(p,q) for o in F]])
    # flippers: 0x778 and 0x77c move the picture; the board starts 75 right and 40 down on the screen
    g.w32(b+0x778,75);g.w32(b+0x77c,40);rolls=[];log=[]
    def roll():v=rng.randrange(1<<30);rolls.append(v);return v
    g.patch(0x566c50,roll);g.patch(0x472240,lambda:(log.append('up'),g.leave(1,16))[1]);g.patch(0x472810,lambda:(log.append('down'),g.leave(1,8))[1])
    h=g.balls;g.link(h,p);flips=[]
    for _ in range(300):
        g.w32(lg+0x1c0,-1000);g.w32(lg+0x1c4,-1);run=[]
        x,y=rng.choice([rng.uniform(20,130),rng.uniform(540,640)]),rng.uniform(340,530);v=[rng.uniform(-3.5,3.5),rng.uniform(-3.5,3.5)]
        for t in range(1,400):
            if rng.random()<.02:x,y=rng.choice([rng.uniform(20,130),rng.uniform(540,640)]),rng.uniform(340,530);v=[rng.uniform(-3.5,3.5),rng.uniform(-3.5,3.5)]
            for o,k in zip(F,[x,y,*v]):g.wf(p+o,k)
            rolls.clear();log.clear();g.w32(lg+8,t);g.call(0x473a00,eax=lg)
            run.append([t,*[g.rf(p+o) for o in F],rolls[:],log[:],g.i32(lg+0x1c4)])
        flips.append(run)
    # the hat: fly a ball in empty space and note where the hat goes
    hats=[]
    for _ in range(60):
        p=ball();x,y=rng.uniform(40,610),rng.uniform(80,400)
        for o,v in zip(F,[x,y,rng.uniform(-6,6),rng.uniform(-6,6)]):g.wf(p+o,v)
        g.call(0x4926d0,p,1);k=g.r32(p+0x19c);run=[[g.rf(p+o) for o in F]]
        for t in range(120):
            g.w8(p+0x141,0);g.call(0x493950,ecx=p);g.wf(p+0xec,g.rf(p+0xec)+g.rf(p+0xfc));g.wf(p+0xf0,g.rf(p+0xf0)+g.rf(p+0x100))
            run.append([g.rf(p+0xec),g.rf(p+0xf0),g.rf(p+0x104),g.rf(p+0x108),g.rf(k+0xec) if k else None,g.rf(k+0xf0) if k else None])
        hats.append(run)
    out.mkdir(parents=True,exist_ok=True);(out/'misc.json').write_text(json.dumps(dict(pairs=pairs,flips=flips,hats=hats)));print('pairs',sum(q[1] for q in pairs),'of',len(pairs),'touch; flips',sum('up' in t[6] for r in flips for t in r),'; hats',len(hats))
if __name__=='__main__':main()
