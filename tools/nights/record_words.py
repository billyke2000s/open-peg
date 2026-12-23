"""Record the original's floating words. record_words.py <out.json> [cases] [seed]

Each case is one word with random settings, made through the game's own functions, then moved by its list for a while
and drawn on a device that writes the calls down. Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository.
Compare with compare_words.mjs.
"""
import json,random,sys
from words_rig import Words
from effects_rig import Stage
from rig import levels
from check_rules import st0
class Rig(Words,Stage):
    def __init__(s,*a):
        super().__init__(*a);s.words()
        s.patch(0x51ab00,s.canvas);s.patch(0x51abe0,lambda:0);s.patch(0x525250,s.paper)
        s.tab=s.r32(s.r32(s.b+0x740))
    def canvas(s):
        g=s.reg('ecx');im=s.arg(0);keep,s.g=s.g,g;s.fresh(s.r8(keep+0x4c));s.g=keep;s.leave(g,4)
    def paper(s):
        p=s.alloc(0x100);s.w32(p,s.tab);s.w32(p+0x2c,1);s.w32(p+0x30,1);s.leave(p,0)
    def stub(s,u,a,n,x):
        if (a-0x30090000)//4==0x78 and 0x30090000<=a<0x30091000:
            p=s.reg('ecx');w,h=s.arg(0),s.arg(1);s.w32(p+0x24,w);s.w32(p+0x28,h);s.name[p]='paper %d %d'%(w,h);s.calls.append(['paper',w,h]);s.leave(0,8);return
        if a==0x30090000:s.leave(0,4);return   # a paper thrown away
        super().stub(u,a,n,x)
def makers(lv):
    """the words made by a green peg, the wheel, each style shot and Zen Ball, one function at a time"""
    import level_format as L
    from record_turns import Turns
    b=lv['_base'];base=(b,L.read_level(b)['objects']);rng=random.Random(3);out=[]
    def rig(duel=False):
        g=Turns(lv['bjorn1'],base,rng,duel,False);g.turn();g.w32(g.lg+4,2);g.w32(0x7051cc,0);g.w32(0x7051d0,0);return g
    def at(g,p):return [st0(g,g.r32(g.r32(p)+0x78),ecx=p),st0(g,g.r32(g.r32(p)+0x7c),ecx=p)]
    for k in (1,2,3,4,6,7,12,14):
        for have in (0,1,2,5):
            for fever in (0,1):
                for wheel in (0,1):
                    g=rig();lg=g.lg;p=g.pegs[0][0];g.w32(lg+0x250,k);g.w32(lg+0x260+8*k,have);g.w8(lg+0x102,fever);g.w32(g.b+0x774,1);ball=g.ball();g.link(g.balls,ball)
                    g.call(0x46e9c0,ball,p,k,wheel,ecx=lg);out.append(['power',[k,have,fever,wheel,*at(g,p)],g.shown(4)])
    for kind in (1,2):
        for have in (0,1,4):
            for on in (0,1):
                g=rig();lg=g.lg;p=g.pegs[0][0];g.w32(lg+(0x68 if kind==1 else 0x60),have);g.w8(lg+(0x71 if kind==1 else 0x70),on)
                g.call(0x46e430,eax=kind,esi=lg);g.call(0x46e5b0,g.ball(),p,ecx=lg);out.append(['wheel',[kind,have,on,*at(g,p),g.i32(lg+(0x68 if kind==1 else 0x60))],g.shown(4)])
    for duel in (0,1):
        for k in range(24):
            if k==18 or k==17 and not duel:continue
            g=rig(duel);t=1000;shots=[]
            for _ in range(rng.randint(1,5)):
                x,y=rng.choice([(200.,300.),(500.,120.),(210.,290.),(490.,260.)]);t+=rng.choice([0,5,19,20,21]);g.w32(g.lg+8,t);g.call(0x46f5f0,x,y,k,ebx=g.lg);shots.append([t,x,y])
            out.append(['style',[duel,k,shots],g.shown(4)])
    for m in (1,2,3,4,5,6,7,9,12,13,14):
        g=rig();g.w32(g.lg+0x250,m);g.w32(g.lg+8,1000);g.call(0x46f5f0,200.,300.,10,ebx=g.lg);out.append(['double',[m],g.shown(4)])
    return out
