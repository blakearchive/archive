"""
Parses the editors' XML files for the import scripts without expanding entities.

lxml's default parser before 5.0 (the servers have 4.9.1) expands external entities: a file declaring
<!ENTITY e SYSTEM "file:///.../config.py"> and using &e; would have config.py copied into the published text.
The parser here expands no entity, loads no DTD and fetches nothing from the network, whatever lxml's version.

An entity it does not expand would stay in the tree as a reference, and its text would be lost without a word.
So a file that uses an entity, or declares one in its DOCTYPE, is refused with an error naming the file.

Only lxml is imported, so the tests can load this file on its own. import.py imports it as "import xml_safety",
like its other neighbours.
"""
from lxml import etree


class UnexpandedEntityError(Exception):
    """An editor's XML file uses or declares an entity, which the import does not expand.

    Not a ValueError: the importers catch ValueError per file, log it and go on, and this should stop the import
    as a file that is not well-formed does."""


def safe_parser():
    """An lxml parser that expands no entity, loads no DTD and does not use the network."""
    return etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False)


def parse_editors_xml(source):
    """
    Parse source, a file name or a file object, as etree.parse does, but with safe_parser().

    Raise UnexpandedEntityError if the document uses an entity (other than the five built-in ones and character
    references such as &#8212;, which are always replaced) or declares one in its internal DTD subset; an
    entity in an attribute value leaves no node in the tree, so the declaration is what shows it.
    """
    tree = etree.parse(source, safe_parser())
    name = getattr(source, "name", source)
    for entity in tree.getroot().iter(etree.Entity):
        raise UnexpandedEntityError(
            "%s uses the entity %s, which the import does not expand; replace it with its text "
            "or a character reference" % (name, entity.text))
    dtd = tree.docinfo.internalDTD
    if dtd is not None:
        for declaration in dtd.iterentities():
            raise UnexpandedEntityError(
                "%s declares the entity %s, which the import does not expand; replace its uses with its text "
                "or a character reference" % (name, declaration.name))
    return tree
