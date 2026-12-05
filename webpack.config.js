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
        extensions: ['.ts', '.js'],
        fallback: {
            "path": require.resolve("path-browserify"),
            "os": require.resolve("os-browserify/browser"),
            "crypto": require.resolve("crypto-browserify"),
            "url": require.resolve("url/"),
            "http": require.resolve("stream-http"),
            "https": require.resolve("https-browserify"),
            "fs": false,
            "canvas": false,
            "xmldom": false,
            "jsdom": false
        }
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
                test: /\.js$/,
                exclude: [/node_modules/, /ng-openseadragon/, /services/, /controllers/, /directives/],
                use: [{
                    loader: 'babel-loader',
                    options: {
                        presets: ['env']
                    }
                }]
            },
            {
                test: /\.css$/i,
                use: ['style-loader', 'css-loader']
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
