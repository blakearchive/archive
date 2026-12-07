"""
Tests for blakearchive/xml_safety.py and blakearchive/check_xml_safety.py (findings BE-4, PY-2).

They need only lxml and load the modules from their files (importing the package blakearchive needs Flask).
Every parser in them is given its options explicitly, except where today's default parser is the point of the
comparison, so they hold for lxml 4.9.1 and 6.x alike.

Run from the top folder: python3 -m unittest test.test_xml_safety
"""
import contextlib
import importlib.util
import io
import os
import shutil
import sys
import tempfile
import unittest

from lxml import etree

HERE = os.path.dirname(os.path.abspath(__file__))
PACKAGE = os.path.join(os.path.dirname(HERE), "blakearchive")


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(PACKAGE, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


xml_safety = load_module("xml_safety", "xml_safety.py")
# check_xml_safety.py does "import xml_safety", as it does when run from the blakearchive folder.
sys.modules.setdefault("xml_safety", xml_safety)
check_xml_safety = load_module("check_xml_safety_under_test", "check_xml_safety.py")

SECRET = "SECRET-SERVER-FILE-CONTENT"

ORDINARY_DOCUMENTS = {
    "plain.xml": '<bad id="songsie.b"><objdesc>The <i>Tyger</i></objdesc></bad>',
    "declaration.xml": '<?xml version="1.0" encoding="UTF-8"?>\n<bad id="x"><t>café</t></bad>',
    "namespaces.xml": ('<bad xmlns="http://example.org/default" xmlns:tei="http://example.org/tei">'
                       '<tei:l n="1">Tyger <tei:hi rend="b">Tyger</tei:hi></tei:l><x a="1"/></bad>'),
    "comments.xml": ('<!-- before the root --><bad><!-- inside --><t>text<!-- in text -->tail</t></bad>'
                     '<!-- after the root -->'),
    "instructions.xml": ('<?xml-stylesheet type="text/xsl" href="bad.xsl"?><bad><?editor note?>'
                         '<t>x</t></bad>'),
    "character_references.xml": '<bad><t>a&#8212;b &#x2014; &#169; &#xE9;</t><u v="&#8212;"/></bad>',
    "builtin_entities.xml": ('<bad a="&quot;&apos;&lt;&gt;&amp;"><t>&amp; &lt;tag&gt; &quot;q&quot; '
                             '&apos;a&apos;</t></bad>'),
    "cdata.xml": "<bad><t><![CDATA[<not a tag> & such]]></t></bad>",
    "doctype_without_entities.xml": '<!DOCTYPE bad SYSTEM "blake.dtd"><bad><t>x</t></bad>',
    "doctype_internal_elements.xml": '<!DOCTYPE bad [<!ELEMENT bad ANY>]><bad><t>x</t></bad>',
    "whitespace.xml": '<bad>\n  <t xml:space="preserve">  a  </t>\n\t<u/>\n</bad>\n',
    "unicode.xml": '<bad><t>Αθηνά 日本 שלום</t></bad>',
}


def c14n(tree):
    return etree.tostring(tree, method="c14n")


class TemporaryFolderTestCase(unittest.TestCase):

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.secret_path = self.write("secret.txt", SECRET)

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def write(self, name, text):
        path = os.path.join(self.tmp, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        return path


class ExternalEntityTests(TemporaryFolderTestCase):
    """A planted file reference neither yields the file's content nor passes silently."""

    def attack_documents(self):
        secret_url = "file://" + self.secret_path
        self.write("defines_entity.dtd", '<!ENTITY inner SYSTEM "%s">' % secret_url)
        return {
            "absolute.xml": '<!DOCTYPE bad [<!ENTITY e SYSTEM "%s">]><bad><t>&e;</t></bad>' % secret_url,
            "plain_path.xml": '<!DOCTYPE bad [<!ENTITY e SYSTEM "%s">]><bad><t>&e;</t></bad>' % self.secret_path,
            "relative.xml": '<!DOCTYPE bad [<!ENTITY e SYSTEM "secret.txt">]><bad><t>&e;</t></bad>',
            "public.xml": ('<!DOCTYPE bad [<!ENTITY e PUBLIC "-//X//Y//EN" "%s">]><bad><t>&e;</t></bad>'
                           % secret_url),
            "deep.xml": ('<!DOCTYPE bad [<!ENTITY e SYSTEM "%s">]><bad><a><b><c>x &e; y</c></b></a></bad>'
                         % secret_url),
            "tail.xml": '<!DOCTYPE bad [<!ENTITY e SYSTEM "%s">]><bad><a/>&e;</bad>' % secret_url,
            "two.xml": ('<!DOCTYPE bad [<!ENTITY e SYSTEM "%s"><!ENTITY f SYSTEM "%s">]><bad>&e;&f;</bad>'
                        % (secret_url, secret_url)),
            "parameter_entity.xml": ('<!DOCTYPE bad [<!ENTITY %% p SYSTEM "%s"> %%p;]><bad><t>&inner;</t></bad>'
                                     % "defines_entity.dtd"),
            "external_dtd.xml": '<!DOCTYPE bad SYSTEM "defines_entity.dtd"><bad><t>&inner;</t></bad>',
            "subfolder/relative_up.xml": ('<!DOCTYPE bad [<!ENTITY e SYSTEM "../secret.txt">]>'
                                          '<bad><t>&e;</t></bad>'),
        }

    def test_the_attack_is_real_with_entity_expansion_on(self):
        # lxml 4.9.1's default parser has resolve_entities=True: this is what import.py did before.
        path = self.write("absolute.xml", self.attack_documents()["absolute.xml"])
        tree = etree.parse(path, etree.XMLParser(resolve_entities=True, no_network=True))
        self.assertIn(SECRET, etree.tostring(tree, encoding="unicode"))

    # libxml2 2.9 (under lxml 4.9.1 on the servers) refuses this document itself: it does not load the parameter
    # entity, so "inner" is undeclared, which that version reports as a syntax error. libxml2 2.14 passes the
    # reference on and parse_editors_xml refuses it. Either way the import stops and the file is not read.
    OLD_LIBXML2_REFUSES_ITSELF = {"parameter_entity.xml"}

    def test_external_entities_raise_and_never_yield_the_file(self):
        for name, text in self.attack_documents().items():
            path = self.write(name, text)
            with self.subTest(name=name):
                refusals = (xml_safety.UnexpandedEntityError,)
                if name in self.OLD_LIBXML2_REFUSES_ITSELF:
                    refusals += (etree.XMLSyntaxError,)
                with self.assertRaises(refusals) as caught:
                    xml_safety.parse_editors_xml(path)
                if isinstance(caught.exception, xml_safety.UnexpandedEntityError):
                    self.assertIn(path, str(caught.exception))
                else:
                    # libxml2 2.9's own refusal: "Entity 'inner' not defined". Any other syntax error is a fault.
                    self.assertIn("inner", str(caught.exception))
                self.assertNotIn(SECRET, str(caught.exception))
                try:
                    tree = etree.parse(path, xml_safety.safe_parser())
                except etree.XMLSyntaxError as error:
                    self.assertIn(name, self.OLD_LIBXML2_REFUSES_ITSELF)
                    self.assertIn("inner", str(error))
                    self.assertNotIn(SECRET, str(error))
                else:
                    self.assertNotIn(SECRET, etree.tostring(tree, encoding="unicode"))

    def test_a_file_object_is_named_in_the_error(self):
        path = self.write("absolute.xml", self.attack_documents()["absolute.xml"])
        with open(path, "rb") as f:
            with self.assertRaises(xml_safety.UnexpandedEntityError) as caught:
                xml_safety.parse_editors_xml(f)
        self.assertIn(path, str(caught.exception))

    def test_an_external_entity_in_an_attribute_is_refused(self):
        path = self.write("attribute.xml", '<!DOCTYPE bad [<!ENTITY e SYSTEM "file://%s">]><bad a="&e;"/>'
                          % self.secret_path)
        with self.assertRaises(Exception) as caught:
            xml_safety.parse_editors_xml(path)
        self.assertNotIn(SECRET, str(caught.exception))


class InternalEntityTests(TemporaryFolderTestCase):
    """A harmless internal entity is not expanded either, and the file fails with a clear error."""

    def test_an_internal_entity_in_text_raises_naming_file_and_entity(self):
        path = self.write("internal.xml", '<!DOCTYPE bad [<!ENTITY blake "William Blake">]><bad><t>&blake;</t></bad>')
        with self.assertRaises(xml_safety.UnexpandedEntityError) as caught:
            xml_safety.parse_editors_xml(path)
        self.assertIn(path, str(caught.exception))
        self.assertIn("blake", str(caught.exception))

    def test_an_internal_entity_in_an_attribute_raises(self):
        path = self.write("attribute.xml", '<!DOCTYPE bad [<!ENTITY blake "William Blake">]><bad a="&blake;"/>')
        with self.assertRaises(xml_safety.UnexpandedEntityError) as caught:
            xml_safety.parse_editors_xml(path)
        self.assertIn(path, str(caught.exception))

    def test_nested_entities_raise_without_being_expanded(self):
        laughs = "".join('<!ENTITY l%d "&l%d;&l%d;&l%d;&l%d;">' % (i, i - 1, i - 1, i - 1, i - 1)
                         for i in range(1, 12))
        path = self.write("laughs.xml", '<!DOCTYPE bad [<!ENTITY l0 "ha">%s]><bad>&l11;</bad>' % laughs)
        # Newer libxml2 (2.14 with lxml 6.1) refuses the amplification while parsing; older ones leave the
        # reference unexpanded, which parse_editors_xml refuses.
        with self.assertRaises((xml_safety.UnexpandedEntityError, etree.XMLSyntaxError)):
            xml_safety.parse_editors_xml(path)

    def test_the_error_is_not_a_value_error(self):
        # The importers catch ValueError per file and go on; this error should stop the import.
        self.assertFalse(issubclass(xml_safety.UnexpandedEntityError, ValueError))


class OrdinaryDocumentTests(TemporaryFolderTestCase):
    """Ordinary documents give exactly the tree that lxml's default parser gives."""

    def test_same_tree_as_the_default_parser(self):
        for name, text in ORDINARY_DOCUMENTS.items():
            path = self.write(name, text)
            with self.subTest(name=name):
                safe = xml_safety.parse_editors_xml(path)
                self.assertEqual(c14n(safe), c14n(etree.parse(path)))
                self.assertEqual(etree.tostring(safe), etree.tostring(etree.parse(path)))
                with open(path, "rb") as f:
                    self.assertEqual(c14n(xml_safety.parse_editors_xml(f)), c14n(etree.parse(path)))

    def test_references_and_built_in_entities_are_replaced(self):
        path = self.write("refs.xml", ORDINARY_DOCUMENTS["character_references.xml"])
        root = xml_safety.parse_editors_xml(path).getroot()
        self.assertEqual(root.find("t").text, "a—b — © é")
        self.assertEqual(root.find("u").get("v"), "—")
        path = self.write("builtin.xml", ORDINARY_DOCUMENTS["builtin_entities.xml"])
        root = xml_safety.parse_editors_xml(path).getroot()
        self.assertEqual(root.get("a"), "\"'<>&")
        self.assertEqual(root.find("t").text, "& <tag> \"q\" 'a'")

    def test_comments_and_instructions_are_kept(self):
        tree = xml_safety.parse_editors_xml(self.write("c.xml", ORDINARY_DOCUMENTS["comments.xml"]))
        self.assertEqual(c14n(tree).count(b"<!--"), 4)
        tree = xml_safety.parse_editors_xml(self.write("p.xml", ORDINARY_DOCUMENTS["instructions.xml"]))
        self.assertEqual(c14n(tree).count(b"<?"), 2)

    def test_the_result_is_an_element_tree_like_etree_parse(self):
        tree = xml_safety.parse_editors_xml(self.write("plain.xml", ORDINARY_DOCUMENTS["plain.xml"]))
        self.assertEqual(tree.getroot().tag, "bad")
        self.assertEqual(tree.getroot().get("id"), "songsie.b")

    def test_a_document_that_is_not_well_formed_still_raises_a_syntax_error(self):
        with self.assertRaises(etree.XMLSyntaxError):
            xml_safety.parse_editors_xml(self.write("broken.xml", "<bad><t></bad>"))


class CheckScriptTests(TemporaryFolderTestCase):

    def run_script(self, folder):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            status = check_xml_safety.main(["check_xml_safety.py", folder])
        return status, output.getvalue().splitlines()

    def snapshot(self):
        found = []
        for directory, _, files in os.walk(self.tmp):
            for name in files:
                path = os.path.join(directory, name)
                found.append((path, os.path.getmtime(path), os.path.getsize(path)))
        return sorted(found)

    def test_ordinary_documents_give_no_difference(self):
        for name, text in ORDINARY_DOCUMENTS.items():
            self.write(os.path.join("data", "works", name), text)
        self.write(os.path.join("data", "notes.txt"), "not xml")
        status, lines = self.run_script(os.path.join(self.tmp, "data"))
        self.assertEqual(status, 0)
        self.assertEqual(lines, ["files: %d" % len(ORDINARY_DOCUMENTS), "differ: 0", "fail: 0"])

    def test_entities_and_broken_files_are_listed_without_content(self):
        self.write("data/a.xml", ORDINARY_DOCUMENTS["plain.xml"])
        self.write("data/b.xml", '<!DOCTYPE bad [<!ENTITY e SYSTEM "file://%s">]><bad>&e;</bad>'
                   % self.secret_path)
        self.write("data/c.xml", '<!DOCTYPE bad [<!ENTITY blake "William Blake">]><bad>&blake;</bad>')
        self.write("data/sub/d.xml", "<bad><t></bad>")
        before = self.snapshot()
        status, lines = self.run_script(os.path.join(self.tmp, "data"))
        self.assertEqual(self.snapshot(), before)
        self.assertEqual(status, 1)
        self.assertEqual(lines[:3], ["files: 4", "differ: 0", "fail: 3"])
        self.assertEqual(len(lines), 6)
        self.assertTrue(lines[3].startswith(os.path.join(self.tmp, "data", "b.xml") + ": "))
        self.assertTrue(lines[4].startswith(os.path.join(self.tmp, "data", "c.xml") + ": "))
        self.assertTrue(lines[5].startswith(os.path.join(self.tmp, "data", "sub", "d.xml") + ": default parser"))
        self.assertNotIn(SECRET, "\n".join(lines))

    def test_only_twenty_problems_are_listed(self):
        for i in range(25):
            self.write("data/broken%02d.xml" % i, "<bad>")
        status, lines = self.run_script(os.path.join(self.tmp, "data"))
        self.assertEqual(lines[:3], ["files: 25", "differ: 0", "fail: 25"])
        self.assertEqual(len(lines), 3 + 20)

    def test_wrong_use(self):
        status, lines = self.run_script(os.path.join(self.tmp, "missing"))
        self.assertEqual(status, 2)


if __name__ == "__main__":
    unittest.main()
