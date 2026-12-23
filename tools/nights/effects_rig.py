"""The original's effects inside the emulator, drawing to a device that only writes down what it is asked to draw.

The Graphics object, its matrices, colours and clipping are the game's own code. Pictures are empty records with the real
sizes. Random numbers come from here and are written down. See rig.py for how the image is loaded.
"""
import io,re,struct
from pathlib import Path
from PIL import Image
from rig import ROOT,archive,install,levels
from rules_rig import Rules,QUIET,pop
import level_format as L
SKIP={0x45f4e0,0x45dda0,0x45db10,0x45d3b0,0x45f1c0,0x45fb30,0x45d590,0x45e6b0,0x456fd0}   # effect functions the other rigs cut off
def pictures():
    """id -> width, height, rows, columns, ticks a frame, from the install"""
    a=archive(install()/'main.pak');xml=next(v for k,v in a.items() if k.endswith('resources.xml')).decode('latin1');out={};folder=prefix=''
    for tag,body in re.findall(r'<(SetDefaults|Image)\b([^>]*)>',xml):
        q=dict((k.lower(),v) for k,v in re.findall(r'(\w+)\s*=\s*"([^"]*)"',body))
        if tag=='SetDefaults':folder,prefix=q.get('path',folder),q.get('idprefix',prefix);continue
        base=(folder+'/'+q['path']).lower().replace('\\','/').strip('/')
        for ext in('.png','.jpg','.gif','.jp2','_.gif','.tga','.bmp','_.png','_.jpg','_.jp2'):
            if base+ext in a:
                try:w,h=Image.open(io.BytesIO(a[base+ext])).size
                except Exception:continue
                out[prefix+q['id']]=(w,h,int(q.get('rows',1)),int(q.get('cols',1)),int(q.get('framedelay',0) or 0),base);break
    return out
def addresses():
    """id -> address of the pointer the game keeps to that picture"""
    t=(ROOT/'Decompiled/Nights/game.c').read_text(encoding='utf-8',errors='replace');out={}
    for m in re.finditer(r'"((?:IMAGE|SOUND)_\w+)"',t):
        q=re.search(r'_?DAT_([0-9a-f]{8}) = ',t[m.end():m.end()+900])
        if q and not re.search('"(IMAGE|SOUND)_', t[m.end():m.end()+q.start()]):out.setdefault(m[1],int(q[1],16))
    return out
