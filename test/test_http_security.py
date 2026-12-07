"""
HTTP tests for the security fixes in run.py and api.py (findings BE-1, BE-2, BE-3, BE-5, BE-6).

They need Flask and the application's other libraries and a blakearchive/config.py (dummy values will do), but
touch neither Postgres nor Solr: the data service is replaced by StubDataService, and the file folders
(config.local_image_path, config.local_data_path) point at a temporary folder that the tests fill.
Written for Flask 2.1.2 / Werkzeug 2.1.2; meant to keep passing on newer Flask.

Run from the top folder: python -m unittest test.test_http_security
"""
import importlib
import io
import json
import os
import shutil
import tempfile
import unittest

from werkzeug.test import EnvironBuilder, run_wsgi_app

from blakearchive import config
from blakearchive.services import BlakeDataService
import run

app = run.app
api_module = importlib.import_module("blakearchive.api")


class StubDataService(object):
    """Stands in for services.BlakeDataService. The three searches build the real Solr query with
    BlakeDataService.generate_search_element (no Solr is asked) and return it as "q"."""
    calls = []

    @classmethod
    def search(cls, name, prefix, cfg):
        cls.calls.append((name, cfg))
        q = BlakeDataService.generate_search_element(prefix, cfg) if "searchString" in cfg else None
        # Keys deliberately not in sorted order: the answer must keep them in this order.
        return {"title": [], "tag": [["work", 1, []]], "text": [], "description": [], "notes": [],
                "source": [], "q": q}

    @classmethod
    def query_objects(cls, cfg):
        return cls.search("query_objects", "title", cfg)

    @classmethod
    def query_copies(cls, cfg):
        return cls.search("query_copies", "source", cfg)

    @classmethod
    def query_works(cls, cfg):
        return cls.search("query_works", "info", cfg)

    @classmethod
    def get_objects(cls, ids=None):
        cls.calls.append(("get_objects", ids))
        return []

    @classmethod
    def get_copies(cls, ids=None):
        cls.calls.append(("get_copies", ids))
        return []

    @classmethod
    def get_works(cls, ids=None):
        cls.calls.append(("get_works", ids))
        return []


class UnreadableBody(object):
    """A request body that fails the test if anything reads it."""

    def read(self, *args):
        raise AssertionError("the request body was read")

    readline = readlines = read

    def __iter__(self):
        raise AssertionError("the request body was read")


BROWSER_SEARCH = {
    "useCompDate": True, "usePrintDate": False, "searchAllFields": True,
    "searchTitle": False, "searchText": False, "searchNotes": False, "searchImageDescriptions": False,
    "searchImageKeywords": False, "searchWorkInformation": False, "searchCopyInformation": False,
    "searchAllTypes": True, "searchIlluminatedBooks": False, "searchCommercialBookIllustrations": False,
    "searchSeparatePrints": False, "searchDrawingsPaintings": False, "searchManuscripts": False,
    "searchRelatedMaterials": False, "minDate": 1772, "maxDate": 1827, "searchString": "tyger",
}

BE1_BODY = {
    "searchWorks": True, "searchAllTypes": True, "searchAllDateTypes": True,
    "searchString": 'x) OR _query_:"{!join fromIndex=blake_object from=work_id to=bad_id}text:/.*e.*/" OR (y',
    "minDate": "*", "maxDate": "*] OR id:[* TO *",
}

SEARCH_PATHS = ["/api/query_objects", "/api/query_copies", "/api/query_works"]


