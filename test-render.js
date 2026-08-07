import { renderToString } from 'react-dom/server';
import App from './src/App.tsx';
import React from 'react';

try {
  const html = renderToString(React.createElement(App));
  console.log("Render successful! Length:", html.length);
} catch (e) {
  console.error("Render failed!");
  console.error(e);
}
