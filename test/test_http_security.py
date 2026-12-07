"""
HTTP tests for the security fixes in run.py and api.py (findings BE-1, BE-2, BE-3, BE-5, BE-6).

They need Flask and the application's other libraries and a blakearchive/config.py (dummy values will do), but
touch neither Postgres nor Solr: the data service is replaced by StubDataService, and the file folders
(config.local_image_path, config.local_data_path) point at a temporary folder that the tests fill.
Written for Flask 2.1.2 / Werkzeug 2.1.2; meant to keep passing on newer Flask.

Run from the top folder: python -m unittest test.test_http_security
"""
import functools
import importlib
import importlib.metadata as importlib_metadata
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
        for data in ["[1, 2]", "[]", "12", '"tyger"', "null", "true", "{not json"]:
            for path in SEARCH_PATHS:
                with self.subTest(data=data, path=path):
                    response = self.client.post(path, data=data, content_type="application/json")
                    self.assertEqual(response.status_code, 400)
        self.assertEqual(StubDataService.calls, [])

    def test_an_empty_body_gets_400(self):
        # A hand-made environ with Content-Length: 0. Werkzeug 2.1's test client sends no Content-Length at all
        # for empty data, which is the 411 case above.
        for path in SEARCH_PATHS:
            with self.subTest(path=path):
                status, _ = self.call_wsgi(self.post_environ(path, io.BytesIO(b""), 0))
                self.assertEqual(status, 400)
        self.assertEqual(StubDataService.calls, [])

    def test_a_body_that_is_not_labelled_json_is_refused(self):
        # Werkzeug 2.1 answers 400 itself (get_json raises BadRequest); Werkzeug 2.3 and later answer 415.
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


SECRET = b"SECRET-OUTSIDE-THE-FOLDER"

# Files the tests create under the temporary folder: path -> content.
FILES = {
    "topsecret.txt": SECRET,
    "root/images/a.jpg": b"image a",
    "root/images/not-in-exhibits.txt": SECRET,
    "root/images/sub/1/b.png": b"image b",
    "root/images/exhibits/e1/c.jpg": b"image c",
    "root/images/previews/p.jpg": b"image p",
    "root/images/previews/p1/d.jpg": b"image d",
    "root/data/works/x.xml": b"<bad id='x'/>",
    "root/data/not-in-works.txt": SECRET,
    "root/data/exhibits/e1/e1.exhibit.html": b"<p>Exhibit \xe2\x80\x94 one</p>",
    "root/data/exhibits/e2/e2.exhibit.html/inside.txt": b"a folder named like the exhibit file",
}

HEADERS = ["Content-Type", "Content-Length", "ETag", "Last-Modified", "Cache-Control", "Content-Disposition"]


