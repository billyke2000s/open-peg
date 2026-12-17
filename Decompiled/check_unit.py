"""From PeggleWeb run with .analysis/alt/Scripts/python.exe Decompiled/check_unit.py"""
import ctypes as c,struct,random,subprocess,sys
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_EAX,UC_X86_REG_EIP
import pefile
subprocess.run([sys.executable,'-m','ziglang','build-lib','Decompiled/Nights/decoded_005582b0.c','-DUNIT_TEST_DLL','-dynamic','-O','ReleaseSmall','-femit-bin=.analysis/unit.dll'],check=True)
fn=c.CDLL(str(Path('.analysis/unit.dll').resolve())).nights_read_unit
pe=pefile.PE('.analysis/Nights.bin',fast_load=True)
em=Uc(UC_ARCH_X86,UC_MODE_32)
for addr,size in [(0x5582b0,0x174),(0x696084,10)]:
 em.mem_map(addr&~4095,4096)
 em.mem_write(addr,pe.get_data(addr-pe.OPTIONAL_HEADER.ImageBase,size))
em.mem_map(0x100000,0x4000)
def check(bs,n):
 em.mem_write(0x101000,struct.pack('<IIII',0x103000,0x102000,n,0x102020))
 em.mem_write(0x102000,struct.pack('<I',0x102040))
 em.mem_write(0x102020,b'\x55\x55')
 em.mem_write(0x102040,bs)
 em.reg_write(UC_X86_REG_ESP,0x101000)
 em.emu_start(0x5582b0,0x103000,count=500)
 assert em.reg_read(UC_X86_REG_EIP)==0x103000
 expected=(em.reg_read(UC_X86_REG_EAX),int.from_bytes(em.mem_read(0x102000,4),'little')-0x102040,int.from_bytes(em.mem_read(0x102020,2),'little'))
 buf=c.create_string_buffer(bs);ptr=c.c_void_p(c.addressof(buf));out=c.c_ushort(0x5555)
 actual=(fn(c.byref(ptr),n,c.byref(out)),ptr.value-c.addressof(buf),out.value)
 assert actual==expected,(bs.hex(),n,actual,expected)
rng=random.Random(42)
cases=[bytes([b])+bytes([v])*4 for b in range(256) for v in (0,127,128,143,144,159,160,191,192,255)]
cases.extend(rng.randbytes(5) for _ in range(2000))
cases.extend(bytes.fromhex(x) for x in ('eda080','edbfbf','efbfbe','efbfbf','efbfbd','f0908080','f888808080'))
for bs in cases:
 for n in range(len(bs)+1):check(bs,n)
print(sum(len(bs)+1 for bs in cases),'matching input cases')
