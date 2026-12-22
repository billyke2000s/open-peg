"""A real LogicMgr of the Nights image inside the emulator, with a board, pegs and a ball, for the rule checks.

The game's own constructor (00466c30) and peg reader build the state. Sounds, texts, particles and music are cut off
at their entry points, so only the rules run. See rig.py for how the image is loaded.
"""
import capstone
from rig import Rig
import level_format as L
MD=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
# text, sound, effect, display, music and number-to-text functions: they return a scratch record and do nothing else
QUIET=[0x478a50,0x478af0,0x468dd0,0x460810,0x4609f0,0x461950,0x45f4e0,0x45dda0,0x45db10,0x45d3b0,0x45f1c0,0x45fb30,0x463e80,0x465d60,0x465d10,
       0x42cd20,0x42c6c0,0x42c870,0x466740,0x46f0d0,0x46f440,0x4a7870,0x56c380,0x56cf10,0x4482a0,0x448350,0x466750,0x478980,0x4558d0,
       0x45d590,0x45e6b0,0x456fd0,0x4455d0,0x408710,0x463cc0,0x463da0,0x46aa40,0x46e530]
def pop(u,a):
    """bytes of arguments a function removes, from its first return"""
    at=a
    for _ in range(4000):
        i=next(MD.disasm(bytes(u.mem_read(at,16)),at))
        if i.mnemonic=='ret':return int(i.op_str,16) if i.op_str else 0
        at+=i.size
    raise SystemExit('no return found at %x'%a)
class Rules(Rig):
    def __init__(s):
        super().__init__();s.log=[]
        s.pops={}
        for a in QUIET:s.quiet(a)
    def quiet(s,a,value=None,note=None):
        s.pops[a]=pop(s.u,a);s.scratch=getattr(s,'scratch',None) or s.alloc(0x400)
        def run():
            s.w32(s.scratch+0x18,15)
            if note:s.log.append(note())
            s.leave(s.scratch if value is None else value,s.pops[a])
        s.patch(a,run)
    def lst(s):
        h=s.alloc(16);s.w32(h,h);s.w32(h+4,h);return h
    def link(s,head,v):
        n=s.alloc(16);last=s.r32(head+4);s.w32(n,head);s.w32(n+4,last);s.w32(n+8,v);s.w32(last,n);s.w32(head+4,n)
    def board(s,data,duel=False,clear=False):
        b=s.b=s.alloc(0xa00);s.app=s.alloc(0xa80);s.w32(b+0xb0,s.app)
        for o in(0x710,0x714,0x718,0x724,0x700,0x728,0x72c,0x738,0xd4,0x704,0x708):s.w32(b+o,s.alloc(0x1000))
        s.objects=s.lst();s.w32(b+0x764,s.objects);s.balls=s.lst();s.w32(b+0x770,s.balls)
        lg=s.lg=s.alloc(0x600);s.call(0x466c30,lg,b);s.w32(b+0x720,lg)
        s.w8(lg+0x1a8,int(duel));s.w8(lg+0x107,int(clear));s.w32(b+0xb4,3 if duel else 2)
        s.pegs=[]
        for i,(p,o) in enumerate(zip(s.load(data),L.read_level(data)['objects'])):
            s.w8(p+0x24,1);s.w8(p+0x25,1)
            if 'peg' in o and o['kind'] in('circle','brick'):s.pegs.append((p,i,o));s.link(s.objects,p)
        return lg
if __name__=='__main__':
    from rig import levels
    g=Rules();lg=g.board(levels()['bjorn1']);print(hex(lg),len(g.pegs),g.pops)