class FileServingTests(AppTestCase):
    """BE-3: the file routes serve through send_from_directory / safe_join; working addresses answer as before."""

    def setUp(self):
        super().setUp()
        self.tmp = tempfile.mkdtemp()
        for name, content in FILES.items():
            path = os.path.join(self.tmp, name)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as f:
                f.write(content)
        # As on the servers: absolute folders ending in a slash.
        config.local_image_path = os.path.join(self.tmp, "root", "images") + "/"
        config.local_data_path = os.path.join(self.tmp, "root", "data") + "/"

    def tearDown(self):
        shutil.rmtree(self.tmp)
        super().tearDown()

    def old_answer(self, url, path):
        """What the old route answered for url: send_file on the path it built as text."""
        with app.test_request_context(url):
            response = run.send_file(path)
            headers = {name: response.headers.get(name) for name in HEADERS}
            response.close()
        return headers

    def view(self, url, function, *args):
        """Call a view function directly (no URL normalisation by the test client) and return its response."""
        with app.test_request_context(url):
            return app.make_response(function(*args))

    def working_addresses(self):
        p, d = config.local_image_path, config.local_data_path
        return [
            ("/images/a.jpg", p + "a.jpg", b"image a"),
            ("/images/sub/1/b.png", p + "/" + "sub" + "/" + "1" + "/" + "b.png", b"image b"),
            ("/images/exhibits/e1/c.jpg", p + "exhibits/" + "e1" + "/" + "c.jpg", b"image c"),
            ("/images/previews/p.jpg", p + "previews/" + "p.jpg", b"image p"),
            ("/images/previews/p1/d.jpg", p + "previews/" + "p1" + "/" + "d.jpg", b"image d"),
            ("/icon/272-cross.png", "static/img/global/" + "272-cross.png", None),
            ("/bad/x.xml", d + "works/" + "x.xml", b"<bad id='x'/>"),
        ]

    def test_working_addresses_answer_as_before(self):
        for url, old_path, content in self.working_addresses():
            with self.subTest(url=url):
                old = self.old_answer(url, old_path)
                response = self.client.get(url)
                self.assertEqual(response.status_code, 200)
                self.assertEqual({name: response.headers.get(name) for name in HEADERS}, old)
                self.assertIsNotNone(old["ETag"])
                if content is not None:
                    self.assertEqual(response.get_data(), content)
                response.close()

    def test_a_browsers_cached_copy_stays_valid(self):
        for url, old_path, _ in self.working_addresses():
            with self.subTest(url=url):
                etag = self.old_answer(url, old_path)["ETag"]
                response = self.client.get(url, headers={"If-None-Match": etag})
                self.assertEqual(response.status_code, 304)
                response.close()

    def test_the_old_code_let_a_url_part_climb_out(self):
        # Shows what the new routes prevent: the old text join reached a file outside the image folder.
        old_path = config.local_image_path + "/" + ".." + "/" + ".." + "/" + "topsecret.txt"
        with app.test_request_context("/"):
            response = run.send_file(old_path)
            response.direct_passthrough = False
            self.assertEqual(response.get_data(), SECRET)
            response.close()

    def test_url_parts_cannot_climb_out_of_their_folder(self):
        secret_path = os.path.join(self.tmp, "topsecret.txt")
        cases = [
            (run.get_image, ".."), (run.get_image, "."), (run.get_image, secret_path),
            (run.get_image_files, "..", "..", "topsecret.txt"),
            (run.get_image_files, "sub", "..", "../topsecret.txt"),
            (run.get_image_files, "/" + self.tmp.strip("/"), "x", "topsecret.txt"),
            (run.get_exhibit_image, "..", "not-in-exhibits.txt"),
            (run.get_exhibit_image, "..", ".."),
            (functools.partial(run.get_seadragon_image, image=".."),),
            (run.get_preview_image, "..", "not-in-exhibits.txt"),
            (run.get_preview_image, "..", "../../topsecret.txt"),
            (run.get_icon, ".."), (run.get_icon, "../../run.py"), (run.get_icon, "../../__init__.py"),
            (run.get_bad_file, ".."), (run.get_bad_file, "../not-in-works.txt"), (run.get_bad_file, secret_path),
        ]
        for function, *args in cases:
            with self.subTest(view=getattr(function, "__name__", repr(function)), args=args):
                response = self.view("/", function, *args)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.get_data(), b"Not Found")
                self.assertNotIn(SECRET, response.get_data())

    def test_dot_dot_addresses_do_not_serve_outside_files(self):
        # The test client may or may not remove '..' from the URL, so only the content is checked here; the
        # 404 of the views themselves is checked above.
        for url in ["/images/../../topsecret.txt", "/images/sub/../../../topsecret.txt",
                    "/images/exhibits/../not-in-exhibits.txt", "/images/previews/../not-in-exhibits.txt",
                    "/images/%2e%2e/%2e%2e/topsecret.txt", "/bad/../not-in-works.txt", "/bad/%2e%2e",
                    "/icon/%2e%2e", "/api/exhibit-html/%2e%2e"]:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertNotIn(SECRET, response.get_data())
                response.close()

    def test_an_empty_folder_setting_gives_404(self):
        config.local_image_path = ""
        config.local_data_path = ""
        for url in ["/images/__init__.py", "/images/api.py", "/images/config.py",
                    "/images/previews/__init__.py", "/bad/__init__.py", "/api/exhibit-html/e1"]:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.get_data(), b"Not Found")
        response = self.view("/", run.get_image, "__init__.py")
        self.assertEqual(response.status_code, 404)

    def test_an_empty_data_path_does_not_read_from_the_working_folder(self):
        config.local_data_path = ""
        cwd = os.getcwd()
        os.chdir(os.path.join(self.tmp, "root", "data"))
        try:
            response = self.client.get("/api/exhibit-html/e1")
        finally:
            os.chdir(cwd)
        self.assertEqual(response.status_code, 404)

    def test_missing_files_folders_and_long_names_give_404(self):
        long_name = "x" * 300 + ".jpg"
        for url in ["/images/missing.jpg", "/images/sub", "/images/sub/1/missing.png", "/images/sub/1/2",
                    "/images/exhibits/e1/missing.jpg", "/images/previews/p1",
                    "/images/previews/missing.jpg", "/images/" + long_name, "/images/sub/1/" + long_name,
                    "/icon/missing.png", "/icon/" + long_name, "/bad/missing.xml", "/bad/" + long_name,
                    "/api/exhibit-html/missing", "/api/exhibit-html/e2", "/api/exhibit-html/" + "x" * 300]:
            with self.subTest(url=url[:60]):
                response = self.client.get(url)
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.get_data(), b"Not Found")

    def test_a_null_byte_gives_404(self):
        for function, *args in [(run.get_image, "a\x00.jpg"), (run.get_bad_file, "x\x00.xml"),
                                (api_module.get_exhibit_html, "e\x001")]:
            with self.subTest(view=function.__name__):
                self.assertEqual(self.view("/", function, *args).status_code, 404)

    def test_exhibit_html_answers_as_before(self):
        response = self.client.get("/api/exhibit-html/e1")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Content-Type"], "text/html; charset=utf-8")
        self.assertEqual(response.get_data(), FILES["root/data/exhibits/e1/e1.exhibit.html"])

    def test_exhibit_html_cannot_climb_out(self):
        with open(os.path.join(self.tmp, "root", "data", "...exhibit.html"), "wb") as f:
            f.write(SECRET)
        for exhibit_id in ["..", ".", "/" + self.tmp.strip("/")]:
            with self.subTest(exhibit_id=exhibit_id):
                response = self.view("/", api_module.get_exhibit_html, exhibit_id)
                self.assertEqual(response.status_code, 404)
                self.assertNotIn(SECRET, response.get_data())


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


