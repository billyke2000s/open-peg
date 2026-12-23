"""Record the original's balls and round pegs: their counters, their sparks and what they draw. record_pieces.py <out.json> [cases] [seed]

Balls and pegs are made-up records handed to the game's own functions. Random numbers come from here and are written down.
Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository. Compare with compare_pieces.mjs.
"""
import json,random,sys
import effects_rig as E
from rig import levels
from rules_rig import QUIET
class Rig(E.Stage):
    def __init__(s,data,rng):
        super().__init__(data,rng);app=s.r32(0x6cbe04) or s.alloc(0x2000);s.w32(0x6cbe04,app);s.w8(0x6cbda7,0);s.w32(0x6cbda0,0);s.quiet(0x4925e0);s.off=0;s.patch(0x49f6c0,lambda:(setattr(s,'off',1),s.leave(0,0))[1])
    def stub(s,u,a,n,x):
        if a==0x300b0000+16*(0xc//4):s.leave(5,0);return      # its kind: anything but a brick (6)
        super().stub(u,a,n,x)
    def sparks(s,p,l,size,period=40):
        q=s.alloc(0x18);v=s.alloc(8*8);s.w32(q,period);s.wf(q+4,size);s.w32(q+0xc,v);s.w32(q+0x10,v+8*len(l));s.w32(q+0x14,v+64)
        for i,(a,n) in enumerate(l):s.wf(v+8*i,a);s.w32(v+8*i+4,n)
        s.w32(p,q);return q
    def read(s,p):
        q=s.r32(p)
        if not q:return None
        a,b=s.r32(q+0xc),s.r32(q+0x10);return [s.rf(q+4),[[s.rf(v),s.i32(v+4)] for v in range(a,b,8)] if a else []]
def main():
    out=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 300;rng=random.Random(int(sys.argv[3]) if len(sys.argv)>3 else 5);i=rng.randint;pick=rng.choice;r=lambda a,b:round(rng.uniform(a,b),3)
    s=Rig(levels(packs=False)['bjorn1'],rng);b=s.b;draws=[];ticks=[];mark=s.top
    lights=lambda n:[[pick([-1,1])*r(0,6.28),i(1,40)] for _ in range(i(0,n))]
    for c in range(N):
        s.top=mark;s.u.mem_write(mark,b'\0'*0x4000);solid=c&1;time=i(0,99999);s.w32(b+0x794,time);s.w32(b+0x790,time);s.fresh(solid)
        # a ball
        o=s.object(r(0,650),r(0,560));k=pick(['plain','plain','fire','bolt','bolt','odd']);rad=dict(fire=11.,odd=float(i(3,30))).get(k,6.)
        q=dict(x=s.rf(o+0xec),y=s.rf(o+0xf0),dx=r(0,650),dy=r(0,560),vx=r(-6,6),radius=rad,fire=int(k=='fire'),bolt=int(k=='bolt'),hat=[r(0,650),r(-100,560)] if rng.random()<.4 else None,small=i(0,1),bouncy=pick([0,0,0,1,2]),sparks=[pick([1.,.4,.65]),lights(3)] if rng.random()<.5 else None)
        if k=='odd':q['hat']=None
        for a,v in((0x10,2),(0x1a4,q['bouncy']),(0x19c,1-q['small'])):s.w32(o+a,v)
        for a,v in((0x13c,rad),(0xfc,q['vx']),(0x134,q['dx']),(0x138,q['dy'])):s.wf(o+a,v)
        s.w8(o+0x165,q['fire']);s.w8(o+0x166,q['bolt'])
        if q['hat']:s.w8(o+0x1a1,1);s.wf(o+0x104,q['hat'][0]);s.wf(o+0x108,q['hat'][1])
        if q['sparks']:s.sparks(o+0x168,q['sparks'][1],q['sparks'][0])
        s.calls=[];s.call(0x494200,s.g,ecx=o);draws.append(['ball',solid,time,q,s.calls,s.read(o+0x168)])
        # a round peg
        o=s.object(r(0,650),r(0,560));p=s.alloc(0x40);s.w32(o+0xd0,p);s.w32(o+0x10,3);s.wf(o+0x13c,10.);s.w8(o+0x31,1);s.w8(o+0x25,1);step=pick([0,0,10,10,3])
        q=dict(x=s.rf(o+0xec),y=s.rf(o+0xf0),moves=i(0,1) if solid else 0,colour=i(1,4),hit=i(0,1),step=step,flash=i(1,249) if step else 0,glow=pick([0.,0.,r(0,1),1.]),sparks=[.5,lights(3)] if rng.random()<.4 else None)
        s.w32(o+0x48,q['moves']);s.w8(o+0x2e,q['moves']);s.w32(p+0x10,q['colour']);s.w8(p+0x14,q['hit']);s.w32(p+0x20,q['flash']);s.w32(p+0x24,step);s.wf(p+0x28,q['glow'])
        if q['sparks']:s.sparks(p+0x30,q['sparks'][1],.5)
        s.fresh(solid);s.calls=[];s.call(0x493f10,s.g,ecx=o);s.fresh(solid);s.calls.append(['--']);s.call(0x49e1b0,o,s.g,0,ecx=p);draws.append(['peg',solid,time,q,s.calls,None])
    # the ticks, with random numbers written down
    app=s.r32(0x6cbe04)
    for c in range(max(4,N//10)):
        s.top=mark;s.u.mem_write(mark,b'\0'*0x40000);o=s.object(100.,100.);p=s.alloc(0x40);s.w32(o+0xd0,p);s.w8(o+0x24,1);s.w8(o+0x25,1);ball=s.object(50.,50.);first=dict(crumble=i(0,1),colour=i(1,4));s.w8(p+0x16,first['crumble']);s.w32(p+0x10,first['colour']);log=[]
        for t in range(600):
            do=[];q=rng.random()
            if q<.01:s.w32(p+0x18,1);do.append('hit')
            elif q<.03:n=min(3,s.i32(p+0x1c)+1) if s.i32(p+0x1c)<4 else s.i32(p+0x1c);s.w32(p+0x1c,n);do.append(['touches',n])
            elif q<.05:n=i(1,5);s.call(0x49e090,eax=n,ecx=p);do.append(['blink',n])
            elif q<.07:n=i(0,3);s.call(0x49e080,eax=p,ecx=n);do.append(['ring',n])
            elif q<.12:v=pick([0.,2.,r(0,1),1.]);s.wf(p+0x2c,v);do.append(['want',v])
            elif q<.14:n=i(0,1);s.w8(ball+0x166,n);do.append(['bolt',n])
            s.rolls=[];s.off=0;s.call(0x49e980,edi=p,esi=o);rolls=s.rolls[:];s.rolls=[];s.call(0x493870,edi=ball,esi=ball)
            log.append([do,rolls,s.rolls[:],[s.i32(p+0x18),s.i32(p+0x1c),s.i32(p+0x20),s.i32(p+0x24),s.rf(p+0x28)],s.off,s.read(p+0x30),s.read(ball+0x168)])
        ticks.append([first,log])
    json.dump(dict(draws=draws,ticks=ticks),open(out,'w'));print(len(draws),'drawings',sum(len(l) for _,l in ticks),'ticks')
if __name__=='__main__':main()
