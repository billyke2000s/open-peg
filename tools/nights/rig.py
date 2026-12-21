"""Isolated x86 rig for the embedded Peggle Nights image (SHA-256 63831a34...1e4c).

Loads the image into the Unicorn CPU emulator and calls single functions. The game is never started:
only heap allocation and Interlocked* are stubbed, and any other Windows call stops with an error.
Nothing extracted is written to the repository. Needs: pip install unicorn pefile
"""
import hashlib,os,re,struct,sys
from pathlib import Path
import pefile
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
SHA='63831a348ef9f3f0af8637aa9a86fc615ace184002b846e13bce9647b4551e4c'
def install():
    return Path(os.environ.get('PEGGLE_INSTALL_ROOT',r'C:\Program Files (x86)\Steam\steamapps\common'))/'Peggle Nights'
def image():
    d=(install()/'PeggleNights.exe').read_bytes()
    for m in re.finditer(b'MZ',d):
        i=m.start()
        if i and hashlib.sha256(d[i:]).hexdigest()==SHA:return d[i:]
    raise SystemExit('The analysed Nights image was not found in this executable.')
def archive(path):
    b=path.read_bytes().translate(bytes(i^247 for i in range(256)));i=8;files=[];out={}
    while b[i]==0:
        n=b[i+1];files.append((b[i+2:i+2+n].decode('latin1').replace('\\','/').lower(),struct.unpack_from('<I',b,i+2+n)[0]));i+=2+n+12
    i+=1
    for name,n in files:out[name]=b[i:i+n];i+=n
    return out
def levels(packs=True):
    """name -> bytes for every level file in the install"""
    out={k[7:-4]:v for k,v in archive(install()/'main.pak').items() if re.fullmatch(r'levels/[^/]+\.dat',k)}
    if packs:
        for p in sorted((install()/'levelpacks').glob('*.pak')):
            out.update({p.stem+':'+k[7:-4]:v for k,v in archive(p).items() if re.fullmatch(r'levels/[^/]+\.dat',k)})
    return out
