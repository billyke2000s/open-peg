"""Record what the original's effects do and draw. record_effects.py <out.json> [cases per type] [seed] [types, or starts]

Each case is one effect record with random values, stepped by the game's own update and drawn by its own drawing
function on a device that writes the calls down. A second list runs the functions that start effects.
Needs PEGGLE_INSTALL_ROOT; keep the output outside the repository.
"""
import io,json,random,struct,sys
from PIL import Image
from rig import archive,install,levels
from effects_rig import Stage
out,N=sys.argv[1],int(sys.argv[2]) if len(sys.argv)>2 else 40
rng=random.Random(int(sys.argv[3]) if len(sys.argv)>3 else 7);S=Stage(levels()['bjorn1'],rng);b=S.b
r=lambda a,z:rng.uniform(a,z);i=lambda a,z:rng.randint(a,z);pick=rng.choice
f32=lambda v:struct.unpack('<f',struct.pack('<f',v))[0]
# the letters' pixels decide where they burn, so that picture is real
import effects_rig as E
main=archive(install()/'main.pak');base=E.PICS['IMAGE_XFEVER'][5];S.bits={}
pic=next(main[base+x] for x in('.png','.gif','.jp2','.jpg') if base+x in main);im=Image.open(io.BytesIO(pic)).convert('RGBA')
folder,name=base.rsplit('/',1)
for mask in(folder+'/_'+name,folder+'/'+name+'_'):
    for x in('.gif','.png','.jp2','.jpg'):
        if mask+x in main:im.putalpha(Image.open(io.BytesIO(main[mask+x])).convert('L'))
px=im.tobytes('raw','BGRA');at=S.alloc(len(px));S.u.mem_write(at,px);S.bits['IMAGE_XFEVER']=at
balls=[S.alloc(0x300) for _ in range(3)]
def setballs(n):
    h=S.balls;S.w32(h,h);S.w32(h+4,h);S.w32(b+0x774,n);out=[]
    for q in balls[:n]:
        o=S.object(r(0,650),r(-20,600));v=dict(x=S.rf(o+0xec),y=S.rf(o+0xf0),used=int(rng.random()<.3),spooky=int(rng.random()<.3));S.w8(o+0x146,v['used']);S.w8(o+0x164,v['spooky']);S.link(h,o);out.append(v)
    return out
