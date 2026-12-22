"""Record how the native CPU player scores a test shot (0044c9d0) and picks one (0044f940).

python tools/nights/record_cpu.py OUT_DIR   (OUT_DIR must be outside the repository)

The contacts and the finished shots are made up; the scoring and the choice are the game's own code. Greens that start
a chain (Multiball, Space Blast, Flower Power) and the Electrobolt are left out: they need a whole copied board.
"""
import sys,json,random
from pathlib import Path
from rig import ROOT,levels
from rules_rig import Rules,pop
MASTERS=[1,2,4,6,7,12,13]
class Cpu(Rules):
    def __init__(s,data,base):
        super().__init__();s.board(data);s.quiet(0x4923c0)
        s.search=s.alloc(0x200);s.w32(s.search+4,s.b);s.w32(s.b+0x700,s.search);s.w32(0x6cbdac,s.search)
        s.base={}
        for p,o in zip(s.load(base[0]),base[1]):s.base.setdefault((o.get('id') or '')+('*' if o['kind']=='hole' else ''),p)
    def stub(s,u,a,n,x):
        if s.imp.get(a)=='OutputDebugStringA':s.leave(0,4)
        else:super().stub(u,a,n,x)
    def shot(s):
        p=s.alloc(0x260);s.call(0x44b1b0,p);return p