def main():
    out=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 200;rng=random.Random(int(sys.argv[3]) if len(sys.argv)>3 else 5)
    s=Rig(levels(packs=False)['bjorn1'],rng);i=rng.randint;r=rng.uniform;pick=rng.choice;mark=s.top;cases=[]
    LINES=['Free Ball!','12,345','Extreme Slide!','a','Last Ball!','Hello You\nTwo lines','one\n\nthree long lines here','^ff0000^Red','Blue ^0000ff^part^oldclr^ and back','plain\n^00FF00^green\nstill']
    for c in range(N):
        s.top=mark;s.u.mem_write(mark,b'\0'*0x20000);s.words();s.fresh(1 if c%4 else 0);s.calls=[]
        t=pick(LINES);x,y=float(i(-20,680)),r(-20,620);font=pick([0x3b,0xe,0x3e,0x3c,-1]);w=s.call(0x468dd0,s.string(t),x,y,eax=s.lg,edi=font)
        put=[]
        def set(n,v):
            o,_,k=next(f for f in s.FIELDS if f[1]==n);(s.wf if k=='f' else s.w8 if k=='b' else s.w32)(w+o,v);put.append(['set',n,s.rf(w+o) if k=='f' else v])
        for n,f,p in (('colour',lambda:i(0,0xffffff),.5),('shadow',lambda:i(1,0xffffff),.3),('life',lambda:pick([0,30,60,90,1000]),.8),('age',lambda:pick([0,-3,-20,5]),.5),('blink',lambda:i(1,90),.15),('appear',lambda:i(1,40),.4),
          ('vanish',lambda:i(1,40),.4),('across',lambda:pick([-1,1]),.4),('down',lambda:pick([-1,1]),.3),('vx',lambda:r(-2,2),.3),('vy',lambda:r(-2,2),.5),('spin',lambda:pick([.3,-.3,.05,2.]),.3),('turn',lambda:r(-6,6),.15),('calm',lambda:pick([0,10,25]),.4),
          ('panel',lambda:1,.25),('arrow',lambda:i(1,3),.25)):
            if rng.random()<p:set(n,f())
        if rng.random()<.3:set('from',i(-60,60));set('to',i(-60,60));set('above',i(-40,40))
        if rng.random()<.5:
            t0=0
            for _ in range(i(1,4)):
                k=r(.1,3);s.call(0x460810,w,k,edi=t0);put.append(['grow',t0,k]);t0+=pick([0,5,10,17,1]) if t0 else pick([0,10,3])
        if rng.random()<.35:
            for _ in range(i(1,3)):
                if rng.random()<.5:n=i(0,20);s.call(0x460930,n,edi=w);put.append(['stay',n])
                else:a=(i(-50,700),i(-50,600),i(0,25));s.call(0x460850,a[0]&0xffffffff,a[1]&0xffffffff,a[2],eax=w);put.append(['go',*a])
        o=None
        if rng.random()<.25:o=s.object(r(0,650),r(0,560));s.call(0x4609f0,ebx=w,esi=o);put.append(['follow',s.rf(o+0xec),s.rf(o+0xf0)])
        case=dict(text=t,x=x,y=s.rf(w+0x84),font=font,solid=1 if c%4 else 0,put=put,first=s.shown(),log=[])
        for k in range(i(20,70)):
            move=None
            if o and rng.random()<.8:s.wf(o+0xec,s.rf(o+0xec)+r(-5,5));s.wf(o+0xf0,s.rf(o+0xf0)+r(-5,5));move=[s.rf(o+0xec),s.rf(o+0xf0)]
            text=None
            if rng.random()<.04 and s.every():text=pick(LINES);s.call(0x460480,w,s.string(text))
            s.calls=[];s.tick();now=s.shown()
            if now:s.call(0x461ab0,s.g,s.i32(w+0x7c),eax=s.mgr)
            case['log'].append([move,text,now,s.calls]);s.calls=[];s.fresh(s.r8(s.g+0x4c))
            if not now:break
        cases.append(case)
    json.dump(dict(fields=['text']+[f[1] for f in Words.FIELDS],made=makers(levels(packs=False)),cases=cases,sizes={k:s_[:2] for k,s_ in __import__('effects_rig').PICS.items() if k in('IMAGE_DLG_TEXTRECT','IMAGE_TIPARROW','IMAGE_CURSOR_POINTER')}),open(out,'w'))
    print(len(cases),'words',sum(len(c['log']) for c in cases),'ticks')
if __name__=='__main__':main()