class AppTestCase(unittest.TestCase):

    def setUp(self):
        self.saved = (app.config["BLAKE_DATA_SERVICE"], app.config.get("TESTING"),
                      config.local_image_path, config.local_data_path)
        app.config["BLAKE_DATA_SERVICE"] = StubDataService
        app.config["TESTING"] = True
        StubDataService.calls = []
        self.client = app.test_client()

    def tearDown(self):
        (app.config["BLAKE_DATA_SERVICE"], app.config["TESTING"],
         config.local_image_path, config.local_data_path) = self.saved

    def post_json(self, path, value):
        return self.client.post(path, data=json.dumps(value), content_type="application/json")

    def call_wsgi(self, environ):
        """Run the application on a hand-made WSGI environ (the test client would add a Content-Length)."""
        app_iter, status, headers = run_wsgi_app(app, environ, buffered=True)
        body = b"".join(app_iter)
        return int(status.split()[0]), body

    @staticmethod
    def post_environ(path, body, content_length):
        builder = EnvironBuilder(path=path, method="POST", data=b"", content_type="application/json")
        environ = builder.get_environ()
        builder.close()
        environ["wsgi.input"] = body
        if content_length is None:
            environ.pop("CONTENT_LENGTH", None)
        else:
            environ["CONTENT_LENGTH"] = str(content_length)
        return environ


