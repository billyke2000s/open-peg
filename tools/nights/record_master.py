"""Record the original's Master: head, pupils, power banner and cannon. record_master.py <nights folder> <out.json> [runs] [seed]

<nights folder> is the generated Nights folder with boards.js, for the numbers of each Master. The game's own functions then
turn the head, move the pupils and draw. Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository.
Compare with compare_master.mjs.
"""
import json,math,random,re,struct,sys
import effects_rig as E
from words_rig import Words
from rig import levels
P=dict(Guide=1,Flippers=2,Multiball=3,Pyramid=4,SpaceBlast=5,SpookyBall=6,ZenBall=7,FlowerPower=9,Fireball=12,LuckySpin=13,ChainLightning=14)
class Rig(Words,E.Stage):
    def __init__(s,data,rng,faces):
        super().__init__(data,rng);s.words();b=s.b;s.hooks[0x428260]=lambda:s.leave(0,0);s.v=s.alloc(0x200);s.w32(b+0x718,s.v)
        app=s.r32(0x6cbe04) or s.alloc(0x2000);s.w32(0x6cbe04,app);o=s.alloc(0x100);q=s.alloc(0x100);s.w32(app+0x36c,o);s.w32(o+0x30,q)
        tab=s.r32(s.r32(b+0x740));s.faces=faces;s.bits={};m=s.m=s.alloc(0x100);n=len(faces);s.people=c=s.alloc(0x118*n);s.w32(m+0x14,c);s.w32(m+0x18,c+0x118*n)
        s.w32(b+0x704,m);s.w32(m+0xc,s.picture('IMAGE_CANNON',82,192,3,1,0,tab))
        for i,f in enumerate(faces):
            a=c+0x118*i;k=len(f['ways']);fr=s.alloc(0x74*k);s.w32(a+4,fr);s.w32(a+8,fr+0x74*k)
            face,lids=(s.picture('IMAGE_%s%d'%(q,i),f['w'],f['h']*k,1,1,0,tab) for q in('FACE','LIDS'));eye=s.picture('IMAGE_EYE%d'%i,*f['eye'],1,1,0,tab)
            s.w32(a+0x24,eye);s.w32(a+0x28,eye);s.wf(a+0x100,float(f['pos'][0]));s.wf(a+0x104,float(f['pos'][1]));s.w32(a+0x10c,f['wait']);s.w32(a+0x110,f['back']);s.w8(a+0x114,1)
            for j,w in enumerate(f['ways']):
                p=fr+0x74*j;x,y,rw,rh,dots=w['room'];name='ROOM%d_%d'%(i,j);room=s.picture('IMAGE_'+name,rw,rh,1,1,0,tab);bits=s.alloc(4*rw*rh);s.bits['IMAGE_'+name]=bits
                s.u.mem_write(bits,b''.join(struct.pack('<I',0 if dots[v][u]=='1' else 0xffffffff) for v in range(rh) for u in range(rw)))
                l,t,lw,lh=w['lids']
                for o,v in zip(range(0,0x74,4),[face,lids,room,0,j*f['h'],f['w'],f['h'],l,j*f['h']+t,lw,lh,0,0,rw,rh,0,0,0,0,l,t,x,y]):s.w32(p+o,v)
                for o,v in enumerate(w['eyes']):s.wf(p+0x5c+4*o,float(v))
                s.w32(p+0x6c,w['off'][0]);s.w32(p+0x70,w['off'][1])
        s.mouse=[0,0];s.quiet(0x428270);s.quiet(0x428290);s.hooks[0x428270]=lambda:s.leave(s.mouse[0],0);s.hooks[0x428290]=lambda:s.leave(s.mouse[1],0)
        s.seek=None;s.quiet(0x44dba0);s.hooks[0x44dba0]=s.best
        s.gun=s.alloc(0x300);s.w32(b+0xd4,s.gun);s.w32(b+0x778,75);s.w32(b+0x77c,40)
        s.ballobj=s.object(0.,0.);s.list=s.alloc(16);s.node=s.alloc(16);s.w32(b+0x770,s.list)
    def best(s):
        if s.seek:p=s.reg('ecx');s.wf(p,s.seek[0]);s.wf(p+4,s.seek[1])
        return s.leave(1 if s.seek else 0,s.pops.get(0x44dba0,0))
    def stub(s,u,a,n,x):
        k=len(s.calls);super().stub(u,a,n,x)
        if len(s.calls)>k and s.calls[-1][0]=='object':s.calls[-1]=['ball',s.rf(s.g+8),s.rf(s.g+0xc)]
        if len(s.calls)>k and s.calls[-1][0]=='text':s.calls[-1].pop()
    def state(s):
        m=s.m;c=s.people+0x118*s.i32(m+0x20)
        return [s.i32(m+0x20),s.i32(c+0x20),s.r8(c+0x114),*[s.rf(m+o) for o in(0x6c,0x70)],s.r8(m+0x74),*[s.rf(m+0x4c+4*i) for i in range(4)],*[s.rf(m+0x5c+4*i) for i in range(4)],s.i32(m+0x2c),s.i32(m+0x30),s.i32(m+0x34),s.i32(m+0x40),s.rf(m+0x48),s.i32(m+0x38),s.i32(m+0x3c),s.r8(m+0x44),s.i32(m+0x90)]
