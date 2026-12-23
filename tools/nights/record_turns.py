"""python tools/nights/record_turns.py OUT_DIR [CASES]   (OUT_DIR must be outside the repository)

Runs the original from the end of a shot until the next ball can be fired, or the level is over, and writes turns.json.
Real pegs are hit through the game's own contact code (00471620), the balls are taken away, and then LogicMgr::Update
(004771a0) runs once a tick, with the panel's score (004665d0), the ball tube (00466090) and the coin (0045b4b0) after it,
in the order the game runs them. Only sound, music and particles are cut off; the words that float over the board run too, with stand-in fonts. Compare with compare_turns.mjs.
"""
import sys,json,random
from pathlib import Path
import rules_rig
from words_rig import Spoken
from rig import ROOT,levels
for a in (0x463cc0,0x463da0,0x463e80):rules_rig.QUIET.remove(a)   # the tube and the panel's score run for real here
from record_rules import Shots
from check_rules import st0
import level_format as L
class Turns(Spoken,Shots):
    def __init__(s,*a):
        super().__init__(*a);b,lg=s.b,s.lg;v=s.v=s.r32(b+0x718);s.w32(v+8,b);s.w32(v+4,s.app)
        im=s.alloc(0x40);s.w32(im+0x24,20);s.w32(im+0x28,20);s.w32(0x6ca4e0,im)
        s.coin=0;s.over=0
        s.speak()   # the words on screen are the game's own too (engine/texts.js)
        def coin():
            win=s.r8(s.reg('esp')+12);s.coin=s.alloc(0x100);s.w32(s.coin+0x10,250);s.w32(s.coin+0x30,s.start);s.w32(s.coin+0x34,int(win!=0));s.leave(s.coin,12)
        s.patch(0x45d540,coin)
        def effect():s.leave(s.coin if s.arg(0)==8 else 0,s.pops[0x45f9d0])
        s.quiet(0x45f9d0);s.hooks[0x45f9d0]=effect
        s.quiet(0x54fd60,1)   # 3D drawing is on, as on any PC of today: Fever's count then starts after 120 ticks, not 100
        def end():s.over=1;s.w32(s.lg+4,5);s.leave(0,0)   # it sets state 5 first
        s.patch(0x46be60,end)
        for a in(0x44d7a0,0x40e120,0x46b5c0,0x46b100,0x452210,0x450d60,0x46ace0,0x45f070,0x45efc0,0x410a60,0x4558f0):
            if a not in s.pops:s.quiet(a)
        for q,_,_ in s.pegs:s.w32(q+4,1000)   # the board keeps every peg alive
    def step(s):
        lg,v=s.lg,s.v;s.call(0x4771a0,eax=lg);s.call(0x4665d0,edi=v);s.call(0x466090,v)
        c=s.coin
        if c:
            s.w32(c+0xc,s.r32(c+0xc)+1)
            if s.i32(c+0xc)>250:s.coin=0
            else:s.call(0x45b4b0,ecx=c)
        s.tick()
    def look(s):
        lg,v=s.lg,s.v;a,e=s.r32(v+0x180),s.r32(v+0x184);p=s.i32(lg+0x1ac)
        return dict(state=s.i32(lg+4),player=p,left=s.i32(lg+0x408),shot=s.i32(lg+0x188),shown=s.i32(lg+0x1ec),score=[s.i32(lg+0x200),s.i32(lg+0x204)],balls=[s.i32(lg+0x208),s.i32(lg+0x20c)],
          panel=[s.i32(v+0xac),s.i32(v+0xb0)],tube=(e-a)//8 if a else 0,still=s.r8(v+0x178),low=s.i32(v+0x104),loading=s.i32(lg+0x1bc),coin=s.i32(s.coin+0x30) if s.coin else None)
def main():
    out=Path(sys.argv[1]).resolve();n=int(sys.argv[2]) if len(sys.argv)>2 else 200
    if ROOT in [out,*out.parents]:raise SystemExit('Choose a folder outside the repository.')
    lv=levels(packs=False);b=lv['_base'];base=(b,L.read_level(b)['objects']);names=[k for k in sorted(lv) if k!='_base'];cases=[];total=0
    for c in range(n):
        rng=random.Random(1000+c);duel=c%2==1;g=Turns(lv[rng.choice(names)],base,rng,duel,False);lg,v=g.lg,g.v;g.turn()
        me=rng.randrange(2) if duel else 0;balls=[rng.choice([0,1,1,2,3,5,9,10,13,14,16]) for _ in 'ab'];balls=balls if duel else [balls[0],0]
        score=[rng.randrange(0,60000)*5 for _ in 'ab'] if duel else [rng.randrange(0,60000)*5,0]
        g.w32(lg+0x1ac,me)
        for i in(0,1):g.w32(lg+0x208+4*i,balls[i]);g.w32(lg+0x200+4*i,score[i]);g.w32(v+0xac+4*i,score[i])
        g.call(0x463c10,eax=balls[me],ebx=v)
        want=rng.choice([0,0,1,2,3,6,12,25]);kind=rng.choice(['any','any','orange','orange','plain','fever']);ball=g.ball();g.w32(g.b+0x774,1);hit=[];t=0;extra=c%4>1;holes=[]
        order=sorted(range(len(g.pegs)),key=lambda j:g.colours[j]!=2) if kind=='fever' else range(len(g.pegs))
        if kind=='fever':want=g.colours.count(2)+rng.choice([0,0,1,4])
        for j in order:
            p=g.pegs[j][0]
            if len(hit)>=want:break
            if kind=='plain' and g.colours[j]==2 or kind=='orange' and not hit and g.colours[j]!=2:continue
            t+=rng.randint(1,60);g.w32(lg+8,t);g.wf(ball+0xec,300.);g.wf(ball+0xf0,300.);g.touch(ball,p);hit.append([j,t])
            if extra and rng.random()<.3:n_=rng.choice([10000,25000,50000]);g.call(0x468200,eax=lg,ecx=n_);holes.append([len(hit),n_])   # another ball falls in a hole worth this much
        gone=rng.randint(1,len(hit)) if hit and rng.random()<.25 else 0   # pegs taken away during the shot to free a stuck ball
        for _ in range(gone):g.call(0x471ca0,ecx=lg)
        g.w32(lg+0xc,0);g.w32(lg+0x14,0);triple=rng.random()<.3;caught=not hit and rng.random()<.2
        g.w8(lg+0x70,int(triple));g.w8(lg+0x1a,int(caught));roll=rng.randrange(100);g.start=rng.randrange(360);g.w32(lg+0x30,roll)
        shared=c%5==4   # a challenge of two boards that share their balls
        if shared:
            q=g.alloc(0x200);l=g.alloc(0x80);g.w32(q+0xb8,9);g.w32(q+0x194,l);g.w32(q+0x198,l+2*0x1c);g.w32(g.b+0x6f4,q)
        g.w32(lg+0x1a0,0);g.w32(lg+0x3c,0);g.w32(g.balls,g.balls);g.w32(g.balls+4,g.balls);g.w32(g.b+0x774,0);g.w32(lg+4,2);g.w32(lg+8,500)
        fever=g.r8(lg+0x102);spots=[[st0(g,g.r32(g.r32(p)+0x78),ecx=p),st0(g,g.r32(g.r32(p)+0x7c),ecx=p),g.rf(p+0x13c)] for p,_,_ in g.pegs]
        case=dict(shared=shared,spots=spots,duel=duel,player=me,balls=balls,score=score,kinds=[o['kind'] for _,_,o in g.pegs],colours=g.colours,hit=hit,holes=holes,gone=gone,triple=triple,caught=caught,roll=roll,start=g.start,fever=fever,sum=g.state(),log=[],over=0)
        was=None;case['words']=[];seen=None
        end=6000
        for tick in range(6000):
            g.step();now=g.look()
            if now!=was:case['log'].append([tick,now]);was=now
            w=g.shown(4);key=[[q[k] for k in (0,1,2,5,10)] for q in w]
            if key!=seen or w and tick%20==0:case['words'].append([tick,w]);seen=key
            if now['state']==1 and now['loading']==0 and end==6000:end=tick+rng.choice([0,0,250])   # some go on, to see the panel count up
            if g.over or tick>=end:break
        else:raise SystemExit('case %d never ended: %s'%(c,was))
        case['over']=g.over;case['ticks']=tick;total+=tick;cases.append(case)
        if c%25==0:print(c,duel,len(hit),tick,'over' if g.over else '',flush=True)
    out.mkdir(parents=True,exist_ok=True);(out/'turns.json').write_text(json.dumps(cases));print(len(cases),'turns',total,'ticks')
if __name__=='__main__':main()
