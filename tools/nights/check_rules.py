"""Run single rule functions from the Nights image and print what they return (see rig.py).

Each block names the function it calls. Used as evidence in docs/nights-spec.
"""
import math,random,struct
from collections import Counter
from rig import Rig,levels
def st0(g,f,*args,**regs):
    """call a function that returns a float: a stub calls it and stores st0"""
    out=g.alloc(8);code=g.alloc(32)
    g.u.mem_write(code,b'\xdd\x1d'+struct.pack('<I',out)+b'\xc3')
    old=g.RET
    # return address -> stub (fstp qword [out]; ret) -> RET
    sp=g.STACK+0x180000;g.w32(sp,old)
    vals=list(args)
    p=sp
    # callee may pop its args, so leave the final return address directly above them for both conventions
    pad=[old]*8
    for i,v in enumerate(pad):g.w32(sp+4*i,v)
    for a in reversed(vals):
        p-=4;g.wf(p,a) if isinstance(a,float) else g.w32(p,a)
    p-=4;g.w32(p,code)
    g.set('esp',p);g.set('ebp',g.STACK+0x1c0000)
    for k,v in regs.items():g.set(k,v)
    g.err=None;g.u.emu_start(f,g.RET,count=1_000_000)
    return struct.unpack('<d',g.u.mem_read(out,8))[0]
def aim(g):
    lim=g.alloc(0x500);out={}
    for d in range(-180,181,1):
        g.call(0x468d00,float(math.radians(d)),esi=lim);out[d]=round(math.degrees(g.rf(lim+0xec)),3)
    return out
def orange(g):
    p=g.alloc(0x500)
    m=[g.call(0x46a060,eax=n,ecx=p)&255 for n in range(0,26)]
    stage=[g.call(0x46a0b0,eax=n)&255 for n in range(0,26)]
    g.w8(p+0x107,1);return m,stage,g.call(0x46a060,eax=0,ecx=p)&255
def tries(g):
    p=g.alloc(0x500);out=[]
    for t in range(5):g.w32(p+0x1e8,t);out.append(g.call(0x476b70,eax=p))
    return out
def unlocked(g):
    prof=g.alloc(0x100);bad=0
    for s in range(13):
        for l in range(5):
            g.w32(prof+0x2c,s);g.w32(prof+0x60,l)
            for stage in range(12):
                for lv in range(5):
                    got=g.call(0x41afb0,lv,ecx=stage,edx=prof)&255
                    bad+=got!=int(s>=12 or s>stage or s==stage and lv<l)
    return bad
def wheel(g,angles=range(0,360),delays=range(0,100,7)):
    """Lucky Spin wheel 004cba80 from every start angle: final segment and ticks"""
    obj=g.alloc(0x400);g.patch(0x478a50,lambda:0);res=Counter();ticks=[]
    g.patch(0x46e430,lambda:0)
    for d in delays:
        for a in angles:
            g.wf(obj+0x190,a*math.pi/180);g.wf(obj+0x194,.15);g.w32(obj+0x244,d);g.w32(obj+0x248,0x28)
            for o in (0x184,0x180,0x198,0x23c):g.w32(obj+o,0)
            g.call(0x4cb6a0,esi=obj);n=0
            while g.r32(obj+0x184)==0:g.call(0x4cba80,ebx=obj);n+=1
            res[g.r32(obj+0x180)]+=1;ticks.append(n)
    return res,min(ticks),max(ticks)
def starter(g,games=200,boards=30):
    """who starts each Duel board: 00469c40 to 00469cac, run with random numbers from here"""
    lg=g.alloc(0x600);rng=random.Random(5);g.patch(0x56b510,lambda:rng.getrandbits(31));swaps=0;firsts=Counter()
    for _ in range(games):
        g.w32(0x6c8068,0xffffffff);g.w32(0x7051c0,0);row=[]   # as they are when the program starts
        for _ in range(boards):
            g.set('esi',lg);g.set('ebx',1);g.set('esp',g.STACK+0x100000);g.set('ebp',g.STACK+0x101000)
            g.u.emu_start(0x469c40,0x469cac,count=1000);row.append(g.i32(lg+0x1ac))
        firsts[row[0]]+=1;swaps+=sum(a!=b for a,b in zip(row,row[1:]))
    return dict(firsts),swaps,games*(boards-1)
def flipper(g):
    objs=[o for o in g.load(levels()['_base'])];out=[]
    for o in objs:
        n=g.r32(o+0x70);p=o+0x60 if g.r32(o+0x74)<16 else g.r32(o+0x60)
        if bytes(g.u.mem_read(p,n))!=b'flipper':continue
        m=g.r32(o+0x48);seq=[]
        def tick(k):
            for _ in range(k):
                g.call(0x4a06b0,ecx=o);seq.append((g.i32(o+0x4c),g.r8(o+0x26)))
        base=[g.rf(m+4*i) for i in range(0x40)]
        g.call(0x4a0630,.5,0,edi=o);tick(20);up=[g.rf(m+4*i) for i in range(0x40)]
        g.call(0x4a0630,1.0,0,edi=o);tick(20);dn=[g.rf(m+4*i) for i in range(0x40)]
        ch=[(hex(4*i),base[i],up[i],dn[i]) for i in range(0x40) if base[i]!=up[i]]
        out.append((g.i32(m+0x10),g.i32(m+0x1c),ch,seq))
    return out
if __name__=='__main__':
    g=Rig()
    a=aim(g);print('aim 00468d00: input degrees -> output',{k:a[k] for k in(-180,-120,-91,-90,-89,-45,0,5,6,7,8,90,172,173,174,175,180)})
    m,s,c=orange(g);print('score multiplier 0046a060 by oranges left',m,'| cleared with ClearLevel',c);print('0046a0b0 ',s)
    print('try bonus 00476b70',tries(g))
    print('level unlocked 0041afb0: mismatches with the stated rule',unlocked(g))
    print('Duel starter 00469c40: first board, then boards where the other player starts, out of',starter(g))
    for f in flipper(g):print('flipper mover type',f[0],'time',f[1],'changes',f[2],'phase',f[3])
    print('wheel 004cba80 final segment, min ticks, max ticks',wheel(g))
