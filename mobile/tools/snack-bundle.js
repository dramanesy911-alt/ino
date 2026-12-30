// Joins the app into one file to paste in App.tsx on snack.expo.dev, where
// folders are awkward to upload. Usage: node tools/snack-bundle.js <output>
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const files = [
  'ui.tsx',
  'api.ts',
  'storage.ts',
  'places.ts',
  'screens.tsx',
  'quote.tsx',
  'order.tsx',
  'ride.tsx',
  'client.tsx',
]
  .map((f) => `src/${f}`)
  .concat('App.tsx');
const assets = 'https://raw.githubusercontent.com/dramanesy911-alt/ino/main/mobile/assets/';

const header = `import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, BackHandler, Image, Linking, Pressable, ScrollView, StatusBar,
  StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
`;

const declared = new Set();
const body = files.map((file, index) => {
  let code = fs
    .readFileSync(path.join(root, file), 'utf8')
    .replace(/^import[\s\S]*?from '[^']+';\n/gm, '')
    .replace(/^export (?=(async )?(function|const|class|interface|type))/gm, '')
    .replace(/\bstyles\b/g, `styles${index}`);
  // Two files may load the same picture: declare it once.
  code = code.replace(
    /^const (\w+) = require\('\.\.\/assets\/(\w+\.png)'\);\n/gm,
    (_, name, png) => {
      if (declared.has(name)) return '';
      declared.add(name);
      return `const ${name} = { uri: '${assets}${png}' };\n`;
    },
  );
  return code.replace(/^export default function/m, 'export default function');
});

fs.writeFileSync(process.argv[2], header + body.join('\n'));