COMMON=dict(x=lambda:r(-30,680),y=lambda:r(-40,650),vx=lambda:r(-6,6),vy=lambda:r(-6,6),g=lambda:pick([0,r(0,.2)]),turn=lambda:r(-7,7),spin=lambda:r(-.1,.1),n=lambda:i(1,60),colour=lambda:i(0,0xffffff),kind=lambda:i(0,3),more=lambda:i(0,3),life=lambda:i(20,130))
SPECIAL={1:dict(n=lambda:i(1,90),life=lambda:100),2:dict(n=lambda:i(0,2),kind=lambda:i(0,20),more=lambda:pick([0,255,i(0,255)])),7:dict(kind=lambda:i(0,2),more=lambda:pick([0,1,2,60,253,254,255]),life=lambda:pick([0,100,250])),
 8:dict(n=lambda:i(0,359),colour=lambda:i(0,1),life=lambda:250),9:dict(n=lambda:i(0,4)),0x10:dict(kind=lambda:i(0,2),n=lambda:i(100,500),life=lambda:200),0x11:dict(kind=lambda:i(0,3),spin=lambda:pick([0,r(-.1,.1)])),
 0x12:dict(more=lambda:pick([0,1,2,4,8,12,5]),n=lambda:i(1,3),kind=lambda:i(0,40),vx=lambda:r(-9,9),vy=lambda:r(-9,9)),0x13:dict(kind=lambda:i(0,7),n=lambda:i(1,12)),0x14:dict(more=lambda:i(0,50),kind=lambda:i(0,254)),0x15:dict(x=lambda:0,y=lambda:0,life=lambda:pick([100,120])),
 0x18:dict(kind=lambda:i(0,1)),0x19:dict(life=lambda:120),0x1a:dict(x=lambda:325,y=lambda:500,life=lambda:pick([100,140]),vx=lambda:0,vy=lambda:0,g=lambda:0),0x1c:dict(life=lambda:90,kind=lambda:i(0,1)),0x1d:dict(vx=lambda:r(.5,1.5),vy=lambda:r(50,100),kind=lambda:i(1,3),more=lambda:i(0,99)),
 0x1f:dict(kind=lambda:i(0,9),more=lambda:i(0,3),life=lambda:pick([120,300]),colour=lambda:pick([0,0,100,250]),n=lambda:pick([0,500,-500]),turn=lambda:pick([10,20])),0x21:dict(x=lambda:pick([-60,610]),y=lambda:557,vx=lambda:0,vy=lambda:0,g=lambda:0,life=lambda:150,colour=lambda:i(0,254),kind=lambda:i(0,1),layer=lambda:pick([-1,2])),
 0x24:dict(kind=lambda:i(0,3),life=lambda:40),0x25:dict(colour=lambda:pick([0,5]),life=lambda:100),0x26:dict(life=lambda:pick([10000,60])),0x28:dict(n=lambda:i(0,29)),0x2b:dict(more=lambda:i(0,15),kind=lambda:i(0,1)),0x2e:dict(turn=lambda:pick([0,r(-3,3)])),
 0x2f:dict(life=lambda:40),0x30:dict(kind=lambda:i(100,500),more=lambda:i(100,500),life=lambda:40),0x31:dict(life=lambda:200),0x33:dict(life=lambda:300,x=lambda:r(140,520),y=lambda:r(100,560),vx=lambda:0,vy=lambda:-.2,g=lambda:0),0x2d:dict(turn=lambda:r(-3,3),spin=lambda:r(.5,4))}
TYPES=[1,2,4,5,6,7,8,9,0xa,0xb,0xc,0xd,0xe,0xf,0x10,0x11,0x12,0x13,0x14,0x15,0x16,0x17,0x18,0x19,0x1a,0x1c,0x1d,0x1f,0x20,0x21,0x22,0x23,0x24,0x25,0x26,0x27,0x28,0x29,0x2a,0x2b,0x2d,0x2e,0x2f,0x30,0x31,0x32,0x33,0x34]
if len(sys.argv)>4:TYPES=[int(v,16) for v in sys.argv[4].split(",") if v!='starts']
cases=[]
def added():
    v=[S.get(e)+[f] for e,f in S.adds];S.adds=[];return v