def fields(g,p):return [g.i32(p+o) for o in(0x1b4,0x1b8,0x1b0,0x1bc)]+[g.r8(p+0x204)]+[g.i32(p+o) for o in(0x1c4,0x1cc,0x1d0,0x1d4,0x1d8,0x1e0)]
def main():
    out=Path(sys.argv[1]).resolve()
    if ROOT in [out,*out.parents]:raise SystemExit('Choose a folder outside the repository.')
    import level_format as L
    lv=levels(packs=False);g=Cpu(lv['bjorn1'],(lv['_base'],L.read_level(lv['_base'])['objects']));lg=g.lg;rng=random.Random(5)
    scores=[]
    for n in range(1500):
        duel=rng.random()<.6;cpu=duel or rng.random()<.3;skill=rng.choice([-1,0,1,10]) if cpu else 10;master=rng.choice(MASTERS);left=rng.choice([1,2,3,4,8,14,20]);active=rng.random()<.3
        g.w8(lg+0x1a8,int(duel));g.w8(lg+0x2d8,int(cpu));g.w32(0x6cbdb4,skill);g.w32(0x6cbdb0,master);g.w8(0x6cbda5,int(active));g.w8(lg+0x107,0)
        p=g.shot();g.w32(p+0x1b0,left);fire=rng.random()<.2;g.w8(p+0x165,int(fire));t=0;ev=[]
        pegs=rng.sample(g.pegs,14)
        for k in range(rng.randint(1,12)):
            t+=rng.randint(1,60);g.w32(0x6cbda8,t)
            kind=rng.choice(['peg']*8+['freeball','freeball*','flipper','freeballcover','bumperhole','wall'])
            c=0
            if kind=='peg':
                obj,_,_=pegs[k] if rng.random()<.9 else pegs[max(0,k-1)];c=rng.choice([1,1,2,2,3,4]);i=[q[0] for q in pegs].index(obj)
                if not any(e[0]=='peg' and e[2]==i for e in ev):g.w32(g.r32(obj+0xd0)+0x10,c)
                else:c=g.r32(g.r32(obj+0xd0)+0x10)
                g.w8(g.r32(obj+0xd0)+0x14,0)
                if c==2 and g.i32(p+0x1b0)<1:continue
            else:i=-1;obj=g.base[kind]
            g.call(0x44c9d0,obj,ecx=p);ev.append([kind,t,i,c,fields(g,p)])
            if g.r8(p+0x204):break
        scores.append(dict(duel=duel,cpu=cpu,skill=skill,master=master,left=left,active=active,fire=fire,events=ev))
    picks=[];rolls=[];g_pop=pop(g.u,0x44f320)
    def roll():v=rng.randrange(1<<30);rolls.append(v);return v
    g.patch(0x566c50,roll);S=g.search
    g.patch(0x44f320,lambda:(g.w32(S+0x58,500),g.leave(0,g_pop))[1])
    for n in range(4000):
        duel=rng.random()<.7;skill=rng.choice([-1,0,1,10]);guide=rng.random()<.25;fire=rng.random()<.15;clear=rng.random()<.1;rolls.clear()
        for o in(0x3c,0x44,0x48,0x64,0x68,0x74):g.w32(S+o,0)
        g.w8(S+0x4d,1);g.w32(S+0x50,500);g.w32(S+0x54,1);g.w32(S+0x58,499);g.w8(S+0x6c,int(guide));g.w8(S+0x6d,int(fire));g.w32(0x6cbdb4,skill)
        g.w8(lg+0x1a8,int(duel));g.w8(lg+0x107,int(clear));g.w32(lg+0x1ac,0);mine,other=rng.randrange(300)*1000,rng.randrange(300)*1000;g.w32(lg+0x200,mine);g.w32(lg+0x204,other)
        head=g.lst();g.w32(S+0x34,head);shots=[]
        for i in range(rng.randint(1,12)):
            p=g.shot();g.link(head,p);first=[-1,-1,-1];t=0;touch=-1
            for k in range(rng.choice([0,1,2,3,3,3])):t+=rng.randint(1,90);first[k]=t
            if first[0]>=0:touch=rng.choice([first[0],max(1,first[0]-rng.randint(1,60))])
            got=[x for x in first if x>=0];at=rng.choice(got+[-1]) if got else -1
            if at>=0 and at==first[2] and rng.random()<.5:at+=rng.randint(1,40)
            oranges=0 if at<0 else rng.randint(1,4);left=rng.choice([0,0,1,2,5,9]) if oranges else rng.randint(1,9)
            f=dict(score=rng.choice([0,rng.randint(1,900),rng.randint(1,9000),rng.randint(1,40000)]) if got else 0,left=left,oranges=oranges,contact=touch,first=first,orange=at,angle=round(1+i*.05,3),delay=rng.choice([0,60,120]))
            for o,v in((0x1b4,f['score']),(0x1b0,left),(0x1bc,oranges),(0x1c4,touch),(0x1cc,first[0]),(0x1d0,first[1]),(0x1d4,first[2]),(0x1d8,at),(0x220,f['delay'])):g.w32(p+o,v)
            g.wf(p+0x1ac,f['angle']);shots.append(f)
        g.call(0x44f940,S)
        picks.append(dict(duel=duel,skill=skill,guide=guide,fire=fire,clear=clear,score=[mine,other],shots=shots,angle=g.rf(S+0x64),wait=g.i32(S+0x68),none=not g.r32(S+0x3c),rolls=rolls[:]))
    # the angles it tries: the builder itself (0044dda0) on real boards, with the copying of the board cut off
    tries=[];real=[k for k in sorted(lv) if k!='_base']
    for n in range(240):
        name=real[n%len(real)];g=Cpu(lv[name],(lv['_base'],L.read_level(lv['_base'])['objects']));lg=g.lg;S=g.search
        for a in(0x44d7a0,0x44b4e0,0x454130,0x4a0620,0x61e8f0,0x61e8c0,0x61e600,0x61e550,0x61e2d0,0x448400):g.quiet(a)
        g.quiet(0x61e910,value=0)
        gun=g.r32(g.b+0xd4)
        for o,v in((0x114,325.),(0x118,30.),(0x16c,0.),(0x170,86.),(0x160,4.),(0x150,1.5)):g.wf(gun+o,v)
        for o in(0x10,0x1c,0x28,0x34):g.w32(S+o,g.lst())
        # only round pegs: where bricks are aimed at was already compared by record_shots
        pegs=[q for q in g.pegs if q[2]['kind']=='circle'];rng.shuffle(pegs);skill=rng.choice([-1,0,1,10]);bolt=rng.random()<.25;kind=1 if skill==10 and rng.random()<.4 else 0
        want=rng.choice([1,2,3,4,7,9,10,16,25]);col=([2]*want+[4]*rng.randint(0,2)+[3]+[1]*200)[:len(pegs)];keep=len(pegs) if rng.random()<.6 else min(len(pegs),rng.randint(2,12));pegs=pegs[:keep];col=col[:keep];v=g.alloc(16);it=g.alloc(64);head=g.lst();g.w32(lg+0x3f8,head)
        for (p,i,o),c in zip(pegs,col):
            g.w32(g.r32(p+0xd0)+0x10,c);g.w8(g.r32(p+0xd0)+0x14,0);g.link(head,p);g.w32(v,p);g.call(0x43dfa0,lg+(0x40c if c==2 else 0x418),v,ebx=it)
        rolls.clear();g.patch(0x566c50,roll);g.w32(0x6cbdb4,skill);inorder=sorted(zip(pegs,col),key=lambda q:q[0][0]);g.w8(lg+0x2d8,1);g.w32(lg+0x250,1);g.w32(lg+0x2d0,int(bolt));g.w32(lg+0xec,0);g.wf(lg+0xec,-1.2);g.w32(S+0x74,kind);g.w32(S+0x54,10);g.w32(S+0x60,100);g.w32(S+0x100,0)
        own=-1.2
        # FindBucket: a hole whose mover takes 600 ticks
        hole=g.base['freeball*'];g.patch(0x40f0e0,lambda hole=hole:hole)
        g.call(0x44dda0,S,own,-1)
        got=[];h=g.r32(S+0x34);q=g.r32(h)
        while q!=h:p=g.r32(q+8);got.append([round(g.rf(p+0x1ac),6),g.i32(p+0x220)]);q=g.r32(q)
        tries.append(dict(name=name,skill=skill,bolt=bolt,zen=kind==1,own=own,pegs=[[*o['position'],c] for (_,_,o),c in inorder],shots=got,ticks=g.i32(S+0x50),rolls=rolls[:]))
    out.mkdir(parents=True,exist_ok=True);(out/'cpu.json').write_text(json.dumps({'scores':scores,'picks':picks,'tries':tries}));print(len(scores),'shots',sum(len(s['events']) for s in scores),'contacts,',len(picks),'choices')
if __name__=='__main__':main()
