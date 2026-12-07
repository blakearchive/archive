from flask import send_file, send_from_directory
from werkzeug.exceptions import NotFound
from blakearchive import app, models, services, config
# from test.mock import MockBlakeDataService

# Configuration for local test runs belongs here
# The servers load this module through wsgi.py, so debugging stays off unless config.py sets debug = True;
# "python run.py" turns it on below.
app.config["DEBUG"] = bool(getattr(config, "debug", False))
# Debugging used to be on on the servers, and with it Flask 2.1's jsonify indents its JSON. This keeps the API's
# answers byte for byte as they were. Flask 2.3 and later ignore this setting: there app.json.compact = False
# asks for indented JSON, which differs from Flask 2.1's in one way: no blank between a comma and the line break.
app.config["JSONIFY_PRETTYPRINT_REGULAR"] = True
app.config["SECRET_KEY"] = config.app_secret_key
app.config["SQLALCHEMY_DATABASE_URI"] = config.db_connection_string
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config["BLAKE_DATA_SERVICE"] = services.BlakeDataService
# The database object must initialize the app in order to be able to perform queries
models.db.init_app(app)


@app.errorhandler(FileNotFoundError)
def file_not_found(error):
    """send_file raises FileNotFoundError for a missing image/icon/data file; answer 404, not 500."""
    return "Not Found", 404


def send_from_folder(folder, path, subfolder=""):
    """
    Send the file path (URL parts joined with '/') from folder + subfolder; answer 404 like file_not_found.

    send_from_directory refuses a path that would leave folder + subfolder ('..', an absolute path) whatever the
    web server in front lets through, and answers 404 for a missing file, a folder or a name too long for the
    file system, where send_file raised an error (500). An empty folder (the value in config.py.example) would
    make Flask look in the package folder blakearchive/, where config.py is, so it gives 404 as well.
    folder and subfolder are joined as text, as before, so the file's path, and with it the ETag that send_file
    derives from the path, stays the same. etag=True because Flask 2.1's send_from_directory sends no ETag
    unless asked, while send_file sent one.
    """
    if not folder:
        return file_not_found(None)
    try:
        return send_from_directory(folder + subfolder, path, etag=True)
    except NotFound:
        return file_not_found(None)


@app.route('/images/<image>')
def get_image(image=None):
    return send_from_folder(config.local_image_path, image)


@app.route('/images/<imageFiles>/<number>/<image>')
def get_image_files(imageFiles=None, number=None, image=None):
    return send_from_folder(config.local_image_path, imageFiles+'/'+number+'/' + image, '/')


@app.route('/images/exhibits/<exhibitId>/<image>')
def get_exhibit_image(exhibitId=None, image=None):
    return send_from_folder(config.local_image_path, exhibitId+'/' + image, 'exhibits/')


@app.route('/images/previews/<image>')
def get_seadragon_image(previewId=None, image=None):
    return send_from_folder(config.local_image_path, image, 'previews/')


@app.route('/images/previews/<previewId>/<image>')
def get_preview_image(previewId=None, image=None):
    return send_from_folder(config.local_image_path, previewId+'/' + image, 'previews/')


@app.route('/lightbox')
def get_lightbox(path=None):
    return send_file("static/html/lightbox.html")


@app.route('/cropper/<path>')
def get_cropper(path=None):
    return send_file("static/html/lightbox.html")


@app.route('/icon/<icon>')
def get_icon(icon=None):
    return send_from_folder("static/img/global/", icon)


@app.route('/bad/<bad>')
def get_bad_file(bad=None):
    return send_from_folder(config.local_data_path, bad, "works/")


@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def catch_all(path):
    """
    This catch all path is used for testing purposes.  In production this should be handled by the web server.
    """
    return send_file("static/html/main.html")


if __name__ == "__main__":
    app.run(port=8002, debug=True)
