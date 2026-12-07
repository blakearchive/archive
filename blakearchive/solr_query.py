"""
Checks and escapes the parts of a search request that services.py puts into a Solr query.

services.py builds q as  <field>:(<search words>) AND <date filter><medium filter>  and Solr reads it with its
standard query parser. The search words and the dates come from the visitor's request, so they must not be able
to leave "<field>:(", name another field, start a nested query (_query_:, {!...}), write a range or a regular
expression, or make the parser fail. Everything a search box is meant for stays as it is: words in any language,
quoted phrases, and/or/not, the wildcards * and ?, and the operators + - ! ~ ^ && ||.

No third-party imports, so that the tests can load this file on its own.
"""
import re

# A real search is a few words; the browser application sends what the visitor typed in the search box.
MAX_SEARCH_STRING_LENGTH = 2000


class InvalidSearchRequest(ValueError):
    """A search value that cannot go into a Solr query. api.py answers 400 for it."""


# The characters that are escaped wherever they stand:
#   :    names a field (title:x, _query_:"...")
#   { }  local parameters ({!join ...}) and ranges that exclude their ends
#   [ ]  ranges that include their ends
#   /    starts a regular expression (/.*e.*/)
#   \    Solr's escape character itself
# Matching them all in one pass puts a backslash before each, so a backslash the visitor typed is doubled first
# and can never escape the character after it.
_ALWAYS_ESCAPED = re.compile(r"([\\:{}\[\]/])")

# A date limit given as text: one to four ASCII digits ("\d" would also match other scripts' digits).
_DATE_TEXT = re.compile(r"[0-9]{1,4}")

# What a date limit may look like once it is written into the query: an integer, or a whole-number float as
# Python writes it (1772.0). Anything else, such as 1e+20, is refused.
_DATE_IN_QUERY = re.compile(r"-?[0-9]+(\.0)?")


def _parentheses_balanced(text):
    """
    True when every ")" outside quoted phrases closes a "(" opened before it, and every "(" is closed.

    text has already been through _ALWAYS_ESCAPED, so every backslash in it starts a two-character escape, which
    is skipped. Parentheses inside a quoted phrase are ordinary characters for Solr and are not counted.
    """
    depth = 0
    in_phrase = False
    chars = iter(text)
    for char in chars:
        if char == "\\":
            next(chars, None)
        elif char == '"':
            in_phrase = not in_phrase
        elif in_phrase:
            continue
        elif char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth < 0:
                return False
    return depth == 0


def escape_search_string(search_string):
    """
    Return the visitor's search words with the characters that could leave "<field>:(" escaped.

    Text without : { } [ ] / \\ , with an even number of double quotes and with balanced parentheses comes back
    unchanged. An odd number of double quotes would leave a phrase open to the end of q, so then every quote is
    escaped. Unbalanced parentheses would close "<field>:(" early or leave it open, so then every parenthesis is
    escaped.
    """
    escaped = _ALWAYS_ESCAPED.sub(r"\\\1", search_string)
    if escaped.count('"') % 2:
        escaped = escaped.replace('"', '\\"')
    if not _parentheses_balanced(escaped):
        escaped = escaped.replace("(", "\\(").replace(")", "\\)")
    return escaped


def checked_search_string(value):
    """Return value, the request's searchString, if it is a string of at most MAX_SEARCH_STRING_LENGTH
    characters; otherwise raise InvalidSearchRequest."""
    if not isinstance(value, str):
        raise InvalidSearchRequest("searchString must be a string")
    if len(value) > MAX_SEARCH_STRING_LENGTH:
        raise InvalidSearchRequest("searchString is longer than %d characters" % MAX_SEARCH_STRING_LENGTH)
    return value


def date_limit(value):
    """
    Return the text that goes into a date range for the request's minDate or maxDate.

    Missing (the caller passes "*"), null and "*" mean no limit and give "*". An integer, a whole-number float or
    a string of one to four digits is written as "%s" writes it, as before (1772 -> "1772", 1772.0 -> "1772.0",
    "0800" -> "0800"). Anything else raises InvalidSearchRequest.
    """
    if value is None or value == "*":
        return "*"
    if isinstance(value, bool):
        # True and False are ints to Python; "%s" would write "True" into the range.
        raise InvalidSearchRequest("a date limit must be a year")
    if isinstance(value, str):
        if _DATE_TEXT.fullmatch(value):
            return value
        raise InvalidSearchRequest("a date limit must be a year")
    if isinstance(value, int) or (isinstance(value, float) and value.is_integer()):
        try:
            text = "%s" % value
        except ValueError:
            # Python 3.11 and later refuse to write integers of more than 4300 digits.
            raise InvalidSearchRequest("a date limit must be a year")
        if _DATE_IN_QUERY.fullmatch(text):
            return text
    raise InvalidSearchRequest("a date limit must be a year")
