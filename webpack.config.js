const path = require('path');
const webpack = require('webpack');
const { AngularWebpackPlugin } = require('@ngtools/webpack');

// `npm run build` makes the bundle the sites serve, in webpack's production mode: minified,
// and without the parts of Angular that only help while developing. `npm run build-dev` and
// `npm run build-watch` make the readable, unminified bundle (webpack's development mode),
// which is what every build was before.
module.exports = (env, argv) => {
    const production = (argv && argv.mode) !== 'development';

    return {
        mode: production ? 'production' : 'development',
        entry: './blakearchive/static/main.ts',
        output: {
            filename: 'bundle.js',
            path: path.resolve(__dirname, 'blakearchive/static/build'),
            clean: true,
            // The source map names each module after its path inside this folder. webpack
            // names the few requests it leaves out of the bundle (see the fabric rule
            // below) after the folder's full path on the build machine; this takes that
            // path out again, so that the public map does not show where the site is
            // installed.
            devtoolModuleFilenameTemplate: info =>
                'webpack://' + info.namespace + '/' + info.resourcePath.split(__dirname).join('.')
        },
        resolve: {
            extensions: ['.ts', '.js']
        },
        module: {
            rules: [
                {
                    // Compile the application with the Angular compiler (AOT): component
                    // templates and constructor injection are compiled at build time. Plain
                    // ts-loader leaves both for a runtime compiler the bundle does not ship.
                    test: /\.ts$/,
                    loader: '@ngtools/webpack',
                    exclude: /node_modules/
                },
                {
                    // Angular's own npm packages are published "partially compiled". The linker
                    // finishes compiling them at build time; without it the browser stops with
                    // "needs to be compiled using the JIT compiler, but '@angular/compiler' is
                    // not available".
                    test: /\.[cm]?js$/,
                    include: /node_modules[\\/]@angular[\\/]/,
                    use: [{
                        loader: 'babel-loader',
                        options: {
                            babelrc: false,
                            configFile: false,
                            compact: false,
                            cacheDirectory: true,
                            plugins: ['@angular/compiler-cli/linker/babel']
                        }
                    }]
                },
                {
                    // fabric 1.7 asks for Node's "url", "http", "https" and "fs" and for the
                    // packages "canvas", "jsdom" and "xmldom", each time in a branch that only
                    // runs under Node: where "document" and "window" exist it uses those, and its
                    // last part (the one with "url", "http" and "https") returns at its first
                    // line. So nothing is bundled in their place. This holds for fabric's own file
                    // only: another module that asks for one of these names does not silently get
                    // an empty module. For "url", "http", "https" and "fs" the build then stops, as
                    // long as node_modules holds only what package-lock.json lists (a package named
                    // "url" left over from an older install would be bundled instead). "canvas",
                    // "jsdom" and "xmldom" are fabric's optional packages: where npm has installed
                    // one of them (xmldom usually is), such a request would bundle that package.
                    test: /[\\/]node_modules[\\/]fabric[\\/]dist[\\/]fabric\.js$/,
                    resolve: {
                        alias: {
                            url: false,
                            http: false,
                            https: false,
                            fs: false,
                            canvas: false,
                            jsdom: false,
                            xmldom: false
                        }
                    }
                }
            ]
        },
        plugins: [
            new AngularWebpackPlugin({
                tsconfig: path.resolve(__dirname, 'tsconfig.app.json'),
                jitMode: false
            }),
            // Angular marks the code that only helps while developing (checks, long error
            // texts, the run-time compiler's hooks) with these three names. Set to false at
            // build time, as Angular's own build tool does, that code is left out of the
            // production bundle. main.ts already switches it off at run time with
            // enableProdMode(), so the site behaves the same; the bundle is smaller.
            ...(production ? [new webpack.DefinePlugin({
                ngDevMode: false,
                ngI18nClosureMode: false,
                ngJitMode: false
            })] : [])
        ],
        // The bundle is one large file by design; webpack's size hints would only repeat that
        // at every production build.
        performance: { hints: false },
        devtool: 'source-map'
    };
};