def main():
    faces=json.JSONDecoder().raw_decode(re.search(r'nightsFaces=(.*)',open(sys.argv[1]+'/boards.js').read(),re.S)[1])[0]
    N=int(sys.argv[3]) if len(sys.argv)>3 else 11;rng=random.Random(int(sys.argv[4]) if len(sys.argv)>4 else 3);i=rng.randint;pick=rng.choice
    s=Rig(levels(packs=False)['bjorn1'],rng,faces);b,lg,m=s.b,s.lg,s.m;runs=[]
    for r in range(N):
        s.u.mem_write(m+0x1c,b'\0'*0xe0);s.w32(m+0x38,-2);s.w32(m+0x3c,-2);who=r%len(faces);s.w32(m+0x20,who);log=[]
        for c in range(len(faces)):s.w32(s.people+0x118*c+0x20,0);s.w8(s.people+0x118*c+0x114,1)
        s.mouse=[i(0,650),i(0,560)];ball=None;st=1;power=pick(list(P));turns={k:0 for k in P};player=0;lit=zap=cpu=demo=0;s.seek=None;ticks=0;heavy=0;loading=0;angle=-1.5;solid=1
        s.w32(b+0x774,0);s.w8(b+0x6f9,1);s.w8(b+0x106,0)
        for t in range(400):
            do=[];q=rng.random()
            if q<.1:s.mouse=[i(-75,725),i(-40,560)] if q<.06 else [i(250,400),i(-40,80)]
            elif q<.13:st=pick([1,1,2,3,4,6,10]);ticks=0
            elif q<.17:power=pick(list(P))
            elif q<.22:turns[pick(list(P))]=i(0,5)
            elif q<.24:turns[power]=pick([99,100,1003,0])
            elif q<.26:player=1-player
            elif q<.28:lit=i(0,1);zap=i(0,1)
            elif q<.3:cpu=i(0,1);s.seek=pick([None,[float(i(0,650)),float(i(0,560))]])
            elif q<.31:demo=1-demo
            elif q<.32:n=pick([2,4]);do.append(['blink',n]);s.call(0x453bc0,eax=n,edx=m)
            elif q<.33:n=i(-3,25);do.append(['select',n]);s.call(0x452210,0,ecx=m,edi=n)
            elif q<.345:n=i(0,1);do.append(['zen',n]);s.w8(m+0x45,n)
            elif q<.35:do.append(['finish']);s.call(0x453d80,edi=m)
            elif q<.355:do.append(['settle']);s.call(0x453e50,ecx=m)
            elif q<.36:n=[pick([15,20]),pick([15,20]),i(200,600),i(100,400)];do.append(['grow',n]);[s.w32(m+o,v) for o,v in zip((0x90,0x8c),n)];s.wf(m+0x80,float(n[2]));s.wf(m+0x84,float(n[3]))
            elif q<.38:heavy=i(0,1)
            elif q<.42:loading=pick([0,0,i(1,29)]);angle=round(-3.1+3*rng.random(),4)
            ticks+=1;ball=[round(650*rng.random(),2),round(560*rng.random(),2)] if st==2 else None;peg=[round(650*rng.random(),2),round(560*rng.random(),2)]
            force=int(rng.random()<.1);fast=int(rng.random()<.1)
            for o,v in((4,st),(8,ticks),(0x1ac,player),(0x250+4*player,P[power]),(0x9c,zap),(0x1bc,loading)):s.w32(lg+o,v)
            for k,v in turns.items():s.w32(lg+(player+P[k]*2+0x98)*4,v)
            s.w8(lg+0x1d,lit);s.w8(lg+0x2d8,0);s.w8(lg+0x2d9,0);s.w8(lg+0x2d8+player,cpu);s.w8(lg+0x101,fast);s.w8(lg+0xf8,heavy);s.w8(lg+0xf9,0);s.wf(lg+0x3ec,peg[0]);s.wf(lg+0x3f0,peg[1])
            s.w32(b+0xb4,6 if demo else 2);s.w32(b+0x774,1 if ball else 0);s.w32(b+0x100,99)
            if ball:s.w32(s.list,s.node);s.w32(s.node,s.list);s.w32(s.node+8,s.ballobj);s.wf(s.ballobj+0xec,ball[0]);s.wf(s.ballobj+0xf0,ball[1])
            s.call(0x452bc0,m,force,esi=b);s.call(0x453be0,ecx=m);seen=s.state();calls=None
            if t%5==0 or do:
                theme=i(-1,12);time=i(0,5000);solid=i(0,1);s.w32(s.v+0x10c,theme);s.w32(b+0x794,time);g=s.gun
                gx,gy=325.,30.;mx,my=gx+92*math.cos(angle),gy-92*math.sin(angle)
                for o,v in((0x114,gx),(0x118,gy),(0x150,angle),(0x16c,80.),(0x170,12.),(0x158,mx),(0x15c,my)):s.wf(g+o,v)
                s.w32(g+0x1c0,s.ballobj);s.wf(s.ballobj+0x13c,6.)
                s.fresh(solid);s.calls=calls=[];s.call(0x453170,m,s.g,s.g,eax=b);s.fresh(solid);calls.append(['--']);s.call(0x4534f0,s.g,b,ecx=m);s.fresh(solid);calls.append(['--']);s.call(0x4539d0,b,ecx=m,ebx=s.g)
                calls=[theme,time,solid,list(calls),s.state()]
            log.append(dict(do=do,see=[s.mouse[:],ball,peg,st,ticks,demo,force,fast,cpu,s.seek],power=[power,player,lit,zap,{k:v for k,v in turns.items() if v}],gun=[heavy,loading,angle],now=seen,draw=calls))
        runs.append(dict(who=who,log=log))
    json.dump(dict(runs=runs,order=[s.i32(0x6c7ca8+4*q) for q in range(12)]),open(sys.argv[2],'w'));print(N,'runs',N*400,'ticks')
if __name__=='__main__':main()
