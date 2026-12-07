"""
Checks on the source of run.py and services.py that need no Flask (findings BE-5 / PY-4 and BE-7).

The files are read and parsed with ast, not imported: importing them needs Flask, SQLAlchemy and pysolr.
test/test_http_security.py checks the same things on the running application where Flask is installed.

Run from the top folder: python3 -m unittest test.test_source_checks
"""
import ast
import os
import unittest

TOP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(*parts):
    with open(os.path.join(TOP, *parts), encoding="utf-8") as f:
        return f.read()


def is_app_config_debug(target):
    """True for the target app.config["DEBUG"]."""
    return (isinstance(target, ast.Subscript)
            and ast.unparse(target.value) == "app.config"
            and ast.unparse(target.slice) in ("'DEBUG'", '"DEBUG"'))


class FakeConfig(object):
    pass


class DebugSettingTests(unittest.TestCase):
    """BE-5 / PY-4: DEBUG comes from an optional config.debug (default False); only "python run.py" turns it on."""

    def setUp(self):
        self.tree = ast.parse(read("run.py"))

    def debug_assignments(self):
        return [node for node in ast.walk(self.tree) if isinstance(node, ast.Assign)
                and any(is_app_config_debug(target) for target in node.targets)]

    def test_debug_is_set_once_at_module_level(self):
        assignments = self.debug_assignments()
        self.assertEqual(len(assignments), 1)
        self.assertIn(assignments[0], self.tree.body)

    def evaluate_debug(self, config):
        expression = ast.Expression(self.debug_assignments()[0].value)
        return eval(compile(expression, "run.py", "eval"), {"config": config})

    def test_debug_is_false_without_config_debug(self):
        self.assertIs(self.evaluate_debug(FakeConfig()), False)

    def test_debug_follows_config_debug(self):
        for value, expected in [(False, False), (True, True), (0, False), (1, True)]:
            config = FakeConfig()
            config.debug = value
            with self.subTest(value=value):
                self.assertIs(self.evaluate_debug(config), expected)

    def test_only_the_main_block_runs_with_debugging(self):
        main_blocks = [node for node in self.tree.body if isinstance(node, ast.If)
                       and ast.unparse(node.test) in ("__name__ == '__main__'", '__name__ == "__main__"')]
        self.assertEqual(len(main_blocks), 1)
        self.assertEqual([ast.unparse(node) for node in main_blocks[0].body],
                         ["app.run(port=8002, debug=True)"])
        outside_main = [node for node in ast.walk(self.tree) if isinstance(node, ast.Call)
                        and ast.unparse(node.func) == "app.run"]
        self.assertEqual(len(outside_main), 1)

    def test_config_example_sets_debug_false(self):
        namespace = {}
        exec(compile(read("blakearchive", "config.py.example"), "config.py.example", "exec"), namespace)
        self.assertIs(namespace["debug"], False)


if __name__ == "__main__":
    unittest.main()
