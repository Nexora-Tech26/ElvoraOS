import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "security"))
from validate_license_register import validate

class LicenseRegisterTests(unittest.TestCase):
    def test_pending_blocks_release(self):
        data = {"components": [{"name": "test", "status": "pending"}]}
        self.assertEqual(validate(data), [])
        self.assertTrue(validate(data, True))
    def test_empty(self):
        self.assertTrue(validate({"components": []}, True))
    def test_reviewed_requires_evidence(self):
        self.assertTrue(validate({"components": [{"name": "test", "status": "reviewed"}]}, True))
    def test_reviewed_complete(self):
        item = dict(name="test", status="reviewed", version="1", license="MIT", source="https://example.org", obligations="notice", evidence="review record")
        self.assertEqual(validate({"components": [item]}, True), [])
    def test_duplicate(self):
        item = {"name": "test", "status": "pending"}
        self.assertTrue(validate({"components": [item, item]}))

if __name__ == "__main__":
    unittest.main()
