"""Check two generic compiler-helper wrappers without executing the executable."""
from pathlib import Path
import re
import struct

import pefile

from native_module_audit import DEFAULT_INSTALL, NIGHTS, exact_image
from Nights.compiler_alignment import aligned_stack_request, UINT32_MAX


def decode(image, base, address):
    """Validate the observed wrapper shape, then obtain its alignment and jump.

    This recognizes only the bounded two known wrappers, not arbitrary x86.
    """
    code = image.get_data(address - base, 22)
    # Check instruction boundaries, flag-affecting operations, and final JMP.
    if (len(code) != 22 or code[:7] != bytes.fromhex("51 8d 4c 24 08 2b c8")
            or code[7:9] != bytes.fromhex("83 e1")
            or code[10:18] != bytes.fromhex("03 c1 1b c9 0b c1 59 e9")):
        raise ValueError(f"Unrecognized wrapper at {address:08x}")
    mask = code[9]
    if mask not in (7, 15):
        raise ValueError(f"Unexpected alignment mask at {address:08x}")
    rel = struct.unpack_from("<i", code, 18)[0]
    return mask + 1, (address + len(code) + rel) & UINT32_MAX


def arithmetic_trace(request, entry_sp, mask):
    """Model the observed register operations with explicit x86 carry handling.

    No stack access or native machine execution is performed here.
    """
    eax = request
    ecx = (entry_sp - 4 + 8) & UINT32_MAX
    ecx = (ecx - eax) & UINT32_MAX
    ecx &= mask
    total = eax + ecx
    carry = total > UINT32_MAX
    eax = total & UINT32_MAX
    ecx = UINT32_MAX if carry else 0
    return eax | ecx


def verify_install(install=DEFAULT_INSTALL):
    match = re.search(r"Embedded image SHA256 ([0-9a-f]{64})",
                      (NIGHTS / "checksums.txt").read_text(encoding="utf-8"))
    if not match:
        raise ValueError("Missing recorded PE identity")
    image = pefile.PE(data=exact_image(install / "PeggleNights.exe", match[1]), fast_load=True)
    base = image.OPTIONAL_HEADER.ImageBase
    if image.FILE_HEADER.Machine != 0x14C:
        raise ValueError("Expected x86 PE")
    for address, expected in ((0x0064E5B0, 16), (0x0064E5C6, 8)):
        alignment, target = decode(image, base, address)
        if (alignment, target) != (expected, 0x0063A820):
            raise ValueError(f"Unexpected wrapper semantics at {address:08x}")
        print(f"{address:08x}: alignment {alignment}, common tail {target:08x}")
    count = 0
    for align in (8, 16):
        for caller in (*range(32), *(0xffffffe0 + i for i in range(32))):
            requests = (*range(96), 0x1000, 0x1001, *(0xffffffe0 + i for i in range(32)))
            for request in requests:
                expected = arithmetic_trace(request, (caller - 4) & UINT32_MAX, align - 1)
                got = aligned_stack_request(request, caller, align)
                if got != expected:
                    raise AssertionError((request, caller, align, expected, got))
                count += 1
    print(f"Matched arithmetic model in {count:,} finite cases; native code not executed.")


if __name__ == "__main__":
    verify_install()
