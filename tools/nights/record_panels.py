"""Record the original's panels: the frame, score windows, Fever meter, free ball meter, ball counter. record_panels.py <out.json> [cases] [seed]

Each case sets the panel's own fields and the rules' fields to made-up values, runs one drawing function or the panel's
tick, and writes down the drawing calls or the fields after it. Fonts are stand-ins with letters 7 wide.
Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository. Compare with compare_panels.mjs.
"""
import json,random,re,sys
import effects_rig as E
from words_rig import Words
from rig import ROOT,levels
from rules_rig import QUIET
for a in(0x465d60,0x465d10,0x466740,0x466750):QUIET.remove(a)   # the panel's own functions run for real here
FIELDS=((0x40,'light0','f'),(0x44,'light1','f'),(0x48,'from','i'),(0x4c,'fresh','i'),(0x50,'run','i'),(0x54,'step','i'),(0x58,'old','i'),(0x5c,'fever','i'),(0x60,'level','i'),(0x64,'goal','i'),(0x68,'most','i'),(0x6c,'free','i'),
  (0x108,'cover','i'),(0x110,'hot','i'),(0x7c,'top','i'),(0x80,'total','i'),(0xa4,'stage','i'),(0xa8,'number','i'),(0xac,'shown0','i'),(0xb0,'shown1','i'),(0xf8,'blink0','i'),(0xfc,'blink1','i'),(0x84,'flash','i'))
class Rig(Words,E.Stage):
    def __init__(s,*a):
        super().__init__(*a);s.words();b=s.b
        s.v=s.alloc(0x400);s.w32(b+0x718,s.v);s.w32(s.v+8,b);s.w32(s.v+4,s.app)
        t=(ROOT/'Decompiled/Nights/game.c').read_text(encoding='utf-8',errors='replace');s.fonts={}
        for m in re.finditer(r'"(FONT_\w+)"',t):
            q=re.search(r'_?DAT_([0-9a-f]{8}) = ',t[m.end():m.end()+900])
            if q:
                f=s.alloc(0x20);s.w32(f,s.r32(s.font));s.fonts[f]=m[1][5:];s.w32(int(q[1],16),f)
        s.hooks[0x51ad80]=s.setfont
        o=s.alloc(16);s.w32(b+0x72c,o);p=s.alloc(0x100);s.w32(b+0x738,p);s.blinks=[]
        s.patch(0x4cc3e0,lambda:(s.blinks.append(s.arg(0)),s.leave(0,8))[1])
        for a in(0x4665d0,0x466090):s.quiet(a)
        s.quiet(0x4523f0,s.string('Rival'))
        s.lg=s.r32(b+0x720)
        # one stage with one level, for its ace score
        mgr=s.alloc(0x40);st=s.alloc(0x100);lv=s.alloc(0x40);l1=s.alloc(8);l2=s.alloc(8);s.w32(l1,st);s.w32(l2,lv);s.w32(mgr+0x10,l1);s.w32(mgr+0x14,l1+4);s.w32(st+0xa8,l2);s.w32(st+0xac,l2+4);s.w32(s.app+0x910,mgr);s.level=lv
    def setfont(s):s.w32(s.g+0x40,s.reg('ecx'));s.leave(s.g,0)
    def stub(s,u,a,n,x):
        k=len(s.calls);super().stub(u,a,n,x)
        if len(s.calls)>k and s.calls[-1][0]=='text':s.calls[-1][-1]=s.fonts.get(s.reg('ecx'),'?')
    def panel(s,**k):
        for o,n,t in FIELDS:
            if n in k:(s.wf if t=='f' else s.w32)(s.v+o,k[n])
    def words_at(s,a,x):   # a short text kept inside a record
        s.u.mem_write(a+4,x.encode()+b'\0');s.w32(a+0x14,len(x));s.w32(a+0x18,15)
    def look(s):return {n:s.rf(s.v+o) if t=='f' else s.i32(s.v+o) for o,n,t in FIELDS}
