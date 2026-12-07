const path = require('path');
const { AngularWebpackPlugin } = require('@ngtools/webpack');

module.exports = {
    mode: 'development',
    entry: './blakearchive/static/main.ts',
    output: {
        filename: 'bundle.js',
        path: path.resolve(__dirname, 'blakearchive/static/build'),
        clean: true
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
                // only: another module that asks for one of these names stops the build
                // instead of silently getting an empty module.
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
        })
    ],
    devtool: 'source-map'
};
