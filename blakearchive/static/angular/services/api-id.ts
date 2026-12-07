/**
 * Ids put into the addresses of the Archive's data (/api/object/<id>, ...).
 *
 * Many ids come from the page's own address (?descId=..., /copy/<id>), so a
 * link can choose them. Put into a data address as they are, an id such as
 * "../../static/x.json" made the page fetch another file of the site and show
 * it as the object. apiId() makes an id one path segment that can only name
 * itself.
 *
 * The Archive's ids are letters, digits, full stops, hyphens and
 * underscores, which encodeURIComponent leaves as they are: their addresses
 * do not change.
 */

/**
 * The id as one segment of a URL path: percent-encoded, so that "/", "\",
 * "?", "#", "%" and spaces are part of the id. An id that is exactly "." or
 * ".." would still be read by the browser as "this folder" or "the folder
 * above", even percent-encoded (%2E), so its full stops are encoded twice:
 * the server then receives the id "%2E" or "%2E%2E", which names nothing.
 */
export function apiId(id: unknown): string {
  const text = String(id);
  if (text === '.' || text === '..') {
    return text.replace(/\./g, '%252E');
  }
  return encodeURIComponent(text);
}

/**
 * A list of ids for the API's comma-separated parameters (?desc_ids=a,b):
 * each id encoded with apiId(), joined by commas. An id holding a comma or
 * another sign reaches the server in its encoded form ("a%2Cb"), so it stays
 * one id that names nothing instead of adding ids to the list.
 */
export function apiIdList(ids: unknown[]): string {
  return ids.map(apiId).join(',');
}