from unicorn import *
from unicorn.x86_const import *
_image=None
R=dict(eax=UC_X86_REG_EAX,ebx=UC_X86_REG_EBX,ecx=UC_X86_REG_ECX,edx=UC_X86_REG_EDX,esi=UC_X86_REG_ESI,edi=UC_X86_REG_EDI,ebp=UC_X86_REG_EBP,esp=UC_X86_REG_ESP)
class Rig:
    HEAP=0x10000000;STACK=0x20000000;STUB=0x30000000;RET=0x30100000
    def __init__(s):
        s.u=u=Uc(UC_ARCH_X86,UC_MODE_32)
        global _image;_image=_image or image();d=_image;pe=pefile.PE(data=d)
        u.mem_map(0x400000,0x400000);u.mem_write(0x400000,d[:0x1000])
        for x in pe.sections:u.mem_write(0x400000+x.VirtualAddress,d[x.PointerToRawData:x.PointerToRawData+x.SizeOfRawData])
        u.mem_map(0,0x10000);u.mem_map(s.HEAP,0x4000000);u.mem_map(s.STACK,0x200000);u.mem_map(s.STUB,0x200000)
        s.imp={}
        k=0
        for e in pe.DIRECTORY_ENTRY_IMPORT:
            for i in e.imports:
                a=s.STUB+16*k;k+=1;s.imp[a]=(i.name or b'ord%d'%(i.ordinal or 0)).decode();u.mem_write(i.address,struct.pack('<I',a))
        s.top=s.HEAP;s.err=None;s.hooks={}
        u.hook_add(UC_HOOK_CODE,s.stub,begin=s.STUB,end=s.STUB+0xfffff)
        for a,fn in ((0x63a0e5,s.malloc),(0x634d4b,s.free),(0x635717,s.free),(0x637fe8,s.free)):s.patch(a,fn)
        s.patch(0x63a40f,s.throw)
        s.patch(0x434cf0,lambda:0)  # particle curve text -> spline table (visual only, needs C++ static init)
        s.fpu=u.reg_read(UC_X86_REG_FPCW)
        # MSVC CRT runs x87 with 53-bit precision
        u.reg_write(UC_X86_REG_FPCW,0x27f)
    def patch(s,a,fn):s.hooks[a]=fn;s.u.hook_add(UC_HOOK_CODE,s.on,begin=a,end=a)
    def on(s,u,a,n,_):
        r=s.hooks[a]()
        if r is None:return
        s.leave(r,0)
    def arg(s,i):return s.r32(s.reg('esp')+4+4*i)
    def leave(s,v,pop):
        sp=s.reg('esp');ret=s.r32(sp);s.set('eax',v&0xffffffff);s.set('esp',sp+4+pop);s.u.reg_write(UC_X86_REG_EIP,ret)
    def malloc(s):return s.alloc(s.arg(0))
    def free(s):return 0
    def throw(s):s.err='C++ throw';s.u.emu_stop();return None
    def stub(s,u,a,n,_):
        nm=s.imp.get(a)
        if nm in('InterlockedIncrement','InterlockedDecrement'):
            p=s.arg(0);v=(s.r32(p)+(1 if nm.endswith('Increment') else -1))&0xffffffff;s.w32(p,v);s.leave(v,4)
        else:s.err='import '+str(nm);u.emu_stop()
    def alloc(s,n):
        a=(s.top+15)&~15;s.top=a+n;s.u.mem_write(a,b'\0'*n);return a
    def reg(s,n):return s.u.reg_read(R[n])
    def set(s,n,v):s.u.reg_write(R[n],v&0xffffffff)
    def r32(s,a):return struct.unpack('<I',s.u.mem_read(a,4))[0]
    def i32(s,a):return struct.unpack('<i',s.u.mem_read(a,4))[0]
    def rf(s,a):return struct.unpack('<f',s.u.mem_read(a,4))[0]
    def r8(s,a):return s.u.mem_read(a,1)[0]
    def w32(s,a,v):s.u.mem_write(a,struct.pack('<I',v&0xffffffff))
    def wf(s,a,v):s.u.mem_write(a,struct.pack('<f',v))
    def w8(s,a,v):s.u.mem_write(a,bytes([v]))
    def call(s,f,*args,limit=400_000_000,**regs):
        """args: ints, or floats (pushed as 32-bit)"""
        sp=s.STACK+0x180000
        for a in reversed(args):
            sp-=4
            s.wf(sp,a) if isinstance(a,float) else s.w32(sp,a)
        sp-=4;s.w32(sp,s.RET);s.set('esp',sp);s.set('ebp',s.STACK+0x1c0000)
        for k,v in regs.items():s.set(k,v)
        s.err=None
        try:s.u.emu_start(f,s.RET,count=limit)
        except UcError as e:raise RuntimeError('%s at %x (%s)'%(e,s.u.reg_read(UC_X86_REG_EIP),s.err))
        if s.err:raise RuntimeError(s.err+' at %x'%s.u.reg_read(UC_X86_REG_EIP))
        if s.u.reg_read(UC_X86_REG_EIP)!=s.RET:raise RuntimeError('did not return')
        return s.reg('eax')
    def load(s,data):
        """run the game's own object-list reader on a level file; returns object pointers"""
        buf=s.alloc(len(data)+16);s.u.mem_write(buf,data)
        sync=s.alloc(0x200);s.call(0x61e910,ecx=sync)
        s.call(0x61e8c0,buf,len(data),0,ecx=sync)
        rd=sync+0xc
        ver=s.call(0x61fbd0,ecx=rd)
        s.w32(sync+0x48,ver)
        mode=s.call(0x61fc30,ecx=rd)&255;s.w32(0x6cbdc8,1 if mode else 0)
        s.w8(0x6cbdc2,1)   # skip image lookup (no resources in the rig)
        lst=s.alloc(16);head=s.alloc(16);s.w32(head,head);s.w32(head+4,head);s.w32(lst+4,head)
        s.call(0x448c30,sync,edi=lst)
        out=[];n=s.r32(head)
        while n!=head:out.append(s.r32(n+8));n=s.r32(n)
        s.consumed=s.r32(rd+0x14);s.sync=sync
        return out
