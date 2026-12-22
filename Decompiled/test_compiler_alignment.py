import unittest

from Nights.compiler_alignment import aligned_stack_request, UINT32_MAX
from check_compiler_alignment import arithmetic_trace


class AlignmentTest(unittest.TestCase):
    def test_already_aligned(self):
        self.assertEqual(aligned_stack_request(16, 0x1000, 16), 16)

    def test_caller_dependency(self):
        self.assertEqual(aligned_stack_request(17, 0x1000, 16), 32)
        self.assertEqual(aligned_stack_request(17, 0x1004, 16), 20)

    def test_alignment_variants(self):
        self.assertEqual(aligned_stack_request(17, 0x1000, 8), 24)
        self.assertEqual(aligned_stack_request(17, 0x1000, 16), 32)

    def test_saturation(self):
        self.assertEqual(aligned_stack_request(UINT32_MAX, 0, 16), UINT32_MAX)

    def test_invalid_input(self):
        for args in [(-1, 0, 8), (0, 1 << 32, 8), (0, 0, 4)]:
            with self.assertRaises(ValueError):
                aligned_stack_request(*args)

    def test_crosscheck_register_arithmetic(self):
        for alignment in (8, 16):
            for caller in range(32):
                for request in (*range(32), UINT32_MAX - 1, UINT32_MAX):
                    self.assertEqual(aligned_stack_request(request, caller, alignment),
                                     arithmetic_trace(request, (caller - 4) & UINT32_MAX, alignment - 1))


if __name__ == "__main__":
    unittest.main()