def main():
    out=sys.argv[1];N=int(sys.argv[2]) if len(sys.argv)>2 else 100;rng=random.Random(int(sys.argv[3]) if len(sys.argv)>3 else 9);i=rng.randint;pick=rng.choice
    s=Rig(levels(packs=False)['bjorn1'],rng);b,lg,v=s.b,s.lg,s.v;cases=[]
    names=dict(light=0x464130,quick=0x464280,adventure=0x464610,challenge=0x464810,duel=0x464b60,fever=0x464e50,free=0x4652a0,count=0x465930,frame=0x465650)
    # pictures the manager keeps: corners of the free ball meter, and the frame's five parts
    tab=s.r32(s.r32(b+0x740))
    for q,k in enumerate(('BL','BR','TL','TR')):s.w32(v+0x20+4*q,s.r32(E.ADDR['IMAGE_INT_BALLOMASK'+k]))
    for o,k,w,h in((0xc,'FRAME_LEFT',88,600),(0x10,'FRAME_RIGHT',88,600),(0x14,'FRAME_TOP',624,74),(0x18,'FRAME_GUN',110,70),(0x1c,'FRAME_LOW',624,14)):s.w32(v+o,s.picture('IMAGE_'+k,w,h,1,1,0,tab))
    ch=s.alloc(0x200);lst=s.alloc(0x100)
    s.quiet(0x465610);s.quiet(0x462950,430)   # the button bases are widgets, and the spring's height is compared by compare_tube.mjs
    tube=s.alloc(8*30);old=s.alloc(16);was=[]
    for q in range(3):
        o=s.alloc(0x18);was.append(o);s.w32(old+4*q,o)
        for j,(k,w,h) in enumerate((('LEFT',88,600),('RIGHT',88,600),('TOP',624,74),('GUN',110,70),('LOW',624,14))):s.w32(o+4*j,s.picture('IMAGE_OLD_'+k,w,h,1,1,0,tab))
    for c in range(N):
        for what in names:
            s.fresh(1);s.calls=[];f=dict(light0=pick([0.,0.,rng.random(),1.]),light1=pick([0.,0.,rng.random(),1.]),fresh=pick([0,0,i(1,179)]),fever=pick([0,0,i(1,900)]),step=pick([i(0,9),-i(1,30)]),hot=pick([0,i(1,120)]),
              level=pick([0,i(0,25000),i(25000,75000),i(75000,125000),i(125000,300000)]),free=pick([0,0,i(1,20),i(1,399)]),most=pick([0,25000,75000,125000,400000]),cover=pick([0,i(1,10)]),total=pick([0,i(0,9)*1000]),top=pick([0,i(1,99)*10000]),
              stage=i(1,11),number=i(1,5),shown0=pick([0,i(1,999)*10,i(1,9999)*1000]),shown1=pick([0,i(1,999)*10,i(1,9999)*1000]),blink0=pick([0,0,i(1,119)]),blink1=pick([0,0,i(1,119)]),flash=pick([0,0,i(1,200)]))
            f['from']=pick([-1,i(0,25)]);f['old']=pick([-1,f['from']]);f['run']=pick([-1,i(0,25)]);s.panel(**f)
            lamps=[pick([0,i(1,20)]) for _ in range(25)]
            for q,l in enumerate(lamps):s.w32(v+0x114+4*q,l)
            g=dict(state=pick([1,2,3]),ticks=i(0,120),duel=int(what=='duel' or rng.random()<.3),player=i(0,1),balls=[pick([0,1,2,9,12]) for _ in 'ab'],left=i(0,25),shots=[pick([0,3]),pick([0,3])],mode=pick([0,2,6]),ace=i(1,99)*5000,shot=i(0,99)*1000)
            for o,k in((4,'state'),(8,'ticks'),(0x1ac,'player'),(0x414,'left'),(0x188,'shot')):s.w32(lg+o,g[k])
            s.w8(lg+0x1a8,g['duel']);s.w32(s.level+0x14,g['ace']);s.w32(b+0xb4,g['mode'])
            for q in(0,1):s.w32(lg+0x208+4*q,g['balls'][q]);s.w32(lg+0x2dc+0x7c*q,g['shots'][q])
            task=None
            if what in('challenge','duel','count') and rng.random()<.7:
                kinds=[pick([0,0,1]) for _ in range(24)] if rng.random()<.4 else [0]*24;done=[max(-1,k-pick([0,1])) for k in kinds]
                task=dict(kinds=kinds,left=done,kindsNeeded=pick([0,0,5]),seen=[pick([0,1,2]) for _ in range(6)],points=pick([0,0,300000]),got=i(0,300)*1000,boards=pick([1,1,3]),lives=pick([1,1,3]),life=i(1,3),round=i(0,2),plain=int(rng.random()<.3))
                s.u.mem_write(ch,b'\0'*0x200);s.w32(ch+0xd4,task['kindsNeeded']);s.w32(ch+0xd0,task['points']);s.w32(ch+0x194,lst);s.w32(ch+0x198,lst+0x1c*task['boards']);s.w32(ch+0xc0,task['lives']);s.w8(ch+0xd9,task['plain'])
                for q in range(24):s.w32(ch+0xe4+4*q,kinds[q]);s.w32(lg+0x10c+4*q,done[q])
                l=s.alloc(0x40);s.w32(lg+0x170,l);s.w32(lg+0x174,l+24)
                for q in range(6):s.w32(l+4*q,task['seen'][q])
                s.w32(lg+0x194,task['got']);s.w32(b+0x10c,task['round']);s.w32(b+0xf8,task['life'])
                s.words_at(ch+0xc,'Clear Orange');s.words_at(ch+0x44,'2 Balls')
            tops=[round(500*rng.random(),2) for _ in range(i(0,29))];fades=[pick([1.,.5,rng.random()]) for _ in range(i(0,3))];g.update(tube=tops,frames=fades)
            for q,y in enumerate(tops):s.wf(tube+8*q,y)
            for q,k in enumerate(fades):s.wf(was[q]+0x14,k)
            s.w32(v+0x180,tube);s.w32(v+0x184,tube+8*len(tops));s.w32(v+0x34,old if fades else 0);s.w32(v+0x38,old+4*len(fades) if fades else 0)
            s.words_at(v+0x88,'Holder');s.w32(b+0x6f4,ch if task else 0)
            try:
                args,regs=dict(light=((),dict(edi=v,esi=s.g)),quick=((),dict(ecx=v,ebx=s.g)),adventure=((),dict(ecx=s.g,ebx=v)),challenge=((v,),dict(ebx=s.g)),duel=((v,),dict(ecx=s.g)),
                    fever=((v,),dict(esi=s.g)),free=((v,),dict(eax=s.g)),count=((),dict(ecx=v,edi=s.g)),frame=((),dict(ecx=v,eax=s.g)))[what]
                s.call(names[what],*args,**regs)
            except RuntimeError as e:raise SystemExit('%s %s'%(what,e))
            cases.append(dict(what=what,panel=f,lamps=lamps,game=g,task=task,calls=s.calls,tinted=[s.r8(s.g+0x48),s.i32(s.g+0x44)]))
    # the tick, with a shot whose points rise
    s.w32(b+0x6f4,0);s.w32(v+0x180,0);runs=[]
    for c in range(max(1,N//5)):
        shot=0;first=left=i(3,25);f=dict(blink0=0,blink1=0,flash=0,fever=0,level=0,goal=0,most=0,free=0,cover=0,hot=0,step=0,run=-1,old=-1,fresh=0);f['from']=-1;s.panel(**f)
        for q in range(25):s.w32(v+0x114+4*q,0)
        lst2=s.alloc(64);s.w32(v+0x34,lst2);s.w32(v+0x38,lst2);s.w32(v+0x3c,lst2+64)
        s.w8(lg+0x102,0);s.w32(lg+4,2);s.w32(lg+0x188,0);s.w32(lg+0x414,left);s.w8(s.r32(b+0x738)+0x56,0);log=[]
        for t in range(1500):
            do=[];q=rng.random()
            if q<.012:do.append('shoot');s.call(0x465d10,eax=v)
            elif q<.03:do.append('reset');s.call(0x465d40,eax=v)
            elif q<.04:do.append('keep');s.call(0x465d70,eax=v)
            elif q<.09:n=pick([100,2000,20000,60000]);was=shot;shot+=n;do.append(['points',shot]);s.w32(lg+0x188,shot)
            elif q<.1:shot=0;do.append(['points',0]);s.w32(lg+0x188,0)
            elif q<.12 and left:left-=1;do.append('orange');s.w32(lg+0x414,left);s.call(0x466740,eax=v)
            elif q<.125:do.append('free');s.w32(v+0x68,shot);s.call(0x465d60,eax=v)
            elif q<.13:st=pick([1,2,2,3]);do.append(['state',st]);s.w32(lg+4,st)
            elif q<.131:do.append('fever');s.w8(lg+0x102,1);s.call(0x466750,eax=v)
            elif q<.14:k=i(0,1);do.append(['open',k]);s.w8(s.r32(b+0x738)+0x56,k)
            elif q<.145:
                n=s.r32(v+0x38)
                if n<lst2+60:o=s.alloc(0x18);s.wf(o+0x14,1.);s.w32(n,o);s.w32(v+0x38,n+4);do.append('frame')
            elif q<.15:n=[i(1,119),i(1,119),i(1,60)];do.append(['blinks',n]);s.panel(blink0=n[0],blink1=n[1],flash=n[2])
            s.blinks=[];s.call(0x4667f0,eax=v,ecx=v,edi=v,esi=v);now=s.look();log.append([do,[now[n] for _,n,k in FIELDS if n not in SKIP],[s.rf(s.r32(q)+0x14) for q in range(s.r32(v+0x34),s.r32(v+0x38),4)],[q for q in range(25) if s.i32(v+0x114+4*q)] if now['fever'] and t%7==0 else None,s.blinks])
        runs.append(dict(left=first,log=log))
    sizes={k[6:]:list(q[:4]) for k,q in E.PICS.items() if k.startswith('IMAGE_INT_')};sizes.update({k+n:q for k in('FRAME_','OLD_') for n,q in dict(LEFT=[88,600,1,1],RIGHT=[88,600,1,1],TOP=[624,74,1,1],GUN=[110,70,1,1],LOW=[624,14,1,1]).items()})
    json.dump(dict(fields=[n for _,n,_ in FIELDS if n not in SKIP],cases=cases,runs=runs,sizes=sizes),open(out,'w'));print(len(cases),'drawings',sum(len(r['log']) for r in runs),'ticks')
SKIP={'light0','light1','top','total','stage','number','shown0','shown1'}
if __name__=='__main__':main()