mark=S.top
for t in TYPES:
    for c in range(N):
        S.top=mark;S.u.mem_write(mark,b'\0'*0x20000)
        solid=1 if c%4 else 0
        if t in(0x10,0x11):solid=1        # without 3D this one paints a new picture, which the device cannot follow
        S.fresh(solid);bl=setballs(i(0,3));frame=i(0,9999);S.w32(b+0x794,frame);S.w32(b+0x790,frame)
        app=S.r32(0x6cbe04)
        if not app:app=S.alloc(0x2000);S.w32(0x6cbe04,app);mark=S.top;S.appp=app
        S.w32(app+0x484,frame)
        e=S.alloc(0x100);v={k:g() for k,g in {**COMMON,**SPECIAL.get(t,{})}.items()};v.setdefault('layer',i(-1,3));age=0 if c%2 else -i(0,5)
        S.put(e,type=t,age=age,slow=c&1,**{k:float(q) if k in('x','y','vx','vy','g','turn','spin') else q for k,q in v.items()})
        o1=S.object(r(0,650),r(50,560));o2=S.object(r(0,650),r(50,560));obj=[]
        if t in(0x17,0x18,0x19,0x1c,0x1d,0x22,0x2f):S.w32(e+0x4c,o1);obj=[S.rf(o1+0xec),S.rf(o1+0xf0)]
        hat=None
        if t in(0x17,0x22,0x2f) and not(t==0x17 and c%3==0):S.w32(e+0x50,o2);obj+=[S.rf(o2+0xec),S.rf(o2+0xf0)]
        if t==0x17 and c%3==0:S.w32(e+0x3c,1)
        if t==0x22:
            hat=dict(on=i(0,1),magic=i(0,1),x=f32(r(0,650)),y=f32(r(0,560)),fire=i(0,1));S.w8(o1+0x1a1,hat['on']);S.w32(o1+0x19c,hat['magic']);S.wf(o1+0x104,hat['x']);S.wf(o1+0x108,hat['y']);S.w8(o1+0x165,hat['fire'])
        if t==0x2f:S.w32(o2+0xb4,S.r32(E.ADDR['IMAGE_BALL']))
        S.w8(b+0x104,1);S.w32(b+0x128,0);S.w8(b+0xe0,0);S.w8(b+0xe1,0);quiet=int(t==0x12 and c%7==0);S.w8(b+0xdb,quiet);zoom=[r(.1,1),r(0,800),r(0,600)] if t==0x1f and c%3==0 else [0.,0.,0.];S.wf(b+0x114,zoom[0]);S.wf(b+0x118,zoom[1]);S.wf(b+0x11c,zoom[2]);S.w32(b+0x778,75);S.w32(b+0x77c,40);S.w32(S.lg+0x414,0);S.w32(S.lg+0x420,0)
        case=dict(type=t,start=S.get(e),balls=bl,frame=frame,solid=solid,object=obj,hat=hat,quiet=quiet,zoom=zoom,ticks=[]);S.rolls=[];S.adds=[];S.sounds=[]
        for k in range(320):
            S.calls=[];S.w32(app+0x484,frame+k)
            try:alive=S.call(0x45cbf0,0,eax=e,ecx=e,limit=5_000_000)&255
            except RuntimeError as x:case['error']='update '+str(x);break
            q=dict(alive=alive,state=S.get(e),adds=added(),sounds=S.sounds,shake=S.i32(b+0x128),told=[S.r8(b+0xe0),S.r8(b+0xe1)]);S.sounds=[]
            if t==0x18:q['mark']=S.r8(o1+0x25)
            if alive and S.i32(e+0xc)>=0:
                try:S.call(0x45b1b0,ecx=e,eax=S.g,limit=5_000_000)
                except RuntimeError as x:case['error']='draw '+str(x);break
                q['calls']=S.calls;q['left']=[S.r8(S.g+0x48),S.i32(S.g+0x44)]
            case['ticks'].append(q)
            if not alive:break
        case['rolls']=S.rolls;cases.append(case)
    bad=[c['error'] for c in cases if c['type']==t and 'error' in c]
    print(hex(t),sum(len(c['ticks']) for c in cases if c['type']==t),'ticks',bad[:2],len(bad),flush=True)
# ---- the functions that start effects ----
def target(x,y,name=None):return S.object(x,y)
made=[]
def make(name,f,args,solid=1,obj=(),**regs):
    S.strong=solid;S.adds=[];S.rolls=[];S.w32(b+0x128,-1);S.call(f,*args,limit=20_000_000,**regs)
    made.append(dict(name=name,args=[v for v in args if v is not S.em],solid=solid,regs={k:v for k,v in regs.items() if k in('eax','ecx') and v<9999},obj=list(obj),rolls=S.rolls,adds=added(),shake=S.i32(b+0x128)));S.strong=1
