"""Portable arithmetic model of generic x86 stack-alignment wrapper behavior.

This models an allocation size; it does not change a real stack pointer, probe
memory, call the native executable, or implement any game-specific behavior.
"""
UINT32_MAX = (1 << 32) - 1


def aligned_stack_request(request: int, caller_sp: int, alignment: int) -> int:
    """Return the effective unsigned request, saturating on 32-bit overflow.

    caller_sp is the caller's stack pointer immediately before CALL, not the
    entry stack pointer containing the return address.
    """
    if alignment not in (8, 16):
        raise ValueError("alignment must be 8 or 16")
    if not 0 <= request <= UINT32_MAX or not 0 <= caller_sp <= UINT32_MAX:
        raise ValueError("request and caller_sp must be unsigned 32-bit values")

    remainder = (caller_sp - request) % alignment
    effective = request + remainder
    return min(effective, UINT32_MAX)
