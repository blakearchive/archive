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

    def test_the_json_answers_stay_indented_with_debugging_off(self):
        # With debugging on, Flask 2.1's jsonify indented its JSON; run.py keeps that form with this setting.
        statements = [ast.unparse(node) for node in self.tree.body if isinstance(node, ast.Assign)]
        self.assertIn("app.config['JSONIFY_PRETTYPRINT_REGULAR'] = True", statements)


# The three methods of services.BlakeDataService as they were at commit fbaa34df, debugging blocks included.
OLD_SERVICE_METHODS = '''
class BlakeDataService(object):
    @classmethod
    def get_copy(cls, bad_id):
        result = models.BlakeCopy.query.filter(models.BlakeCopy.bad_id == bad_id).first()
        # Debug logging for but653.1 issue
        if 'but653' in bad_id:
            import sys
            print(f"DEBUG get_copy: Querying for bad_id='{bad_id}'", file=sys.stderr)
            print(f"DEBUG get_copy: Result = {result}", file=sys.stderr)
            if result:
                print(f"DEBUG get_copy: Found copy_id={result.copy_id}, work_id={result.work_id}", file=sys.stderr)
            # Also check all copies in database
            all_copies = models.BlakeCopy.query.all()
            print(f"DEBUG get_copy: Total copies in database = {len(all_copies)}", file=sys.stderr)
            but_copies = [c for c in all_copies if 'but653' in c.bad_id.lower()]
            print(f"DEBUG get_copy: Copies with 'but653' in bad_id = {[(c.bad_id, c.copy_id) for c in but_copies]}", file=sys.stderr)
        return result

    @classmethod
    def get_objects_for_copy(cls, bad_id):
        vgroups = ['1780smonowash','biblicalwc', '1780swc', 'gravepd', 'biblicaltemperas', 'gravewc', 'cpd', 'gravewd', 'pid',
                   'pencil1']

        if any(bad_id in s for s in vgroups):
            query = cls.get_virtual_sorted_query()
        else:
            query = cls.get_sorted_object_query()
        results = query.join(models.BlakeCopy).filter(models.BlakeCopy.bad_id == bad_id).all()
        # Debug logging for but653.1 issue
        if 'but653' in bad_id:
            import sys
            print(f"DEBUG get_objects_for_copy: Querying for bad_id='{bad_id}'", file=sys.stderr)
            print(f"DEBUG get_objects_for_copy: Found {len(results)} objects", file=sys.stderr)
        return results

    @classmethod
    def get_copies_for_work(cls, bad_id):
        results = models.BlakeCopy.query \\
            .join(models.BlakeWork) \\
            .filter(models.BlakeWork.bad_id == bad_id) \\
            .order_by(models.BlakeCopy.print_date_value, models.BlakeCopy.composition_date_value).all()
        # Debug logging for but653 issue
        if 'but653' in bad_id:
            import sys
            print(f"DEBUG get_copies_for_work: Querying for work bad_id='{bad_id}'", file=sys.stderr)
            print(f"DEBUG get_copies_for_work: Found {len(results)} copies", file=sys.stderr)
            for c in results:
                print(f"DEBUG get_copies_for_work: copy bad_id={c.bad_id}, copy_id={c.copy_id}", file=sys.stderr)
        return results
'''

DEBUG_METHODS = ("get_copy", "get_objects_for_copy", "get_copies_for_work")


def methods(source):
    service = next(node for node in ast.parse(source).body
                   if isinstance(node, ast.ClassDef) and node.name == "BlakeDataService")
    return {node.name: node for node in service.body if isinstance(node, ast.FunctionDef)}


def is_but653_block(node):
    return isinstance(node, ast.If) and "but653" in ast.unparse(node.test)


class DebugBlocksRemovedTests(unittest.TestCase):
    """BE-7: the "but653" debugging blocks are gone, and nothing else in the three methods changed."""

    def setUp(self):
        self.source = read("blakearchive", "services.py")

    def test_no_debugging_output_is_left(self):
        self.assertNotIn("but653", self.source)
        self.assertNotIn("sys.stderr", self.source)
        self.assertNotIn("print(", self.source)

    def test_the_methods_are_the_old_ones_without_the_debugging_blocks(self):
        new = methods(self.source)
        old = methods(OLD_SERVICE_METHODS)
        for name in DEBUG_METHODS:
            with self.subTest(method=name):
                expected = old[name]
                removed = [node for node in expected.body if is_but653_block(node)]
                self.assertEqual(len(removed), 1)
                expected.body = [node for node in expected.body if not is_but653_block(node)]
                self.assertEqual(ast.dump(new[name]), ast.dump(expected))


if __name__ == "__main__":
    unittest.main()
