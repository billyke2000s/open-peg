"""Record which pegs the game itself makes orange, purple and green, at the start of a level and on later turns.

python tools/nights/record_colours.py OUT_DIR [CASES]   (OUT_DIR must be outside the repository)

Runs the game's own code: 00468e50 (sort and pick orange), 00469600 (purple), 004692c0 (green), in the order 00469890
and 0046b6f0 call them. Its random numbers come from here and are written down, so the HTML version can be given the
same ones. Player progress and "is this the newest level" are answered here. Hits between turns go through 00471620.
"""
import sys,json,random
from pathlib import Path
from rig import ROOT,levels
import level_format as L
from rules_rig import Rules
class Colours(Rules):
    def __init__(s,data,base,rng,duel,newest,orange):
        super().__init__();s.rng=rng;lg=s.board(data,duel);s.duel=duel;s.rolls=[]
        A=s.contacts=s.alloc(0x200);s.w32(s.b+0x708,A);s.list=s.alloc(0x100)
        s.w32(s.b+0x780,650);s.w32(s.b+0x784,520)
        for a in(0x481880,0x40a8f0,0x45f790,0x45e900):s.quiet(a)
        s.w32(0x6cbd79,1)
        s.patch(0x566c50,s.roll);s.quiet(0x42dc90,20);s.quiet(0x42dcc0,int(newest))
        s.w32(lg+0x1b4,orange);s.w32(lg+0x24,int(duel))
        s.w32(lg+0x250,1);s.w32(lg+0x254,1);s.w32(lg+0x208,10);s.w32(lg+0x20c,10 if duel else 0)
        s.call(0x468e50,lg);s.call(0x469600,lg);s.call(0x4692c0,lg)
    def roll(s):
        v=s.rng.getrandbits(31);s.rolls.append(v);return v
    def seen(s):
        out=[]
        for p,_,_ in s.pegs:
            q=s.r32(p+0xd0);out.append(s.i32(q+0x10))
        r,s.rolls=s.rolls,[]
        return {'rolls':r,'colours':out}
    def hit(s,k):
        lg=s.lg;ball=s.alloc(0x200);s.call(0x491ac0,esi=ball,ebx=0);s.wf(ball+0xec,300.);s.wf(ball+0xf0,200.);s.w32(ball+4,5)
        s.w32(s.list,ball);s.w32(s.list+4,s.pegs[k][0]);A=s.contacts+0x48
        s.w32(A+4,s.list);s.w32(A+8,s.list+8);s.w32(A+12,s.list+8);s.call(0x471620,lg)
    def turn(s):
        lg=s.lg
        h=s.r32(lg+0x404);s.w32(h,h);s.w32(h+4,h);s.w32(lg+0x408,0)
        for o in(0x188,0x18c,8,0x4c):s.w32(lg+o,0)
        if s.i32(lg+0x1b0)>0:s.w32(lg+0x1b0,0);s.call(0x469600,lg)
        if s.r8(lg+0x1d):
            s.w8(lg+0x1d,0)
            if s.i32(lg+0x24)>0:s.w32(lg+0x24,s.i32(lg+0x24)-1);s.call(0x4692c0,lg)
def main():
    out=Path(sys.argv[1]).resolve()
    if ROOT in out.parents or out==ROOT:raise SystemExit('choose a folder outside the repository')
    out.mkdir(parents=True,exist_ok=True);n=int(sys.argv[2]) if len(sys.argv)>2 else 300
    every=levels(False);names=sorted(k for k in every if not k.startswith('_'));rng=random.Random(20261223);cases=[]
    names=[k for k in names if sum('peg' in o and o['kind'] in('circle','brick') for o in L.read_level(every[k])['objects'])>30]
    for i in range(n):
        name=names[i%len(names)];duel=rng.random()<.3;newest=rng.random()<.3;orange=rng.choice([25,25,25,10,40])
        g=Colours(every[name],None,rng,duel,newest,orange)
        pegs=[[o['position'][0],o['position'][1],o['peg']['type'],bool(o['peg']['variable'])] for _,_,o in g.pegs]
        case={'level':name,'pegs':pegs,'duel':duel,'newest':newest,'orange':orange,'steps':[g.seen()]}
        live=set(range(len(pegs)))
        for _ in range(rng.randint(3,8)):
            cols=case['steps'][-1]['colours'];greens=[k for k in live if cols[k]==4]
            pick=rng.sample(sorted(live),min(len(live)-3,rng.randint(0,6)))
            if greens and rng.random()<.5:pick.append(rng.choice(greens))
            pick=[k for k in dict.fromkeys(pick) if cols[k]!=2 or sum(cols[j]==2 for j in live)>8]
            for k in pick:g.hit(k)
            live-=set(pick);g.rolls=[];g.turn()
            case['steps'].append({'hits':pick,**g.seen()})
        cases.append(case)
        if i%50==49:print(i+1,flush=True)
    (out/'colours.json').write_text(json.dumps(cases));print(len(cases),'cases,',sum(len(c['steps']) for c in cases),'picks')
if __name__=='__main__':main()