if len(sys.argv)<5 or 'starts' in sys.argv[4]:
    for n in range(N):
        S.top=mark;x,y=f32(r(0,650)),f32(r(0,560));em=S.em;w=i(0,40)
        make('fountain',0x45d590,[x,y]);make('big',0x45db10,[em,x,y]);make('small',0x45dda0,[em,x,y]);make('dirt',0x45e030,[em,x,y,f32(r(-3,3))]);make('gather',0x45e550,[x,y])
        make('blast',0x45e6b0,[x,y,w]);make('ray',0x45e880,[x,y])
        for q in range(3):make('firework',0x45e900,[em,x,y,q],solid=int(n%3>0))
        make('bubble',0x45da30,[x,y]);make('words',0x45d6c0,[em,x,y,n&1,w]);make('centre',0x45dae0,[]);make('rainbow',0x45efc0,[]);make('coin',0x45d540,[x,y,n&1])
        make('ribbon',0x45d4d0,[x,y,i(0,2)],eax=w);make('badge',0x45d510,[x,y]);make('wing',0x45f730,[x,y]);make('petals',0x45f4e0,[em,x,y]);make('spooky',0x45f600,[x,y,n&1]);make('jimmy',0x45f3e0,[n&1],ecx=i(-1,20))
        A=S.object(x,y);B=S.object(r(0,650),r(0,560));o=[S.rf(q+k) for q in(A,B) for k in(0xec,0xf0)]
        make('bolt',0x456fd0,[em,0,B if n%3 else 0,w,n&1],obj=o,eax=A)
    # trails: the ball loop of the game (004742c0) with one ball
    S.quiet(0x4729f0);S.quiet(0x4731e0)
    for n in range(N*12):
        S.top=mark;o=S.object(f32(r(0,650)),f32(r(0,560)));q=pick([r(-12,12),0.]);v=[f32(q),f32(r(-10,10))];S.wf(o+0xfc,v[0]);S.wf(o+0x100,v[1]);run=f32(r(0,4));S.wf(o+0x17c,run);tick=i(0,9999)
        fever,slowly,zen,fire,slide,slides,touch=int(n%4==0),int(n%4==1),int(n%4==2),int(n%16==3),i(-1,3),i(0,16),1;a=r(-3.2,3.2);import math;nx=[f32(math.cos(a)),f32(math.sin(a))]
        S.w8(S.lg+0x102,fever);S.w8(b+0x106,0);S.w8(S.lg+0x106,slowly);S.w8(S.lg+0x55,zen);S.w32(S.lg+8,tick);S.w8(o+0x165,fire);S.w32(o+0x154,slide);S.w32(o+0x158,slides);S.w8(o+0x142,touch);S.wf(o+0x170,nx[0]);S.wf(o+0x174,nx[1])
        S.w32(S.balls,S.balls);S.w32(S.balls+4,S.balls);S.link(S.balls,o);S.w32(b+0x774,1)
        kind=i(1,3) if n%7==6 and not(fever or slowly or zen or fire) else 0;S.w32(o+0x1a4,0)
        S.adds=[];S.rolls=[];S.w8(S.lg+0x101,0);S.w32(S.lg+0xe0,0);S.w32(S.lg+0xe4,0);S.w32(S.lg+0xe8,0)
        if kind:S.call(0x473cb0,S.lg,o,kind,limit=20_000_000)
        else:S.call(0x4742c0,S.lg,limit=20_000_000,ecx=S.lg)
        made.append(dict(name='trails',args=[],solid=1,regs={},obj=[],ball=dict(x=S.rf(o+0xec),y=S.rf(o+0xf0),vx=v[0],vy=v[1],run=run,fire=fire,slide=slide,slides=slides),normal=nx,tick=tick,fever=fever,slow=slowly,zen=zen,kind=kind,after=S.rf(o+0x17c),rolls=S.rolls,adds=added(),shake=-1))
        # the glow on the bucket and the ray to the pyramid look their object up by name
        def named(at,word):
            o=S.object(f32(r(0,650)),f32(r(0,560)));S.u.mem_write(o+at+4,word+b'\0');S.w32(o+at+0x14,len(word));S.w32(o+at+0x18,15);return o
        S.w32(S.objects,S.objects);S.w32(S.objects+4,S.objects);o=named(0x5c,b'freeball');S.w32(o+0x10,1);q=named(0x94,b'bumperc');S.link(S.objects,q);S.link(S.objects,o)
        make('bucket',0x45f1c0,[em,w,n%3>0],obj=[S.rf(o+0xec),S.rf(o+0xf0)]);make('pyramid',0x45f0e0,[em,x,y],obj=[S.rf(q+0xec),S.rf(q+0xf0)])
    # ---- a whole effect manager with its own lists: add, update, slow motion, remove, find ----
    runs=[];S.real=True
    for n in range(N):
        S.top=mark;S.u.mem_write(mark,b'\0'*0x400000);m=S.manager();S.w32(b+0x710,m);log=[];rolls=S.rolls=[];S.w32(S.lg+0x414,0);S.w32(S.lg+0x420,0);S.w8(b+0xdb,0);setballs(0);S.w32(b+0x774,0);S.w32(S.r32(0x6cbe04)+0x484,1);S.wf(b+0x114,0.)
        S.w32(S.objects,S.objects);S.w32(S.objects+4,S.objects)
        for k in range(40):
            what=pick(['big','small','dirt','gather','blast','words','petals','spooky','fountain','firework','one','one']) if k%5==0 else pick(['tick','tick','tick','skip','slowly','slowly','remove','find','finish']);x,y=f32(r(0,650)),f32(r(0,560));v=[];back=None
            if what=='tick':S.call(0x45fca0,0,eax=m,limit=60_000_000)
            elif what=='skip':S.call(0x45fca0,1,eax=m,limit=60_000_000)
            elif what=='slowly':v=[f32(pick([.1,.25,.5,.9]))];S.call(0x45fd50,v[0],eax=m,limit=60_000_000)
            elif what=='remove':v=[pick([6,20,18,31,14,48])];back=S.call(0x45fb30,v[0],eax=m,limit=60_000_000)
            elif what=='find':v=[pick([6,20,18,31,14,48,26])];e=S.call(0x45f9d0,v[0],eax=m,limit=60_000_000);back=S.get(e) if e else None
            elif what=='finish':S.call(0x45f070,eax=m)
            elif what=='one':v=[pick([26,21,40,2,6]),x,y,i(-1,3),i(0,1)];S.call(0x45d3b0,*v,ecx=m,eax=m)
            else:
                f=dict(big=0x45db10,small=0x45dda0,dirt=0x45e030,gather=0x45e550,blast=0x45e6b0,words=0x45d6c0,petals=0x45f4e0,spooky=0x45f600,fountain=0x45d590,firework=0x45e900)[what]
                v=dict(big=[x,y],small=[x,y],dirt=[x,y,.5],gather=[x,y],blast=[x,y,3],words=[x,y,1,4],petals=[x,y],spooky=[x,y,0],fountain=[x,y],firework=[x,y,i(0,2)])[what]
                S.call(f,*([m] if what in('big','small','dirt','words','petals','firework') else []),*v,ecx=m,eax=m,esi=m,edi=m,ebx=m,limit=60_000_000)
            log.append([what,v,back,S.lists(m) if k%5==4 or k==39 else [len(l) for l in S.lists(m)]])
        runs.append(dict(log=log,rolls=rolls,frame=1))
    S.real=False;print(len(runs),'managers')
bad=[(m['name'],m['args']) for m in made if not m['adds'] and m['name']!='trails'];print(len(made),'starts',bad[:5])
letters=[[int.from_bytes(bytes([255 if px[4*(k*im.width+j)+3] else 0]),'big')//255 for j in range(im.width)] for k in range(im.height)]
json.dump(dict(cases=cases,made=made,runs=runs if 'runs' in globals() else [],letters=[''.join(map(str,q)) for q in letters],sizes={k[6:]:v[:4] for k,v in E.PICS.items() if k.startswith('IMAGE_')}),open(out,'w'))