PICS=ADDR=None
class Stage(Rules):
    """slots of the device's table: name and number of arguments"""
    SLOT={0x08:('fill',3),0x24:('blt',6),0x28:('bltf',7),0x2c:('rot',11),0x30:('stretch',7),0x34:('matrix',9),0x38:('tris',9),0x3c:('mirror',6),0x40:('stretchmirror',6)}
    def __init__(s,data,rng):
        global PICS,ADDR
        for a in SKIP&set(QUIET):QUIET.remove(a)
        super().__init__();s.rng=rng;s.rolls=[];s.calls=[];s.adds=[];s.sounds=[]
        s.board(data);b=s.b;s.w32(b+0x780,650);s.w32(b+0x784,560);s.w32(b+0x790,0);s.w32(b+0x114,0)
        PICS=PICS or pictures();ADDR=ADDR or addresses();s.name={}
        tab=s.alloc(0x200)
        for i in range(128):s.w32(tab+4*i,0x30090000+16*i)
        s.objtab=s.code(0xec,0xf0)
        for k,at in ADDR.items():
            if k in PICS:s.w32(at,s.picture(k,*PICS[k][:5],tab))
        s.noise={5000+i:k for i,k in enumerate(k for k in ADDR if k.startswith('SOUND_'))}
        for v,k in s.noise.items():s.w32(ADDR[k],v)
        s.w32(b+0x740,s.picture('BACKGROUND',800,600,1,1,0,tab))
        dev=s.alloc(0x200);s.dev=s.alloc(0x100);s.w32(s.dev,dev)
        for i in range(128):s.w32(dev+4*i,0x30080000+16*i)
        ft=s.alloc(0x200);s.font=s.alloc(0x100);s.w32(s.font,ft)
        for i in range(128):s.w32(ft+4*i,0x300a0000+16*i)
        s.g=s.alloc(0x100);s.fresh()
        for i in range(4):s.w32(0x6cc1e0+4*i,255)
        s.quiet(0x428260,value=b);s.patch(0x566c50,s.roll);s.patch(0x636203,s.roll15)
        s.patch(0x54fd60,lambda:s.leave(s.strong,0));s.strong=1;s.real=False;s.patch(0x4ffc20,lambda:s.leave(s.r8(s.g+0x4c),0));s.quiet(0x426a60,s.font);s.patch(0x45d3b0,s.add)
        s.hooks[0x478a50]=s.sound;s.hooks[0x4558d0]=lambda:(s.sounds.append(s.noise.get(s.reg('eax'),'?')),s.leave(0,s.pops[0x4558d0]))[1];s.patch(0x51ad80,lambda:s.leave(s.g,0));s.patch(0x46bfa0,s.done)
        s.em=s.alloc(0x200);s.w32(b+0x710,s.em);s.w8(0x6cbd79,0)
        s.gun=s.alloc(0x40);s.w32(s.lg+0x74,s.gun);s.w32(s.gun+0xc,325);s.wf(s.gun+0x10,60.)
        s.back={v:k for k,v in ADDR.items()}
    def code(s,x,y):
        """a table of methods for a stand-in game object: read x, read y, read both, move, draw"""
        t=s.alloc(0x200);d=lambda v:struct.pack('<I',v)
        for i in range(128):s.w32(t+4*i,0x300b0000+16*i)
        for slot,body in((0x78,b'\xd9\x81'+d(x)+b'\xc3'),(0x7c,b'\xd9\x81'+d(y)+b'\xc3'),
            (0x74,b'\x8b\x44\x24\x04\x8b\x91'+d(x)+b'\x89\x10\x8b\x91'+d(y)+b'\x89\x50\x04\xc2\x04\0'),
            (0x44,b'\x8b\x44\x24\x04\x89\x81'+d(x)+b'\x8b\x44\x24\x08\x89\x81'+d(y)+b'\xc2\x08\0')):
            c=s.alloc(64);s.u.mem_write(c,body);s.w32(t+slot,c)
        return t
    def object(s,x,y):
        o=s.alloc(0x300);s.w32(o,s.objtab);s.w32(o+4,1000);s.wf(o+0xec,x);s.wf(o+0xf0,y);s.wf(o+0x134,x);s.wf(o+0x138,y);return o
    def picture(s,k,w,h,r,c,d,tab):
        p=s.alloc(0x100);s.name[p]=k.replace('IMAGE_','');s.w32(p,tab)
        for o,v in((0x24,w),(0x28,h),(0x2c,r),(0x30,c)):s.w32(p+o,v)
        if r*c>1:
            q=s.alloc(0x60);s.w32(p+0x34,q);s.w32(q,0);n=r*c
            s.w32(q+4,d or 1);s.w32(q+8,n);s.w32(q+0x2c,n*(d or 1))
        return p
    def fresh(s,solid=1):
        """a clean Graphics: no shift, no clipping, white, normal drawing"""
        g=s.g;s.u.mem_write(g,b'\0'*0x68);s.w32(g+4,s.dev);s.wf(g+0x10,1.);s.wf(g+0x14,1.)
        for o,v in((0x20,-5000),(0x24,-5000),(0x28,20000),(0x2c,20000),(0x30,255),(0x34,255),(0x38,255),(0x3c,255)):s.w32(g+o,v)
        s.w32(g+0x40,s.font);s.w8(g+0x4a,1);s.w8(g+0x4c,solid)
    def roll(s):
        v=s.rng.getrandbits(31);s.rolls.append(v);return v
    def roll15(s):
        v=s.rng.getrandbits(15);s.rolls.append(v);return v
    def add(s):
        if s.real:return None            # let the game's own function run
        e=s.alloc(0x100);t,x,y,l,f=[s.r32(s.reg('esp')+4+4*i) for i in range(5)]
        s.w32(e+4,l);s.w32(e+8,t);s.w32(e+0x10,100);s.w32(e+0x14,x);s.w32(e+0x18,y);s.adds.append((e,f&255));s.leave(e,20)
    def done(s):
        s.sounds.append('done');s.leave(0,pop(s.u,0x46bfa0))
    def sound(s):
        a=s.r32(s.reg('esp')+4);s.sounds.append(s.noise.get(a,a));s.leave(0,s.pops[0x478a50])
    def stub(s,u,a,n,x):
        if 0x30080000<=a<0x30081000:
            off=(a-0x30080000)//4
            if off not in s.SLOT:s.err='device slot %x'%off;u.emu_stop();return
            name,argc=s.SLOT[off];s.device(name,[s.r32(s.reg('esp')+4+4*i) for i in range(argc)]);s.leave(0,4*argc);return
        if 0x30090000<=a<0x30091000:
            if (a-0x30090000)//4!=0x7c:s.err='picture slot %x'%((a-0x30090000)//4);u.emu_stop();return
            s.leave(s.bits['IMAGE_'+s.name[s.reg('ecx')]],0);return
        if 0x300a0000<=a<0x300a1000:
            off=(a-0x300a0000)//4
            if off==0x1c:s.leave(7*len(s.text(s.arg(0))),4)
            elif off==0x10:s.leave(30,0)
            elif off==4:s.leave(24,0)
            elif off==0x28:s.calls.append(['text',s.text(s.arg(3)),s.i32(s.reg('esp')+8),s.i32(s.reg('esp')+12),s.ints(s.arg(4)),0]);s.leave(0,24)
            else:s.err='font slot %x'%off;u.emu_stop()
            return
        if 0x300b0000<=a<0x300b1000:
            off=(a-0x300b0000)//4;o=s.reg('ecx')
            if off==0x64:s.calls.append(['object',s.rf(o+0xec),s.rf(o+0xf0)]);s.leave(0,4)
            else:s.err='object slot %x'%off;u.emu_stop()
            return
        super().stub(u,a,n,x)
    def text(s,p):
        n=s.r32(p+0x14);q=s.r32(p+4) if s.r32(p+0x18)>15 else p+4;return bytes(s.u.mem_read(q,n)).decode('latin1')
    def ints(s,p,n=4):return [s.i32(p+4*i) for i in range(n)] if p else None
    def floats(s,p,n):return list(struct.unpack('<%df'%n,s.u.mem_read(p,4*n)))
    def device(s,name,a):
        f=lambda v:struct.unpack('<f',struct.pack('<I',v))[0]
        i=lambda v:struct.unpack('<i',struct.pack('<I',v))[0]
        im=s.name.get(a[0],hex(a[0]));clip=None
        if name=='fill':out=[s.ints(a[0]),s.ints(a[1]),i(a[2])]
        elif name=='blt':out=[im,i(a[1]),i(a[2]),s.ints(a[3]),s.ints(a[4]),i(a[5])]
        elif name=='mirror':out=[im,i(a[1]),i(a[2]),s.ints(a[3]),s.ints(a[4]),i(a[5])]
        elif name=='rot':out=[im,f(a[1]),f(a[2]),s.ints(a[3]),s.ints(a[5]),i(a[6]),struct.unpack('<d',struct.pack('<II',a[7],a[8]))[0],f(a[9]),f(a[10])]
        elif name=='bltf':out=[im,f(a[1]),f(a[2]),s.ints(a[3]),s.ints(a[5]),i(a[6])]
        elif name=='stretch':out=[im,s.ints(a[1]),s.ints(a[2]),s.ints(a[4]),i(a[5])]
        elif name=='matrix':out=[im,f(a[1]),f(a[2]),s.floats(a[3],9),s.ints(a[7]),s.ints(a[5]),i(a[6])]
        elif name=='tris':out=[im,[s.floats(a[1]+20*k,4)+[s.r32(a[1]+20*k+16)] for k in range(3*a[2])],s.ints(a[4]),i(a[5])]
        else:raise RuntimeError(name)
        s.calls.append([name,*out])
    def manager(s):
        """a real effect manager, built by its own constructor"""
        m=s.alloc(0x100);s.call(0x45d150,m,eax=m,ecx=m,esi=m);return m
    def lists(s,m):
        out=[]
        for i in range(5):
            h=s.r32(m+8+12*i);n=s.r32(h);l=[]
            while n!=h:l.append(s.get(n+8));n=s.r32(n)
            out.append(l)
        return out
    F=((4,'layer','i'),(8,'type','i'),(0xc,'age','i'),(0x10,'life','i'),(0x14,'x','f'),(0x18,'y','f'),(0x1c,'vx','f'),(0x20,'vy','f'),(0x24,'g','f'),
       (0x28,'turn','f'),(0x2c,'spin','f'),(0x30,'n','i'),(0x34,'colour','i'),(0x38,'kind','i'),(0x3c,'more','i'),(0x40,'slow','b'))
    def put(s,e,**k):
        for o,n,t in s.F:
            if n in k:(s.wf if t=='f' else s.w8 if t=='b' else s.w32)(e+o,k[n])
    def get(s,e):return [s.rf(e+o) if t=='f' else s.r8(e+o) if t=='b' else s.i32(e+o) for o,n,t in s.F]