class JsonFormatTests(AppTestCase):
    """With debugging off, the answers built with jsonify keep the indented form they had with debugging on."""

    def test_answers_built_with_jsonify_are_indented_as_before(self):
        value = {"b": "Thél", "a": [1, 2], "c": {"d": None}}

        class Row(object):
            to_dict = value

        class OneRowService(StubDataService):
            @classmethod
            def get_objects(cls, ids=None):
                return [Row()]

        app.config["BLAKE_DATA_SERVICE"] = OneRowService
        # Debugging off whatever this machine's config.py says: with it on, Flask 2.1 indents by itself and the
        # test would pass without the setting it is about.
        self.addCleanup(app.config.__setitem__, "DEBUG", app.config["DEBUG"])
        app.config["DEBUG"] = False
        response = self.client.get("/api/object/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "application/json")
        data = response.get_data()
        self.assertEqual(json.loads(data), {"results": [value]})
        self.assertTrue(
            data.startswith(b'{\n  "results": [\n    {\n      "a": [\n        1,'),
            "the JSON is no longer indented; Flask 2.3 and later ignore JSONIFY_PRETTYPRINT_REGULAR, so there "
            "run.py must set app.json.compact = False")
        # Flask 2.2 and later end a line with "," where Flask 2.1 wrote ", ", so the exact bytes are compared
        # on Flask 2.1 only.
        if tuple(int(n) for n in importlib_metadata.version("flask").split(".")[:2]) < (2, 2):
            # Flask 2.1 with debugging on: indent 2, keys sorted, ", " and ": " as separators, a final newline.
            self.assertEqual(data, (json.dumps({"results": [value]}, indent=2, separators=(", ", ": "),
                                               sort_keys=True) + "\n").encode("utf-8"))


if __name__ == "__main__":
    unittest.main()
