"""Compare the two Ghidra-failed function disassemblies by instruction shape."""
from pathlib import Path
import re


def instructions(path):
    lines = (Path(__file__).resolve().parent / path).read_text().splitlines()
    result = []
    for line in lines:
        _, _, text = line.partition(":")
        text = re.sub(r"\b(call|jmp|j[a-z]+)\s+0x[0-9a-f]+", r"\1 TARGET", text)
        text = re.sub(r"\[0x[0-9a-f]+\]", "[GLOBAL]", text)
        text = re.sub(r"push\s+0x[5-9a-f][0-9a-f]{5,}", "push DATA", text)
        text = re.sub(r"\[eax\*4 \+ 0x[0-9a-f]+\]", "[eax*4 + TABLE]", text)
        result.append(text.strip())
    return result


deluxe = instructions("Deluxe/fallback.asm")
extreme = instructions("Extreme/fallback.asm")
differences = [
    (index, left, right)
    for index, (left, right) in enumerate(zip(deluxe, extreme))
    if left != right
]
print(f"Deluxe instructions: {len(deluxe)}")
print(f"Extreme instructions: {len(extreme)}")
print(f"Shape mismatches after address normalization: {len(differences)}")
for difference in differences[:40]:
    print(difference)