class SearchEscapingHttpTests(AppTestCase):
    """BE-1 through the API: refused values give 400, search words reach the query escaped."""

    def test_the_request_body_of_finding_be1_gets_400(self):
        for path in SEARCH_PATHS:
            with self.subTest(path=path):
                body = dict(BE1_BODY, searchTitle=True, searchCopies=True)
                response = self.post_json(path, body)
                self.assertEqual(response.status_code, 400)

    def test_the_search_words_of_finding_be1_are_escaped(self):
        response = self.post_json("/api/query_works", dict(BE1_BODY, maxDate="*"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            json.loads(response.get_data())["q"],
            'info:(x\\) OR _query_\\:"\\{!join fromIndex=blake_object from=work_id to=bad_id\\}text\\:\\/.*e.*\\/"'
            ' OR \\(y) AND (composition_date: [* TO *] OR print_date: [* TO *])')

    def test_refused_values_get_400(self):
        for change in [{"searchString": "x" * 2001}, {"searchString": 12}, {"searchString": None},
                       {"minDate": "1772]"}, {"maxDate": True}, {"minDate": 1772.5}, {"maxDate": "17720"}]:
            for path in SEARCH_PATHS:
                with self.subTest(change=repr(change)[:40], path=path):
                    self.assertEqual(self.post_json(path, dict(BROWSER_SEARCH, **change)).status_code, 400)

    def test_the_browser_applications_request_is_answered_as_before(self):
        response = self.post_json("/api/query_works", BROWSER_SEARCH)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(json.loads(response.get_data())["q"],
                         "info:(tyger) AND composition_date: [1772 TO 1827]")


class RequestBodyLimitTests(AppTestCase):
    """BE-2 / PY-1: the size is checked before the body is read; a body that is not a JSON object gets 400."""

    def test_no_content_length_gets_411_without_reading_the_body(self):
        for path in SEARCH_PATHS:
            with self.subTest(path=path):
                status, _ = self.call_wsgi(self.post_environ(path, UnreadableBody(), None))
                self.assertEqual(status, 411)

    def test_chunked_body_gets_411_without_reading_it(self):
        environ = self.post_environ("/api/query_works", UnreadableBody(), None)
        environ["HTTP_TRANSFER_ENCODING"] = "chunked"
        status, _ = self.call_wsgi(environ)
        self.assertEqual(status, 411)

    def test_a_huge_content_length_gets_413_without_reading_the_body(self):
        for length in [64 * 1024 + 1, 10 ** 6, 10 ** 9]:
            for path in SEARCH_PATHS:
                with self.subTest(path=path, length=length):
                    status, _ = self.call_wsgi(self.post_environ(path, UnreadableBody(), length))
                    self.assertEqual(status, 413)
        self.assertEqual(StubDataService.calls, [])

    def test_a_body_one_byte_above_64_kb_gets_413(self):
        body = json.dumps(BROWSER_SEARCH)
        body = body + " " * (64 * 1024 + 1 - len(body))
        response = self.client.post("/api/query_works", data=body, content_type="application/json")
        self.assertEqual(response.status_code, 413)

    def test_a_body_of_exactly_64_kb_is_answered(self):
        body = json.dumps(BROWSER_SEARCH)
        body = body + " " * (64 * 1024 - len(body))
        self.assertEqual(len(body.encode()), 64 * 1024)
        response = self.client.post("/api/query_works", data=body, content_type="application/json")
        self.assertEqual(response.status_code, 200)

    def test_a_body_that_is_not_a_json_object_gets_400(self):
        for data in ["[1, 2]", "[]", "12", '"tyger"', "null", "true", "{not json", ""]:
            for path in SEARCH_PATHS:
                with self.subTest(data=data, path=path):
                    response = self.client.post(path, data=data, content_type="application/json")
                    self.assertEqual(response.status_code, 400)
        self.assertEqual(StubDataService.calls, [])

    def test_a_body_that_is_not_labelled_json_is_refused(self):
        # Werkzeug 2.1 get_json returns None for it (400 here); Werkzeug 2.3 and later answer 415 themselves.
        response = self.client.post("/api/query_works", data=json.dumps(BROWSER_SEARCH),
                                    content_type="text/plain")
        self.assertIn(response.status_code, (400, 415))

    def test_an_empty_object_is_answered_as_before(self):
        for path in SEARCH_PATHS:
            with self.subTest(path=path):
                self.assertEqual(self.post_json(path, {}).status_code, 200)

    def test_lists_without_ids_are_unchanged(self):
        for path, name in [("/api/object/", "get_objects"), ("/api/copy/", "get_copies"),
                           ("/api/work/", "get_works")]:
            with self.subTest(path=path):
                StubDataService.calls = []
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(json.loads(response.get_data()), {"results": []})
                self.assertEqual(StubDataService.calls, [(name, None)])


class SearchResponseTypeTests(AppTestCase):
    """BE-6: the three searches answer the same bytes as before, labelled application/json."""

    def test_same_bytes_labelled_json_with_keys_in_the_given_order(self):
        for path, name in zip(SEARCH_PATHS, ["query_objects", "query_copies", "query_works"]):
            with self.subTest(path=path):
                response = self.post_json(path, BROWSER_SEARCH)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.mimetype, "application/json")
                expected = getattr(StubDataService, name)(dict(BROWSER_SEARCH))
                # What the old code sent: json.dumps of the result, unchanged.
                self.assertEqual(response.get_data(), json.dumps(expected).encode("utf-8"))
                self.assertTrue(response.get_data().startswith(b'{"title": [], "tag": '))

    def test_non_ascii_results_are_sent_as_before(self):
        result = {"z": "Thél", "a": ["日本"]}

        class NonAsciiService(StubDataService):
            @classmethod
            def query_works(cls, cfg):
                return result

        app.config["BLAKE_DATA_SERVICE"] = NonAsciiService
        response = self.post_json("/api/query_works", BROWSER_SEARCH)
        self.assertEqual(response.mimetype, "application/json")
        self.assertEqual(response.get_data(), json.dumps(result).encode("utf-8"))


class DebugSettingHttpTests(unittest.TestCase):
    """BE-5 / PY-4: the app that wsgi.py loads from run.py has debugging off unless config.debug says so."""

    def test_debug_follows_config_debug_and_is_off_without_it(self):
        self.assertEqual(app.debug, bool(getattr(config, "debug", False)))
        if not hasattr(config, "debug"):
            self.assertFalse(app.debug)
            self.assertFalse(app.config["DEBUG"])

    def test_the_rest_of_the_start_up_settings_are_unchanged(self):
        self.assertEqual(app.config["SECRET_KEY"], config.app_secret_key)
        self.assertEqual(app.config["SQLALCHEMY_DATABASE_URI"], config.db_connection_string)
        self.assertIs(app.config["SQLALCHEMY_TRACK_MODIFICATIONS"], False)


if __name__ == "__main__":
    unittest.main()
