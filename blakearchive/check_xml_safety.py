"""
Checks that xml_safety.parse_editors_xml reads the editors' XML files as the import did before.

    python check_xml_safety.py <folder>

Every *.xml file under <folder> is parsed once with lxml's default parser (what import.py used before) and once
with xml_safety.parse_editors_xml, and the canonical (c14n) forms of the two trees are compared. Prints the
number of files, how many give different trees, how many fail to parse with either parser, and the first twenty
of those with the reason. Only file names and lxml's error messages are printed, never file content.
Reads only; writes nothing. Exit status 0 when every file gives the same tree, 1 otherwise, 2 for wrong use.
"""
import os
import sys

from lxml import etree

import xml_safety

SHOWN = 20


def xml_files(folder):
    for directory, subdirectories, files in os.walk(folder):
        subdirectories.sort()
        for name in sorted(files):
            if name.endswith(".xml"):
                yield os.path.join(directory, name)


def one_line(error):
    return " ".join(str(error).split())


def compare(path):
    """Return None when both parsers give the same tree; otherwise ("differ" or "fail", reason)."""
    try:
        default = etree.tostring(etree.parse(path), method="c14n")
    except Exception as error:
        return "fail", "default parser: %s: %s" % (type(error).__name__, one_line(error))
    try:
        safe = etree.tostring(xml_safety.parse_editors_xml(path), method="c14n")
    except Exception as error:
        return "fail", "parse_editors_xml: %s: %s" % (type(error).__name__, one_line(error))
    if default != safe:
        return "differ", "the trees differ"
    return None


def main(argv):
    if len(argv) != 2 or not os.path.isdir(argv[1]):
        print("usage: python check_xml_safety.py <folder>")
        return 2
    count = 0
    counts = {"differ": 0, "fail": 0}
    problems = []
    for path in xml_files(argv[1]):
        count += 1
        result = compare(path)
        if result is not None:
            kind, reason = result
            counts[kind] += 1
            if len(problems) < SHOWN:
                problems.append("%s: %s" % (path, reason))
    print("files: %d" % count)
    print("differ: %d" % counts["differ"])
    print("fail: %d" % counts["fail"])
    for problem in problems:
        print(problem)
    return 0 if not problems else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
