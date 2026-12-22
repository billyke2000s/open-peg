import unittest
from types import SimpleNamespace as NS

from native_module_audit import mapping


class AddressMappingTest(unittest.TestCase):
    def setUp(self):
        self.section = NS(VirtualAddress=0x1000, Misc_VirtualSize=0x300,
                          SizeOfRawData=0x100, PointerToRawData=0x400,
                          Characteristics=0x20000000)
        self.pe = NS(OPTIONAL_HEADER=NS(SizeOfImage=0x2000),
                     get_section_by_rva=lambda _rva: self.section)

    def test_file_backed(self):
        self.assertEqual(mapping(self.pe, 0x1000, 0x500), "file-backed executable section")
        self.assertEqual(mapping(self.pe, 0x10ff, 0x500), "file-backed executable section")

    def test_virtual_only(self):
        self.assertEqual(mapping(self.pe, 0x1100, 0x500), "virtual-only executable section")

    def test_section_bounds(self):
        self.assertEqual(mapping(self.pe, 0x1300, 0x500), "outside declared virtual section extent")
        self.assertEqual(mapping(self.pe, 0x2000, 0x500), "unmapped")
        self.assertEqual(mapping(self.pe, -1, 0x500), "unmapped")
        self.pe.get_section_by_rva = lambda _rva: None
        self.assertEqual(mapping(self.pe, 0x1000, 0x500), "unmapped")

    def test_non_executable(self):
        self.section.Characteristics = 0
        self.assertEqual(mapping(self.pe, 0x1000, 0x500), "non-executable section")

    def test_raw_offset_outside_file(self):
        self.assertEqual(mapping(self.pe, 0x10ff, 0x4ff), "raw offset outside file")


if __name__ == "__main__":
    unittest.main()
