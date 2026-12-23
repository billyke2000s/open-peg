"""Record the start and the end of a level. record_start.py <out.json> [cases] [seed]

The original's own functions run on real levels: which pegs lie behind the flippers and what happens to them (0046a0f0, 0046a190), how the
pegs and the level's name come up tick by tick and what a click does (00407f70, 00473490, 004751a0, 0040fac0), when the first turn begins
(00473740), the help tips (0046b100), and the ribbon, the badge and the words before the end window (0046be60, 0046bfa0).
Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository. Compare with compare_start.mjs.
"""
import json,random,struct,sys
import rules_rig
EVERY=list(rules_rig.QUIET)
import record_words
for a in(0x468dd0,0x461950):
    if a in rules_rig.QUIET:rules_rig.QUIET.remove(a)
from record_colours import Colours
from rig import ROOT,levels
import level_format as L
class Rig(record_words.Rig):   # the board, its words and the drawing device
    def __init__(s,*a):
        super().__init__(*a);lg,app,b=s.lg,s.app,s.b;s.w32(b+0x778,75);s.w32(b+0x77c,40);gun=s.r32(b+0xd4);s.wf(gun+0x114,325.);s.wf(gun+0x118,30.)
        s.hooks[0x434cf0]=lambda:None
        h=s.alloc(0x8060)   # the list of curves that were read before, empty
        s.w8(h+0x804d,1);s.w32(0x6cc0ec,h);s.w32(0x6cc0f0,0)
        for i in(0,4,8):s.w32(h+i,h)
        s.patch(0x434050,lambda:s.leave(0,12))
        s.w32(s.b+0xd0,0);s.level=0;s.answers={}
        s.player=s.alloc(0x300);s.w32(app+0x934,s.player)
        s.came=0;s.patch(0x473370,lambda:(setattr(s,'came',1),0)[1])
        s.patch(0x42dc90,lambda:s.leave(s.level,0));s.first=[]
        s.width,s.height=0,0
        s.patch(0x51da10,lambda:s.leave(s.width,0));s.patch(0x51da20,lambda:s.leave(s.height,0))
        t=s.alloc(0x200)
        for i in range(128):s.w32(t+4*i,0x300d0000+16*i)
        s.w32(app,t)
        s.app2=s.alloc(0xa00);s.w32(0x6cbe04,s.app2);s.w32(s.app2+0x338,1)   # with 3D, the light of the name stays as it is
    def clean(s):m=s.mgr=s.alloc(0x40);s.call(0x4617d0,m,esi=m);s.w32(s.b+0x714,m)   # no words
    def stub(s,u,a,n,x):
        if 0x300d0000<=a<0x300d1000:
            off=(a-0x300d0000)//4;s.asked.append(off)
            if off==0x128:
                d=s.window=s.alloc(0x400);s.w32(d,s.r32(s.app));s.said_title=s.said(s.arg(2));s.said_button=s.said(s.arg(4));return s.leave(d,24)
            return s.leave(0,0)
        super().stub(u,a,n,x)
def entries(s,m):
    out=[]
    for i in range(5):
        h=s.r32(m+8+12*i);n=s.r32(h)
        while n!=h:out.append(n+8);n=s.r32(n)
    return out
