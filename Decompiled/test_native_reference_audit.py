import unittest
from native_reference_audit import refs, audit

A = "00100000"
B = "00100010"
C = "00100020"


def entry(address, body):
    return f"/* ENTRY {address} */\n{body}\n"


class ReferenceAuditTest(unittest.TestCase):
    def test_comments_strings_and_identifiers(self):
        body = f"""
        FUN_{A}();
        FUN_{B} (4);
        /* FUN_{C}() */
        // FUN_{C}()
        "FUN_{C}()";
        'a';
        prefixFUN_{C}();
        FUN_{C}_extra();
        """
        self.assertEqual(list(refs(body, A)), [(B, True, False)])

    def test_thunks_and_non_call_references(self):
        body = f"thunk_FUN_{B}(); ptr = &FUN_{C};"
        self.assertEqual(list(refs(body, A)), [(B, True, True), (C, False, False)])

    def test_missing_manifest_reference_count(self):
        text = entry(A, f"FUN_{B}(); FUN_{C}(); FUN_{C}();") + entry(B, f"FUN_{A}();")
        result = audit(text, {A, B}, {A})
        self.assertEqual(result["mentions"]["call-like"], 4)
        self.assertEqual(result["missing"], {C: 2})
        self.assertEqual(result["missing_sources"], {A})
        self.assertEqual(result["warned_sources"], 1)

    def test_header_mismatch(self):
        with self.assertRaises(ValueError):
            audit(entry(A, ""), {A, B}, set())

    def test_duplicate_header(self):
        with self.assertRaises(ValueError):
            audit(entry(A, "") + entry(A, ""), {A}, set())


if __name__ == "__main__":
    unittest.main()
