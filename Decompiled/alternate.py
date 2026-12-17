from pathlib import Path
import logging
logging.disable(logging.WARNING)
import angr
for g,a in [('Deluxe',0x4ab780),('Extreme',0x4aae20)]:
 d=Path('Decompiled')/g
 p=angr.Project(str(Path('.analysis')/(g+'.bin')),auto_load_libs=False)
 cfg=p.analyses.CFGFast(regions=[(a,a+2000)],function_starts=[a],start_at_entry=False,force_complete_scan=False,normalize=True)
 f=cfg.kb.functions[a]
 print(g,len(f.block_addrs_set))
 (d/'fallback.asm').write_text('\n'.join(str(b.capstone) for b in sorted(f.blocks,key=lambda b:b.addr)))
 decomp=p.analyses.Decompiler(f,cfg=cfg.model)
 if decomp.codegen:
  code=decomp.codegen.text
  print(len(code))
  (d/'alternate.c').write_text('/* angr fallback, entry %08x */\n'%a+code,encoding='utf8')
