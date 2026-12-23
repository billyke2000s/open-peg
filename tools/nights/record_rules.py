"""Drive the native scoring, style shot and bucket catch code with made-up shots and record every result.

python tools/nights/record_rules.py OUT_DIR [CASES]   (OUT_DIR must be outside the repository)

Each case is a random string of contacts (pegs, wall, bucket rim, cover, ramp, flipper, catch, Fever hole) handed to
the function that handles them in the game (00471620). It calls the hit (004701b0), record (0046fde0), catch
(00470ea0) and score (00468200) code itself. The contacts are made up; the rules that run are the game's own.
"""
import sys,json,random
from check_rules import st0
from pathlib import Path
from rig import ROOT,levels
from rules_rig import Rules
from words_rig import Spoken
class Shots(Rules):
    def __init__(s,data,base,rng,duel,clear):
        super().__init__();s.rng=rng;lg=s.board(data,duel,clear);s.duel=duel
        A=s.contacts=s.alloc(0x200);s.w32(s.b+0x708,A);s.list=s.alloc(0x100)
        s.w32(s.b+0x780,650);s.w32(s.b+0x784,520)
        for a in(0x481880,0x40a8f0,0x45f790,0x45e900):s.quiet(a)
        s.w32(0x6cbd79,1)
        rng.shuffle(s.pegs);keep=s.pegs[:rng.randint(12,60)];s.w32(s.objects,s.objects);s.w32(s.objects+4,s.objects)
        s.pegs=keep;colours=[2]*rng.choice([3,6,9,12,18,25]);colours=(colours+[4,4,3]+[1]*60)[:len(keep)];rng.shuffle(colours)
        head=s.lst();s.w32(lg+0x3f8,head)
        for (p,i,o),c in zip(keep,colours):
            s.link(s.objects,p);s.link(head,p);q=s.r32(p+0xd0);s.w32(q+0x10,c);s.w8(q+0x14,0);s.w32(q+0x1c,0)
        # orange and other lists, as 00468e50 leaves them
        v=s.alloc(16);it=s.alloc(64)
        for (p,_,_),c in zip(keep,colours):s.w32(v,p);s.call(0x43dfa0,lg+(0x40c if c==2 else 0x418),v,ebx=it)
        s.colours=colours
        s.base={}
        for p,o in zip(s.load(base[0]),base[1]):
            s.base.setdefault((o.get('id') or '')+('*' if o['kind']=='hole' else ''),[]).append((p,o))
            s.w8(p+0x24,1);s.w8(p+0x25,1)
            if (o.get('id'),o['kind'])==('fever','hole'):
                s.link(s.objects,p)
                if duel:s.w32(p+0xf0,s.i32(p+0xf0)//2)   # as 00469890 does when a Duel board starts
        s.w32(lg+0x250,1);s.w32(lg+0x254,1);s.w32(lg+0x208,10);s.w32(lg+0x20c,10 if duel else 0)
    def ball(s,first=True,fire=False):
        p=s.alloc(0x200);s.call(0x491ac0,esi=p,ebx=0);s.w32(p+0xe8,0 if first else 7);s.w8(p+0x165,int(fire));s.wf(p+0xec,300.);s.wf(p+0xf0,200.);s.w32(p+4,5);return p
    def turn(s):
        """what 0046b6f0 clears before a shot, with its rule for the streak"""
        lg=s.lg
        k=s.i32(lg+0x3d4);s.w32(lg+0x3d4,-k if not s.duel and k>-1 else 0)
        for o in(0x188,0x18c,0x190,0x1a0,0xc,0x10,0x14,0x50,0x1b0,0x48,0x4c,0x1a4,0x38,8):s.w32(lg+o,0)
        for o in(0x18,0x19,0x1a,0x1b,0x1d):s.w8(lg+o,0)
        s.w32(lg+0xc8,s.r32(lg+0xc4))
        h=s.r32(lg+0x404);s.w32(h,h);s.w32(h+4,h);s.w32(lg+0x408,0)
    def touch(s,ball,obj):
        s.w32(s.list,ball);s.w32(s.list+4,obj);A=s.contacts+0x48
        s.w32(A+4,s.list);s.w32(A+8,s.list+8);s.w32(A+12,s.list+8);s.call(0x471620,s.lg)
    def state(s):
        lg=s.lg;p=s.i32(lg+0x1ac)
        return [s.i32(lg+0x188),s.i32(lg+0x18c),s.i32(lg+0x1b0),s.i32(lg+0x190),s.i32(lg+0x208+4*p),s.i32(lg+0x3d4),s.i32(lg+0x414),s.i32(lg+0x420),s.r8(lg+0x102),[s.i32(lg+0x2f8+4*(31*p+k)) for k in range(24)]]
class Told(Spoken,Shots):
    last=0
    def new(s):   # the words made since the last contact
        w=[q for q in s.shown(4) if q[1]>s.last];s.last=max([s.last]+[q[1] for q in w]);return w
def main():
    out=Path(sys.argv[1]).resolve();n=int(sys.argv[2]) if len(sys.argv)>2 else 150
    if ROOT in [out,*out.parents]:raise SystemExit('Choose a folder outside the repository: these files contain level data.')
    import level_format as L
    lv=levels(packs=False);b=lv['_base'];base=(b,L.read_level(b)['objects']);names=[k for k in sorted(lv) if k!='_base'];cases=[]
    for c in range(n):
        rng=random.Random(c);duel=c%4==3;clear=c%8==6;name=rng.choice(names);g=Told(lv[name],base,rng,duel,clear);g.speak();g.quiet(0x54fd60,1);lg=g.lg
        case={'duel':duel,'clear':clear,'kinds':[o['kind'] for _,_,o in g.pegs],'colours':g.colours,'spots':[[st0(g,g.r32(g.r32(p)+0x78),ecx=p),st0(g,g.r32(g.r32(p)+0x7c),ecx=p),g.rf(p+0x13c)] for p,_,_ in g.pegs],'bucket':[g.rf(g.base['freeball*'][0][0]+o) for o in(0xec,0xf0)],'shots':[]};left=list(range(len(g.pegs)))
        for shot in range(rng.randint(2,14)):
            if not left:break
            g.turn();t=0;fire=rng.random()<.2;py=rng.random()<.2;balls=[g.ball(True,fire)];ev=[]
            g.w32(lg+0x280,int(py));g.w32(lg+0x284,int(py));g.w32(lg+0x2c0,int(fire));g.w32(lg+0x2c4,int(fire));g.w32(g.b+0x774,1)
            todo=rng.choice([0,1,1,2,2,3,5,8,14,22])
            chain=rng.random()<.35
            for k in range(todo+rng.randint(0,4)):
                q=rng.random();t+=rng.randint(1,12) if chain else rng.randint(1,90);g.w32(lg+8,t)
                if q<.05 and len(balls)<3:balls.append(g.ball(False));g.w32(g.b+0x774,len(balls));ev.append(['ball',t,len(balls)]);continue
                bi=rng.randrange(len(balls)) if rng.random()<.3 else 0;b=balls[bi]
                x=float(rng.randint(-4,660));y=float(rng.randint(120,500) if rng.random()<.6 else rng.randint(40,515))
                vx=round(rng.uniform(-7,7),3);vy=round(rng.uniform(-9,9),3)
                g.wf(b+0xec,x);g.wf(b+0xf0,y);g.wf(b+0xfc,vx);g.wf(b+0x100,vy);g.w32(b+0x148,0)
                kind='peg'
                if q>.72:kind=rng.choice(['wall','freeball','freeballcover','bumperhole','flipper','flipper','flipper'])
                if kind=='peg':
                    if not left:break
                    j=left.pop(rng.randrange(len(left))) if rng.random()<.93 else rng.randrange(len(g.pegs))
                    if j in left:left.remove(j)
                    obj=g.pegs[j][0]
                else:j=0;obj=g.base[kind][0][0]
                g.touch(b,obj);ev.append([kind,t,bi,x,y,vx,vy,j,g.state(),g.new()])
            fever=g.r8(lg+0x102)
            for bi,b in enumerate(balls):
                t+=rng.randint(1,200);g.w32(lg+8,t)
                if fever:
                    j=rng.randrange(5);obj=g.base['fever*'][j][0];kind='feverhole'
                elif rng.random()<.75:j=0;obj=g.base['freeball*'][0][0];kind='bucket'
                else:continue
                up=rng.choice([10000,300,390,400]) if g.i32(b+0x180)>0 else 10000;g.w32(b+0x190,up)
                g.touch(b,obj);ev.append([kind,t,bi,0,up,0,0,j,g.state(),g.new()])
            case['shots'].append({'fire':fire,'pyramid':py,'events':ev})
            if fever:break
        case['holes']=[o.get('score') for _,o in g.base['fever*']]
        cases.append(case)
        if c%25==0:print(c,name,len(case['shots']),flush=True)
    out.mkdir(parents=True,exist_ok=True);(out/'rules.json').write_text(json.dumps(cases))
if __name__=='__main__':main()