def main():
    out=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 60;rng=random.Random(int(sys.argv[3]) if len(sys.argv)>3 else 6);i=rng.randint;pick=rng.choice
    every=levels(False);names=sorted(k for k in every if not k.startswith('_') and sum('peg' in o and o['kind'] in('circle','brick') for o in L.read_level(every[k])['objects'])>30)
    R=dict(gaps=[],starts=[],tips=[],ends=[],hides=[],windows=[])
    # ---- the corners behind the flippers
    for c,name in enumerate(names):
        g=Colours(every[name],None,rng,rng.random()<.3,rng.random()<.3,pick([25,25,40]));lg=g.lg
        g.w32(lg+4,1)
        for a in set(EVERY)-set(rules_rig.QUIET):g.quiet(a)
        g.quiet(0x5401c0)   # the time
        back=[g.r8(p+0x27) for p,_,_ in g.pegs]
        hits=[]
        for _ in range(i(0,4)):
            cols=g.seen()['colours'];live=[k for k in range(len(g.pegs)) if k not in hits];some=rng.sample(live,min(len(live)-10,i(1,6)));orange=sum(cols[k]==2 for k in live)
            some=[k for k in some if cols[k]!=2 or orange>14]
            for k in some:g.hit(k)
            hits+=some;g.turn()
        gone=[k for k in hits if rng.random()<.7]
        for k in gone:g.w8(g.pegs[k][0]+0x24,0);g.w8(g.pegs[k][0]+0x25,0)
        look=lambda:[[g.r8(p+0x24),g.r8(p+0x25),g.i32(g.r32(p+0xd0)+0x10),g.i32(g.r32(p+0xd0)+0x1c)] for p,_,_ in g.pegs]
        was=look();g.rolls=[];g.w8(lg+0x17f,0);g.call(0x46a190,lg)
        R['gaps'].append(dict(level=name,pegs=[[g.i32(p+0xcc),g.rf(p+0xec),g.rf(p+0xf0),o['kind'],o['position'],bool(o['peg']['variable'])] for p,_,o in g.pegs],hits=hits,was=was,now=look(),rolls=g.rolls,left=g.i32(lg+0x414),others=g.i32(lg+0x420)))
    print('corners',flush=True)
    # ---- the start
    for c in range(N):
        name=pick(names);s=Rig(every[name],rng);b,lg=s.b,s.lg;s.asked=[];s.came=0
        s.call(0x407f70,b);duel=int(not c or rng.random()<.4);wait=int(rng.random()<.8);s.w8(b+0x104,wait);s.w8(lg+0x1a8,duel);s.w8(lg+0x22,0);s.w8(s.player+0x10c,duel and (not c or rng.random()<.6));rules=s.r8(s.player+0x10c)
        for p,_,o in s.pegs:s.w8(p+0x25,0);s.link(s.r32(lg+0x3f8) or 0,p)
        s.patch(0x429ea0,lambda:(setattr(s,'wide',s.reg('eax')),0)[1])
        for a in(0x4cd3f0,0x463c10,0x463e80):
            if a in s.hooks:s.hooks[a]=(lambda a:lambda:s.leave(0,s.pops.get(a,0)))(a)
            else:s.quiet(a)
        colours=[s.i32(s.r32(p+0xd0)+0x10) for p,_,_ in s.pegs];off=[k for k in range(len(s.pegs)) if rng.random()<.05]
        for k in off:s.w8(s.pegs[k][0]+0x24,0)
        s.w32(lg+4,8);s.w32(lg+8,0);s.w32(lg+0x28,0);s.w8(lg+0x180,0);s.w8(b+0x6e4,0);s.wf(b+0x8d0,1.);s.w32(s.app+0x32c,0);s.w32(b+0xd0,s.alloc(0x40));s.w32(s.r32(b+0xd0),s.r32(s.app))
        click=pick([-1,i(1,60),i(60,300)]);w,h=i(40,300),i(20,40);s.width,s.height=w,h;frames=[];done=0
        s.name[s.r32(b+0xd0)]='TITLE';s.w32(s.r32(b+0xd0),s.tab if hasattr(s,'tab') else s.r32(s.r32(b+0x740)));s.w32(s.r32(b+0xd0)+0x24,w);s.w32(s.r32(b+0xd0)+0x28,h)
        for t in range(700):
            if t==click:s.call(0x4751a0,edi=lg)
            out_now=s.r8(b+0x6e4)
            for o in(0x138,0x1c8,0x258,0x2e8,0x378):s.call(0x4353d0,eax=b+o)
            if out_now and not s.i32(lg+0x28):
                for o in(0x408,0x498,0x528,0x648,0x5b8):s.call(0x4353d0,eax=b+o)
            share=struct.unpack('<d',s.u.mem_read(b+0x138+0x88,8))[0]/struct.unpack('<d',s.u.mem_read(b+0x138+0x70,8))[0]
            held=share<struct.unpack('<d',s.u.mem_read(0x699df0,8))[0]
            if not held and not s.came:
                s.w32(lg+8,s.i32(lg+8)+1);s.call(0x473490,ebx=lg)
            s.fresh(1);s.calls=[]
            if s.r32(b+0xd0):
                try:s.call(0x40fac0,s.g,s.g,ebx=b)
                except RuntimeError as e:
                    if 'app slot' not in str(e) and 'picture slot' not in str(e) and 'import' not in str(e):raise
                    s.w32(b+0xd0,0)
            frames.append([''.join(str(s.r8(p+0x25)) for p,_,_ in s.pegs),[[s.i32(s.r32(p+0xd0)+0x20),s.i32(s.r32(p+0xd0)+0x24)] for p,_,_ in s.pegs] if t%7==0 else None,s.came,s.calls,s.asked]);s.asked=[]
            if not s.r32(b+0xd0) and s.came:break
        ks=frames[0][0];packed=[]
        for f in frames:packed.append([f[0] if not packed or f[0]!=last else None,*f[1:]]);last=f[0]
        q=dict(level=name,duel=duel,wait=wait,rules=rules,click=click,size=[w,h],colours=colours,off=off,frames=packed)
        if rules:
            d=s.window;q['window']=dict(title=s.said_title,button=s.said_button,text=s.said(d+0xd8),wide=s.wide)
        R['starts'].append(q)
    print('starts',flush=True)
    # ---- help tips, and how the help goes
    note={q[1]:int(q[0],16) for q in (l.split('\t') for l in (ROOT/'Decompiled/Nights/notes.tsv').read_text(encoding='utf-8').splitlines()[1:]) if len(q)>2}
    s=Rig(every['bjorn1'],rng);b,lg=s.b,s.lg;ball=s.object(300.,200.);s.asked=[]
    for c in range(N*12):
        s.clean();s.w32(lg+0x34,0);s.w32(s.player+0x68,pick([0,0xffffffff,rng.getrandbits(32),rng.getrandbits(9)]));s.level=pick([0,0,1,5,9,10,40]);on=lambda q=.3:int(rng.random()<q)
        v=dict(bucket=on(),points=on(),coin=on(),far=on(),duel=on(.1),cpu=on(.1),balls=pick([4,4,3,9]),mode=pick([1,1,2]),left=pick([1,2,8,10,11,25]),guide=pick([0,1,2,3]),level=s.level,seen=s.r32(s.player+0x68))
        for o,k in((0x1a,'bucket'),(0x1b,'points'),(0x1c,'coin'),(0xb6,'far'),(0x1a8,'duel'),(0x2d8,'cpu')):s.w8(lg+o,v[k])
        s.w32(lg+0x208,v['balls']);s.w32(b+0xb4,v['mode']);s.w32(lg+0x414,v['left']);s.w32(lg+0x268,v['guide']);had=on(.5)
        if had:s.w32(lg+0x34,s.r32(s.call(0x468dd0,s.string('Last Ball!'),325.,120.,eax=lg,edi=0x3e)+0x58))
        s.call(0x46b100,ecx=lg);R['tips'].append(dict(at=v,had=had,words=s.shown(),slot=s.r32(lg+0x34),after=s.r32(s.player+0x68)))
        if s.r32(lg+0x34) and s.every():
            w=s.every()[-1];s.w32(w+0x6c,pick([-70,-1,0,30,999,1000,1200]));age=s.i32(w+0x6c);n=len(s.every());text=s.said(s.r32(w+0xc))
            s.call(0x4732a0,esi=lg);R['hides'].append([age,n,[s.i32(q+0x6c) for q in s.every()],s.r32(lg+0x34)])
    # ---- the end: which prize, what comes up, and a click on it
    s.w32(b+0x72c,s.alloc(0x400));s.w8(s.r32(b+0x72c)+0x1fe,1);level=s.alloc(0x40);ahead=0
    for k,fn in(('ThunderballApp::CurrentLevel',lambda:level),('LogicMgr::IsAhead',lambda:s.ahead),('Board::EndLevel',lambda:0),('LogicMgr::LogLevel',lambda:0),('ShowProgress',lambda:0),('ShowTrophyRoom',lambda:0),('InterfaceMgr::CheckBonus',lambda:0)):
        a=note[k];n=rules_rig.pop(s.u,a);run=(lambda fn,n:lambda:s.leave(fn(),n))(fn,n)
        if a in s.hooks:s.hooks[a]=run
        else:s.patch(a,run)
    s.hooks[0x46bfa0]=lambda:None;s.real=True;s.hooks[0x478a50]=lambda:(s.sounds.append([s.noise.get(s.arg(0),'?'),s.i32(s.reg('esp')+0) and s.reg('eax')]),s.leave(0,s.pops[0x478a50]))[1]
    for c in range(N*4):
        s.clean();m=s.manager();s.w32(b+0x710,m);s.sounds=[];s.w32(lg+0x34,0);s.w8(lg+0x17d,0);s.w8(lg+0x101,0)
        v=dict(kind=pick([0,1,1,2,3,4,5,6]),mode=pick([1,2,3,4,6]),full=int(rng.random()<.5),ahead=int(rng.random()<.8),ace=pick([0,50000,90000]),score=pick([40000,50000,70000,120000]));s.ahead=v['ahead']
        s.w32(s.r32(b+0x72c)+0x180,v['kind']);s.w32(b+0xb4,v['mode']);s.w8(lg+0x17c,v['full']);s.w32(level+0x14,v['ace']);s.w32(lg+0x200,v['score'])
        s.call(0x46be60,eax=lg);q=dict(at=v,effects=s.lists(m),words=s.shown(),sounds=s.sounds,state=s.i32(lg+4),waits=s.r8(lg+0x17d));age=pick([0,40,100,150,200])
        for _ in range(age):[s.w32(e+0xc,s.i32(e+0xc)+1) for e in entries(s,m)]
        if v['kind']<2 and s.r8(lg+0x17d) and rng.random()<.4:   # the second ribbon that follows the first
            s.call(note['EffectMgr::AddFlash'],175.,280.,1,eax=0,ecx=m);q['second']=s.lists(m)
        s.w32(lg+8,pick([0,5,99,100]));t0=s.i32(lg+8);s.call(0x472240,1,0,0,ebx=lg,ecx=0,edx=0);q.update(age=age,ticks=[t0,s.i32(lg+8)],after=s.lists(m),said=len(s.every()),slot=s.r32(lg+0x34));R['ends'].append(q)
    # ---- when a board is over, and which window follows
    ch=s.alloc(0x300);kinds=s.alloc(0x60);s.hooks[note['LogicMgr::IsAhead']]=lambda:None;R['over']=[]
    a=note['Board::CountChallenge'];n=rules_rig.pop(s.u,a);s.patch(a,(lambda n:lambda:s.leave(0,n))(n))
    for c in range(N*40):
        s.u.mem_write(ch,b'\0'*0x300);boards=i(1,4);at=i(0,boards-1);l=s.alloc(0x1c*boards);s.w32(ch+0x194,l);s.w32(ch+0x198,l+0x1c*boards)
        v=dict(mode=pick([1,2,3,4,4,4,4]),duel=int(rng.random()<.2),left=pick([0,0,1,9]),other=pick([0,3]),clear=int(rng.random()<.2),boards=boards,at=at,reset=int(rng.random()<.5),anyway=int(rng.random()<.6),playOn=int(rng.random()<.4),points=pick([0,50000]),ceil=pick([0,0,100000]),score=pick([40000,50000,50010,99990,100000,150000]),rival=pick([0,50000]),
            wants=pick([[0,0],[0,0],[2,0],[1,1]]),styles=[pick([0,0,1]) for _ in range(5)],wantKinds=pick([0,0,2]),style=pick([0,30000,60000]),wantStyle=pick([0,0,50000]),lives=i(1,3),known=int(rng.random()<.95))
        for o,k in((0xc4,'points'),(0xc8,'ceil'),(0xd0,'wantStyle'),(0xd4,'wantKinds')):s.w32(ch+o,v[k])
        for o,k in((0xcc,'reset'),(0xdb,'anyway'),(0xdc,'playOn')):s.w8(ch+o,v[k])
        s.w32(ch+0xe4,v['wants'][0]);s.w32(ch+0xe4+20,v['wants'][1]);have=v['shots']=[rng.randint(-1,1) if q else 0 for q in v['wants']];s.w32(lg+0x10c,have[0]);s.w32(lg+0x10c+20,have[1])
        for q in range(1,5):s.w32(lg+0x10c+4*q,0)
        for q,n in enumerate(v['styles']):s.w32(kinds+4*q,n)
        s.w32(lg+0x170,kinds);s.w32(lg+0x174,kinds+20);s.w32(lg+0x178,kinds+20);s.w32(lg+0x194,v['style'])
        for o,k in((0x414,'left'),(0x420,'other'),(0x200,'score'),(0x204,'rival')):s.w32(lg+o,v[k])
        s.w8(lg+0x107,v['clear']);s.w8(lg+0x1a8,v['duel']);s.w32(b+0x6f4,ch if v['mode']==4 and v['known'] else 0);s.w32(b+0xb4,v['mode']);s.w32(b+0x10c,at);s.w32(b+0xf8,v['lives'])
        won=[s.call(0x46bae0,q,esi=lg)&255 for q in(0,1)];ahead=s.call(0x46ba90,eax=lg)&255;s.call(0x4064c0,esi=b)
        R['over'].append([v,ahead,won,s.i32(s.r32(b+0x72c)+0x180)])
    # ---- a window with a few lines, as before the first Duel
    import record_endlevel as W
    w=W.Rig(every['bjorn1'],rng);R['fonts']=w.sizes;R['sizes']={k.replace('IMAGE_',''):v[:4] for k,v in __import__('effects_rig').PICS.items() if 'DLG' in k}
    for title,text in[('Duel Rules',R0['text']) for R0 in[next(q['window'] for q in R['starts'] if q.get('window'))]]+[('Another Title','One line.\n\nThen a longer one that has to be broken into two or three parts to fit.'),('Short','Yes')]:
        for wide in(340,500):
            d=w.alloc(0x400);w.call(0x4cd1a0,d,0xd,0,w.string(title),3,ecx=w.string('Continue'),edx=w.string(''));w.write(d+0xd8,text);w.w32(d+0x100,-1);w.w8(d+0x163,1)
            w.calls=[];w.call(0x429ea0,1,-1,eax=wide,edi=d);w.fresh(1);w.calls=[];w.call(0x4cd720,w.g,ecx=d);b=[w.r32(d+o) for o in(0x94,0x98)]
            R['windows'].append(dict(title=title,text=text,wide=wide,rect=[w.i32(d+o) for o in(0x30,0x34,0x38,0x3c)],calls=w.calls,buttons=[[w.i32(q+o) for o in(0x30,0x34,0x38,0x3c)]+[w.said(q+0x8c)] if q else None for q in b]))
    print('ends',flush=True)
    json.dump(R,open(out,'w'));print({k:len(v) for k,v in R.items()})
if __name__=='__main__':main()
