// Build setup modelled on tabby-tomux and Tabby's own plugin config.
import path from 'path'
import * as url from 'url'
import * as fs from 'fs'
import { builtinModules } from 'module'
import webpack from 'webpack'
import { AngularWebpackPlugin } from '@ngtools/webpack'

const __dirname = url.fileURLToPath(new URL('.', import.meta.url))
// package.json is the only place the version is written.
const { version } = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'))

// `npm run build` makes the production bundle (not minified, no source map).
// `npm run watch` passes --mode development and gets a source map.
export default (_env, argv) => {
    const mode = argv.mode ?? 'production'
    const isDev = mode === 'development'
    return {
        mode,
        cache: false,
        devtool: isDev ? 'source-map' : false,
        target: 'node',
        entry: {
            index: path.resolve(__dirname, 'src/index.ts'),
        },
        output: {
            path: path.resolve(__dirname, 'dist'),
            filename: '[name].js',
            libraryTarget: 'umd',
            globalObject: 'this',
            publicPath: 'auto',
            // No stale file (an old source map, say) can reach a manual publish.
            clean: true,
        },
        optimization: {
            // Keeps stack traces in Tabby's log.txt and DevTools readable without a map.
            minimize: false,
        },
        resolve: {
            extensions: ['.ts', '.js'],
            modules: [path.resolve(__dirname, 'src'), 'node_modules'],
        },
        // Everything Tabby provides at runtime stays external and is never bundled.
        externals: [
            /^@angular\//,
            /^@ng-bootstrap\//,
            /^rxjs($|\/)/,
            /^tabby-/,
            'electron',
            /^@electron\//,
            'windows-native-registry',
            /^node:/,
            ...builtinModules,
        ],
        module: {
            rules: [
                {
                    test: /\.ts$/,
                    loader: '@ngtools/webpack',
                },
            ],
        },
        plugins: [
            new AngularWebpackPlugin({
                tsconfig: path.resolve(__dirname, 'tsconfig.json'),
                jitMode: true,
            }),
            new webpack.DefinePlugin({ __BROWSER_PICKER_VERSION__: JSON.stringify(version) }),
        ],
    }
}
