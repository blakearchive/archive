"""
Tests for blakearchive/solr_query.py and for the query building in services.py that uses it (finding BE-1).

The package blakearchive cannot be imported without Flask, and services.py needs pysolr and SQLAlchemy, so:
- solr_query.py is loaded from its file;
- the three query-building methods of BlakeDataService (generate_medium_filter, generate_date_filter,
  generate_search_element) are cut out of services.py's source as they are and run on their own. The test
  therefore runs the code that is in services.py, not a copy of it.
OldQueryBuilder below is a copy of those methods as they were before the escaping (commit fbaa34df): every
ordinary search must give byte for byte the same q as with it.

Run from the top folder: python3 -m unittest test.test_solr_query
"""
import ast
import importlib.util
import os
import re
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
PACKAGE = os.path.join(os.path.dirname(HERE), "blakearchive")


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(PACKAGE, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


solr_query = load_module("solr_query_under_test", "solr_query.py")


def load_service_query_builder():
    """The methods generate_* of services.BlakeDataService, taken from services.py's source, in a class of
    their own; services.py's names re and solr_query are given to them."""
    path = os.path.join(PACKAGE, "services.py")
    with open(path, encoding="utf-8") as f:
        source = f.read()
    lines = source.splitlines(keepends=True)
    tree = ast.parse(source)
    service = next(node for node in tree.body
                   if isinstance(node, ast.ClassDef) and node.name == "BlakeDataService")
    wanted = ("generate_medium_filter", "generate_date_filter", "generate_search_element")
    parts = []
    for node in service.body:
        if isinstance(node, ast.FunctionDef) and node.name in wanted:
            first = min([node.lineno] + [d.lineno for d in node.decorator_list])
            parts.append("".join(lines[first - 1:node.end_lineno]))
    assert len(parts) == len(wanted), "services.py no longer has all of %s" % (wanted,)
    namespace = {"re": re, "solr_query": solr_query}
    exec(compile("class QueryBuilder(object):\n" + "".join(parts), path, "exec"), namespace)
    return namespace["QueryBuilder"]


QueryBuilder = load_service_query_builder()


class OldQueryBuilder(object):
    """services.py's query building before the escaping, unchanged (commit fbaa34df)."""

    @classmethod
    def generate_medium_filter(cls, cfg):
        mediums = []
        if cfg["searchAllTypes"]:
            return mediums
        else:
            if cfg["searchIlluminatedBooks"]:
                mediums.append("illbk")
            if cfg["searchCommercialBookIllustrations"]:
                mediums.extend(["comb", "comdes", "comeng"])
            if cfg["searchSeparatePrints"]:
                mediums.extend(["spb", "spdes", "speng"])
            if cfg["searchDrawingsPaintings"]:
                mediums.extend(["cprint", "penc", "penink", "mono", "wc", "paint"])
            if cfg["searchManuscripts"]:
                mediums.extend(["ms", "ltr", "te"])
            if cfg["searchRelatedMaterials"]:
                mediums.extend(["rmb", "rmoth"])
            return "(" + " OR ".join("medium: '%s'" % medium for medium in mediums) + ")"

    @classmethod
    def generate_date_filter(cls, cfg):
        min_date = cfg.get("minDate", "*")
        max_date = cfg.get("maxDate", "*")
        date_string = ""
        if cfg.get("searchAllDateTypes"):
            date_ranges = (min_date, max_date, min_date, max_date)
            date_string = "(composition_date: [%s TO %s] OR print_date: [%s TO %s])" % date_ranges
        else:
            if cfg["useCompDate"]:
                date_string = "composition_date: [%s TO %s]" % (min_date, max_date)
            if cfg["usePrintDate"]:
                date_string = "print_date: [%s TO %s]" % (min_date, max_date)
        return date_string

    @classmethod
    def generate_search_element(cls, prefix, cfg):
        regex = re.compile(r"\s+(and|or)\s+", re.IGNORECASE)
        search_string_parts = re.split(regex, cfg["searchString"])
        medium_list = cls.generate_medium_filter(cfg)
        mediums = " AND " + medium_list if medium_list else ""
        dates = cls.generate_date_filter(cfg)
        return prefix + ":(" + " ".join(search_string_parts) + ") AND %s%s" % (dates, mediums)


# The browser application's search settings (search.service.ts), with all fields and all mediums.
BROWSER_DEFAULTS = {
    "useCompDate": True, "usePrintDate": False, "searchAllFields": True,
    "searchTitle": False, "searchText": False, "searchNotes": False, "searchImageDescriptions": False,
    "searchImageKeywords": False, "searchWorkInformation": False, "searchCopyInformation": False,
    "searchAllTypes": True, "searchIlluminatedBooks": False, "searchCommercialBookIllustrations": False,
    "searchSeparatePrints": False, "searchDrawingsPaintings": False, "searchManuscripts": False,
    "searchRelatedMaterials": False, "minDate": 1772, "maxDate": 1827,
}

ORDINARY_SEARCHES = [
    "tyger", "Tyger", "TYGER", "jerusalem", "urizen", "los",
    "songs of innocence", "marriage of heaven and hell", "the four zoas", "milton  a poem",
    '"tyger tyger"', '"burning bright"', '"songs of innocence" experience', 'lamb "little lamb" tyger',
    '"a" "b" "c" "d"', '""',
    "tyger and lamb", "tyger or lamb", "tyger AND lamb", "tyger OR lamb", "tyger And lamb", "tyger oR lamb",
    "tyger  and   lamb", "tyger\tand\nlamb", "tyger not lamb", "tyger NOT lamb", "and", "or", "not",
    "tyg*", "t?ger", "*ger", "ty*er?", "mil*on and jeru*",
    "Blake's", "o'er", "e'er the", "Thel's motto", "Olé", "Thél", "naïve", "été",
    "Grünewald", "Αθηνά", "Милтон",
    "日本", "שלום", "مرحبا",
    "1794", "plate 12", "copy Z", "21-22", "well-known", "self-portrait",
    "+tyger -lamb", "tyger -lamb", "!lamb", "tyger~", "tyger~2", "tyger^2", '"tyger lamb"~3',
    "tyger && lamb", "tyger || lamb", "+tyger +\"burning bright\"",
    "  leading and trailing spaces  ", "", " ",
]

DATE_SETTINGS = [
    {},
    {"minDate": 1772, "maxDate": 1827},
    {"minDate": 1790, "maxDate": 1800},
    {"minDate": "1790", "maxDate": "1800"},
    {"minDate": "*", "maxDate": "*"},
    {"minDate": 1800.0, "maxDate": 1810.0},
    {"minDate": "0800", "maxDate": "9"},
    {"maxDate": 1800},
    {"minDate": 1795},
]

FIELD_DATE_SETTINGS = [
    {"searchAllDateTypes": True},
    {"useCompDate": True, "usePrintDate": False},
    {"useCompDate": False, "usePrintDate": True},
    {"useCompDate": False, "usePrintDate": False},
]

MEDIUM_SETTINGS = [
    {"searchAllTypes": True},
    {"searchAllTypes": False, "searchIlluminatedBooks": True},
    {"searchAllTypes": False, "searchCommercialBookIllustrations": True, "searchSeparatePrints": True,
     "searchDrawingsPaintings": True, "searchManuscripts": True, "searchRelatedMaterials": True},
]

PREFIXES = ["title", "characteristics", "text", "illustration_description", "notes", "source", "info"]


def config(search_string, *settings):
    cfg = dict(BROWSER_DEFAULTS)
    del cfg["minDate"], cfg["maxDate"]
    for setting in settings:
        cfg.update(setting)
    cfg["searchString"] = search_string
    return cfg


SPECIAL = ":{}[]/"


def words_inside_group(test, prefix, cfg, q):
    """Check that q is prefix:(<words>) AND <today's date and medium filters>, and return <words>."""
    dates = OldQueryBuilder.generate_date_filter(cfg)
    medium_list = OldQueryBuilder.generate_medium_filter(cfg)
    tail = ") AND %s%s" % (dates, " AND " + medium_list if medium_list else "")
    test.assertTrue(q.startswith(prefix + ":("), q)
    test.assertTrue(q.endswith(tail), q)
    return q[len(prefix) + 2:len(q) - len(tail)]


def assert_contained(test, words):
    """
    Read words as Solr's standard parser reads them: a backslash escapes the next character, a double quote
    opens or closes a phrase. Fail if a parenthesis outside a phrase could close the "prefix:(" group (depth
    below zero) or leave a group open, if a phrase is left open, if a backslash escapes nothing, or if any of
    : { } [ ] / is unescaped.
    """
    depth = 0
    in_phrase = False
    i = 0
    while i < len(words):
        char = words[i]
        if char == "\\":
            test.assertLess(i + 1, len(words), "a backslash at the end escapes the closing parenthesis: %r" % words)
            i += 2
            continue
        test.assertNotIn(char, SPECIAL, "unescaped %r in %r" % (char, words))
        if char == '"':
            in_phrase = not in_phrase
        elif not in_phrase and char == "(":
            depth += 1
        elif not in_phrase and char == ")":
            depth -= 1
            test.assertGreaterEqual(depth, 0, "a ')' closes the field group early: %r" % words)
        i += 1
    test.assertFalse(in_phrase, "a phrase stays open: %r" % words)
    test.assertEqual(depth, 0, "a '(' is left open: %r" % words)


class OrdinarySearchUnchangedTests(unittest.TestCase):
    """Ordinary searches give byte for byte the q of the code before the escaping."""

    def test_there_are_enough_ordinary_searches(self):
        self.assertGreaterEqual(len(ORDINARY_SEARCHES), 40)

    def test_every_ordinary_search_with_every_setting_gives_todays_query(self):
        compared = 0
        for search in ORDINARY_SEARCHES:
            for dates in DATE_SETTINGS:
                for field_dates in FIELD_DATE_SETTINGS:
                    for mediums in MEDIUM_SETTINGS:
                        cfg = config(search, dates, field_dates, mediums)
                        for prefix in PREFIXES:
                            with self.subTest(search=search, dates=dates, field_dates=field_dates,
                                              mediums=mediums, prefix=prefix):
                                self.assertEqual(QueryBuilder.generate_search_element(prefix, cfg),
                                                 OldQueryBuilder.generate_search_element(prefix, cfg))
                            compared += 1
        self.assertGreater(compared, 40 * 9 * 4 * 3)

    def test_the_browser_applications_default_request(self):
        cfg = dict(BROWSER_DEFAULTS, searchString="tyger")
        self.assertEqual(QueryBuilder.generate_search_element("title", cfg),
                         "title:(tyger) AND composition_date: [1772 TO 1827]")
        self.assertEqual(QueryBuilder.generate_search_element("title", cfg),
                         OldQueryBuilder.generate_search_element("title", cfg))

    def test_balanced_parentheses_stay_as_typed(self):
        for search in ["(tyger)", "(tyger or lamb) and jerusalem", "((a b) c)", "tyger (lamb)", "()",
                       '"a (b" (c)', '"a)" b', '"(" x ")"']:
            with self.subTest(search=search):
                self.assertEqual(solr_query.escape_search_string(search), search)
                cfg = dict(BROWSER_DEFAULTS, searchString=search)
                self.assertEqual(QueryBuilder.generate_search_element("text", cfg),
                                 OldQueryBuilder.generate_search_element("text", cfg))

    def test_ordinary_text_is_not_changed_by_the_escaping(self):
        for search in ORDINARY_SEARCHES:
            with self.subTest(search=search):
                self.assertEqual(solr_query.escape_search_string(search), search)

    def test_other_harmless_punctuation_is_not_changed(self):
        for search in ["a.b", "a, b; c", "a & b", "a | b", "50%", "#12", "a=b", "a<b>c", "@x", "$", "_query_"]:
            with self.subTest(search=search):
                self.assertEqual(solr_query.escape_search_string(search), search)


BE1_BODY = {
    "searchWorks": True, "searchAllTypes": True, "searchAllDateTypes": True,
    "searchString": 'x) OR _query_:"{!join fromIndex=blake_object from=work_id to=bad_id}text:/.*e.*/" OR (y',
    "minDate": "*", "maxDate": "*] OR id:[* TO *",
}

ATTACK_SEARCHES = [
    BE1_BODY["searchString"],
    'x) OR _query_:"{!join fromIndex=blake_copy from=bad_id to=bad_id}*:*" OR (y',
    "x) OR id:* OR (y",
    "x) OR (y",
    ")",
    "x)",
    "(x",
    ")(",
    "x))((y",
    "a) OR text:/.*e.*/ OR (b",
    "/.*e.*/",
    "/[a-z]+/",
    "title:tyger",
    "*:*",
    "_query_:\"{!func}sum(1,1)\"",
    "{!xmlparser v='<x/>'}",
    "{!join from=a to=b}c",
    "[* TO *]",
    "id:[* TO *]",
    "{a TO b}",
    "composition_date:[0 TO 9999]",
    "x\\",
    "\\",
    "\\)",
    "x\\) OR id:* OR \\(y",
    "\\\"",
    '"open phrase',
    '"a" "b',
    '"x) OR id:*',
    '") OR id:* OR ("',
    '"\\") OR id:* OR (\\""',
    "x) OR filter(id:*) OR (y",
    "a:b:c",
    "tyger\u0000lamb)",
    "x)\nOR id:* OR\n(y",
]


class AttackSearchContainedTests(unittest.TestCase):
    """No search string can leave prefix:( ... ), name a field, start a nested parser, a range or a regex."""

    def test_there_are_enough_variations(self):
        self.assertGreaterEqual(len(ATTACK_SEARCHES), 16)

    def test_every_attack_stays_inside_the_field_group(self):
        for search in ATTACK_SEARCHES:
            for field_dates in FIELD_DATE_SETTINGS:
                for mediums in MEDIUM_SETTINGS:
                    cfg = config(search, {"minDate": 1772, "maxDate": 1827}, field_dates, mediums)
                    with self.subTest(search=search, field_dates=field_dates, mediums=mediums):
                        q = QueryBuilder.generate_search_element("info", cfg)
                        assert_contained(self, words_inside_group(self, "info", cfg, q))

    def test_the_old_code_let_them_out(self):
        # Shows that the check above can fail: today's code puts the BE-1 words into q unchanged.
        cfg = config(BE1_BODY["searchString"], {"minDate": "*", "maxDate": "*"}, {"searchAllDateTypes": True})
        words = words_inside_group(self, "info", cfg, OldQueryBuilder.generate_search_element("info", cfg))
        with self.assertRaises(AssertionError):
            assert_contained(self, words)

    def test_the_request_body_of_finding_be1_is_refused(self):
        with self.assertRaises(solr_query.InvalidSearchRequest):
            QueryBuilder.generate_search_element("info", dict(BE1_BODY))

    def test_the_search_words_of_finding_be1_are_escaped(self):
        cfg = dict(BE1_BODY, maxDate="*")
        self.assertEqual(
            QueryBuilder.generate_search_element("info", cfg),
            'info:(x\\) OR _query_\\:"\\{!join fromIndex=blake_object from=work_id to=bad_id\\}text\\:\\/.*e.*\\/"'
            ' OR \\(y) AND (composition_date: [* TO *] OR print_date: [* TO *])')

    def test_exact_escapes(self):
        cases = {
            "title:tyger": "title\\:tyger",
            "*:*": "*\\:*",
            "[* TO *]": "\\[* TO *\\]",
            "{!join from=a to=b}c": "\\{!join from=a to=b\\}c",
            "/.*e.*/": "\\/.*e.*\\/",
            "x\\": "x\\\\",
            "\\:": "\\\\\\:",
            '"open phrase': '\\"open phrase',
            '"a" "b': '\\"a\\" \\"b',
            "x) OR (y": "x\\) OR \\(y",
            "(x": "\\(x",
            ")(": "\\)\\(",
            '"(" x )': '"\\(" x \\)',
            '"a)" (b': '"a\\)" \\(b',
        }
        for search, expected in cases.items():
            with self.subTest(search=search):
                self.assertEqual(solr_query.escape_search_string(search), expected)

    def test_backslash_before_a_quote_cannot_hide_the_quote(self):
        # The visitor's backslash is doubled, so the quote after it still opens a phrase, which is closed.
        self.assertEqual(solr_query.escape_search_string('a\\" "b'), 'a\\\\" "b')
        assert_contained(self, solr_query.escape_search_string('a\\" "b'))


class SearchStringCheckTests(unittest.TestCase):

    def test_strings_up_to_2000_characters_are_accepted(self):
        for value in ["", "tyger", "x" * 2000]:
            self.assertEqual(solr_query.checked_search_string(value), value)

    def test_anything_else_is_refused(self):
        for value in [None, 1794, 17.5, True, ["tyger"], {"a": 1}, "x" * 2001]:
            with self.subTest(value=repr(value)[:40]):
                with self.assertRaises(solr_query.InvalidSearchRequest):
                    solr_query.checked_search_string(value)

    def test_missing_or_wrong_search_string_is_refused_by_the_service(self):
        cfg = dict(BROWSER_DEFAULTS)
        with self.assertRaises(solr_query.InvalidSearchRequest):
            QueryBuilder.generate_search_element("title", cfg)
        for value in [None, 12, ["a"], "y" * 2001]:
            with self.subTest(value=repr(value)[:40]):
                with self.assertRaises(solr_query.InvalidSearchRequest):
                    QueryBuilder.generate_search_element("title", dict(cfg, searchString=value))

    def test_the_refusal_is_a_value_error(self):
        self.assertTrue(issubclass(solr_query.InvalidSearchRequest, ValueError))


class DateLimitTests(unittest.TestCase):

    def test_no_limit(self):
        for value in [None, "*"]:
            self.assertEqual(solr_query.date_limit(value), "*")
        cfg = config("tyger", {"searchAllDateTypes": True})
        self.assertEqual(QueryBuilder.generate_date_filter(cfg),
                         "(composition_date: [* TO *] OR print_date: [* TO *])")
        cfg = config("tyger", {"minDate": None, "maxDate": None}, {"searchAllDateTypes": True})
        self.assertEqual(QueryBuilder.generate_date_filter(cfg),
                         "(composition_date: [* TO *] OR print_date: [* TO *])")

    def test_years_are_written_as_before(self):
        cases = [(1772, "1772"), (1827, "1827"), (0, "0"), (-5, "-5"), (100000, "100000"),
                 (1800.0, "1800.0"), (-3.0, "-3.0"), ("1772", "1772"), ("0800", "0800"), ("9", "9")]
        for value, expected in cases:
            with self.subTest(value=value):
                self.assertEqual(solr_query.date_limit(value), expected)
                self.assertEqual(solr_query.date_limit(value), "%s" % value)

    def test_anything_else_is_refused(self):
        for value in ["*] OR id:[* TO *", "1772 TO *] OR x:[*", "1772]", "17720", "", " 1772", "1772 ",
                      "1772\n", "1772.0", "-5", "abc", "**", "١٧٧٢", "１７",
                      True, False, 1772.5, float("nan"), float("inf"), float("-inf"), 1e20,
                      [], [1772], {}, {"a": 1}]:
            with self.subTest(value=repr(value)):
                with self.assertRaises(solr_query.InvalidSearchRequest):
                    solr_query.date_limit(value)

    def test_service_refuses_bad_dates_in_every_date_setting(self):
        for field_dates in FIELD_DATE_SETTINGS:
            for key in ("minDate", "maxDate"):
                cfg = config("tyger", {"minDate": 1772, "maxDate": 1827, key: "1] OR id:[*"}, field_dates)
                with self.subTest(field_dates=field_dates, key=key):
                    with self.assertRaises(solr_query.InvalidSearchRequest):
                        QueryBuilder.generate_search_element("title", cfg)


if __name__ == "__main__":
    unittest.main()
