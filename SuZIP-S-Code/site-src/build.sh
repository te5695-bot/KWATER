node_modules/.bin/esbuild app.js --bundle --external:*.png --minify --outfile=dist/app.js --loader:.woff2=file --asset-names=fonts/[name]
