# Generic x86 compiler alignment wrappers (Nights reference image)

This is a bounded manual recovery of compiler-runtime arithmetic, not a game
mechanic, a native stack implementation, or recovered original C/C++ source.

- Input: existing Nights embedded PE, SHA-256
  `63831a348ef9f3f0af8637aa9a86fc615ace184002b846e13bce9647b4551e4c`.
- Architecture: x86, image base `00400000`.
- Entries: `0064e5b0` (__alloca_probe_16) and `0064e5c6` (__alloca_probe_8).
- Both wrappers tail-jump to `0063a820`, identified in the existing Ghidra
  export as __alloca_probe / __chkstk.

The wrappers share the same register-operation shape and differ by their mask
(15 or 7). Reading the machine bytes at both entries confirms that the
alignment adjustment depends on the caller's stack pointer immediately
before CALL. The existing exported constant 4 is not a general caller-stack
value. The unsigned addition saturates on carry, rather than wrapping to a
small request. The portable arithmetic model is in
[Nights/compiler_alignment.py](Nights/compiler_alignment.py).

The common probe routine is **not** reconstructed: stack guard pages, OS
faults, return-address relocation, register preservation and stack-pointer
changes are outside the model. No changes were made to Ghidra's generated
bodies or warnings.

## Reproduction

From the repository root with pefile and the local Nights install available:

    python Decompiled/check_compiler_alignment.py
    python -m unittest discover -s Decompiled -p test_compiler_alignment.py

The first command checks the exact PE hash, bounded wrapper instruction
shape, immediate mask and relative tail-jump destination, then compares the
independent high-level arithmetic model against a register-arithmetic trace
for 16,640 finite cases. The six synthetic unit tests also passed.

The trace is not native emulation or execution; both arithmetic paths are
Python models. Results establish the reported static instruction shape and
finite arithmetic checks only. They do not establish equivalence for arbitrary
native machine state.
