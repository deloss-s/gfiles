'use strict';

/* =========================================================================
   GFiles — a small Drive-like file manager. No build step, no dependencies.
   ========================================================================= */

// ---------- icons (Material Icons paths, Apache 2.0) ----------
const ICONS = {
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
  file: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
  blank: 'M6 2c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6H6zm7 7V3.5L18.5 9H13z',
  image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
  video: 'M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z',
  audio: 'M12 3v9.28c-.47-.17-.97-.28-1.5-.28C8.01 12 6 14.01 6 16.5S8.01 21 10.5 21c2.31 0 4.2-1.75 4.45-4H15V6h4V3h-7z',
  pdf: 'M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z',
  sheet: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 2v3H5V5h14zm-9 14H5v-9h5v9zm2 0v-9h7v9h-7z',
  slides: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 13H5V8h14v8z',
  archive: 'M20.54 5.23l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.16.55L3.46 5.23C3.17 5.57 3 6.02 3 6.5V19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5L6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z',
  code: 'M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z',
  drive: 'M20 13H4c-.55 0-1 .45-1 1v6c0 .55.45 1 1 1h16c.55 0 1-.45 1-1v-6c0-.55-.45-1-1-1zM7 19c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zM20 3H4c-.55 0-1 .45-1 1v6c0 .55.45 1 1 1h16c.55 0 1-.45 1-1V4c0-.55-.45-1-1-1zM7 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z',
  recent: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  star: 'M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
  checklist: 'M22 7h-9v2h9V7zm0 8h-9v2h9v-2zM5.54 11L2 7.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 11zm0 8L2 15.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 19z',
  settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  density: 'M3 5h18v2H3V5zm0 6h18v2H3v-2zm0 6h18v2H3v-2z',
  pin: 'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
  tune: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
  history: 'M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
  starOutline: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
  trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  grid: 'M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z',
  list: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
  info: 'M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  upload: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
  folderUpload: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10zM8 13.01l1.41 1.41L11 12.84V17h2v-4.16l1.59 1.59L16 13.01 12.01 9 8 13.01z',
  newFolder: 'M20 6h-8l-2-2H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-1 8h-3v3h-2v-3h-3v-2h3V9h2v3h3v2z',
  newFile: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 14h-3v3h-2v-3H8v-2h3v-3h2v3h3v2zm-3-7V3.5L18.5 9H13z',
  edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  move: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6 12v-3h-4v-4h4V8l5 5-5 5z',
  copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
  close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  chevron: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  chevronLeft: 'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  dropdown: 'M7 10l5 5 5-5z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  restore: 'M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9z',
  logout: 'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
  theme: 'M20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12 20 8.69zM12 18V6c3.31 0 6 2.69 6 6s-2.69 6-6 6z',
  check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  error: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
  save: 'M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z',
  openNew: 'M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
  refresh: 'M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
  arrowUp: 'M4 12l1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8-8 8z',
  link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
  play: 'M8 5v14l11-7z',
  wrap: 'M4 19h6v-2H4v2zM20 5H4v2h16V5zm-3 6H4v2h13.25c1.1 0 2 .9 2 2s-.9 2-2 2H15v-2l-3 3 3 3v-2h2c2.21 0 4-1.79 4-4s-1.79-4-4-4z',
  unarchive: 'M20.55 5.22l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.15.55L3.46 5.22C3.17 5.57 3 6.01 3 6.5V19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.49-.17-.93-.45-1.28zM12 9.5l5.5 5.5H14v2h-4v-2H6.5L12 9.5zM5.12 5l.82-1h12l.93 1H5.12z',
  lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
  eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
  paste: 'M19 2h-4.18C14.4.84 13.3 0 12 0c-1.3 0-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm7 18H5V4h2v3h10V4h2v16z',
  filter: 'M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z',
  cloudDone: 'M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM10 17l-3.5-3.5 1.41-1.41L10 14.17 15.18 9l1.41 1.41L10 17z',
};
function icon(name, cls = '', style = '') {
  return `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"${style ? ` style="${style}"` : ''}><path d="${ICONS[name] || ICONS.blank}"/></svg>`;
}

// ---------- file types ----------
const TYPES = {
  folder: { label: 'Folder', icon: 'folder', color: 'var(--folder)' },
  image: { label: 'Image', icon: 'image', color: '#ea4335', ext: 'jpg jpeg png gif webp bmp svg ico avif heic heif tif tiff jfif' },
  video: { label: 'Video', icon: 'video', color: '#d01884', ext: 'mp4 webm mkv mov avi m4v ogv 3gp wmv flv mpg mpeg' },
  audio: { label: 'Audio', icon: 'audio', color: '#a142f4', ext: 'mp3 wav ogg oga flac m4a aac opus wma aiff' },
  pdf: { label: 'PDF', icon: 'pdf', color: '#d93025', ext: 'pdf' },
  doc: { label: 'Document', icon: 'file', color: '#4285f4', ext: 'doc docx odt rtf pages epub fb2 djvu' },
  sheet: { label: 'Spreadsheet', icon: 'sheet', color: '#188038', ext: 'xls xlsx ods csv tsv numbers' },
  slides: { label: 'Presentation', icon: 'slides', color: '#f9ab00', ext: 'ppt pptx odp key' },
  archive: { label: 'Archive', icon: 'archive', color: '#5f6368', ext: 'zip rar 7z tar gz tgz bz2 xz zst iso dmg jar apk deb rpm' },
  code: { label: 'Code', icon: 'code', color: '#12a4af', ext: 'js mjs cjs ts tsx jsx vue svelte go rs py rb php java kt kts swift c h cc cpp hpp cs m mm sh bash zsh fish ps1 bat cmd sql graphql gql proto lua pl r dart scala clj ex exs erl hs elm nim zig tf hcl gradle mk cmake json jsonc json5 yaml yml toml ini cfg conf env properties xml html htm css scss sass less lock dockerfile service nginx' },
  text: { label: 'Text', icon: 'file', color: '#4285f4', ext: 'txt md markdown log rst tex adoc org srt vtt nfo diff patch' },
  other: { label: 'File', icon: 'blank', color: '#5f6368' },
};
const EXT2TYPE = {};
for (const [k, t] of Object.entries(TYPES)) (t.ext || '').split(' ').filter(Boolean).forEach(e => { EXT2TYPE[e] = k; });
const TEXT_NAMES = new Set(['dockerfile', 'makefile', 'license', 'readme', 'caddyfile', 'procfile', 'jenkinsfile', 'vagrantfile', 'gemfile', 'rakefile', '.gitignore', '.gitattributes', '.editorconfig', '.env', '.bashrc', '.zshrc', '.profile', '.npmrc', '.dockerignore', 'go.mod', 'go.sum', 'changelog', 'authors', 'copying', 'todo']);
const BROWSER_VIDEO = new Set(['mp4', 'webm', 'ogv', 'm4v', 'mov']);
const BROWSER_IMAGE = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'ico', 'avif', 'jfif']);

function extOf(name) { const i = name.lastIndexOf('.'); return i > 0 ? name.slice(i + 1).toLowerCase() : ''; }
function typeOf(it) {
  if (it.isDir) return 'folder';
  const e = extOf(it.name);
  if (EXT2TYPE[e]) return EXT2TYPE[e];
  if (TEXT_NAMES.has(it.name.toLowerCase())) return 'text';
  return 'other';
}
function isTextual(it) {
  const t = typeOf(it);
  return t === 'code' || t === 'text' || (t === 'sheet' && /^(csv|tsv)$/.test(extOf(it.name))) || extOf(it.name) === 'svg';
}
function typeIcon(it, cls = 'sm') {
  const t = TYPES[typeOf(it)];
  return icon(t.icon, cls, `color:${t.color}`);
}

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const joinPath = (dir, name) => (dir === '/' ? '' : dir) + '/' + name;
const dirname = p => { const i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); };
const basename = p => p.slice(p.lastIndexOf('/') + 1);
// On a public share page every /api/... call goes to /api/s/<token>/... (paths are share-relative).
const U = url => (S.share && url.startsWith('/api/') ? `/api/s/${S.share.token}/` + url.slice(5) : url);
const rawUrl = (p, extra = '') => U(`/api/raw?path=${enc(p)}${extra}`);
const thumbUrl = it => U(`/api/thumb?path=${enc(it.path)}&v=${new Date(it.modTime).getTime()}`);
const rootName = () => (S.share ? S.share.name : 'My Drive');
const isTouch = matchMedia('(pointer: coarse)').matches;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

function fmtSize(n) {
  if (n == null) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i === 0 ? n : n < 100 ? n.toFixed(1) : Math.round(n)).toString() + ' ' + u[i];
}
const dfTime = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' });
const dfDay = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
const dfFull = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' });
const dfLong = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function fmtDate(s) {
  const d = new Date(s), now = new Date();
  if (d.toDateString() === now.toDateString()) return dfTime.format(d);
  if (d.getFullYear() === now.getFullYear()) return dfDay.format(d);
  return dfFull.format(d);
}
function plural(n, one, many) { return n === 1 ? one : many; }
const objects = n => `${n} ${plural(n, 'item', 'items')}`;

async function api(method, url, body) {
  const opts = { method, headers: { 'X-Requested-With': 'gfiles' }, credentials: 'same-origin' };
  if (body !== undefined) {
    if (typeof body === 'string' || body instanceof Blob) opts.body = body;
    else { opts.body = JSON.stringify(body); opts.headers['Content-Type'] = 'application/json'; }
  }
  const res = await fetch(U(url), opts);
  if (res.status === 401 && url !== '/api/login' && !S.share) { showLogin(); throw new Error('Sign-in required'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

// ---------- state ----------
const S = {
  user: '', readOnly: false, noAuth: false,
  route: { view: '', path: '/', q: '', s: {}, key: '' },
  items: [], list: [], loading: false, error: '',
  selected: new Set(), anchor: -1,
  layout: localStorage.getItem('gf.layout') || 'list',
  density: Math.min(4, Math.max(1, +localStorage.getItem('gf.density') || 2)),
  sort: JSON.parse(localStorage.getItem('gf.sort') || '{"key":"name","dir":1}'),
  filter: '',
  details: localStorage.getItem('gf.details') === '1',
  clipboard: null,
  trashTtl: 30,
  lastDrivePath: '/',
  pins: [],
  usage: null,
  searchTotal: 0,
  share: null, // set on public /s/<token> pages
  pinsCollapsed: localStorage.getItem('gf.pinsCollapsed') === '1',
  multi: false, // "Multiple select" mode: clicks toggle items
  openClick: localStorage.getItem('gf.openClick') || (isTouch ? 'single' : 'double'),
  publicUrl: '',
};
const VIEWS = {
  drive: { title: 'My Drive', icon: 'drive' },
  recent: { title: 'Recent', icon: 'recent' },
  starred: { title: 'Starred', icon: 'star' },
  shares: { title: 'Share links', icon: 'link' },
  trash: { title: 'Trash', icon: 'trash' },
  search: { title: 'Search results', icon: 'search' },
};
const SEARCH_DAYS = { 1: 'Today', 7: 'Last 7 days', 30: 'Last 30 days', 90: 'Last 3 months', 365: 'Last year' };
const SEARCH_SIZES = { lt1m: 'Smaller than 1 MB', gt10m: 'Larger than 10 MB', gt100m: 'Larger than 100 MB', gt1g: 'Larger than 1 GB', gt10g: 'Larger than 10 GB' };
const FILTER_TYPES = ['folder', 'doc', 'sheet', 'slides', 'pdf', 'image', 'video', 'audio', 'archive', 'code'];
const typeLabel = k => TYPES[k].label + (k === 'doc' ? 's & text' : k === 'folder' || k === 'image' || k === 'archive' ? 's' : '');

// ---------- boot ----------
async function init() {
  const m = location.pathname.match(/^\/s\/([A-Za-z0-9_-]+)\/?$/);
  if (m) return initShare(m[1]);
  try {
    const me = await fetch('/api/me', { credentials: 'same-origin' });
    if (!me.ok) return showLogin();
    const d = await me.json();
    Object.assign(S, { user: d.user, readOnly: d.readOnly, noAuth: d.noAuth, publicUrl: d.publicUrl || '', office: d.office || null, videoThumbs: !!d.videoThumbs, version: d.version || '', archives: !!d.archives });
    boot();
  } catch (e) {
    document.body.innerHTML = `<div class="empty"><h3>Server unavailable</h3><p>${esc(e.message)}</p></div>`;
  }
}

async function initShare(token) {
  try {
    const r = await fetch(`/api/s/${token}/meta`);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return showShareError(d.error || 'This link is not available');
    S.share = { token, ...d };
    S.office = d.office || null;
    S.videoThumbs = !!d.videoThumbs;
    Object.assign(S, { user: '', readOnly: d.readOnly, noAuth: true, layout: localStorage.getItem('gf.layout') || 'list' });
    boot();
  } catch (e) {
    showShareError(e.message);
  }
}

function showShareError(msg) {
  document.title = 'Link unavailable – GFiles';
  $('#app').innerHTML = `<div class="share-error"><img src="/favicon.svg" alt=""><h2>${esc(msg)}</h2><p>Ask the person who shared it for a new link.</p></div>`;
}

function showLogin() {
  closeAllOverlays();
  window.onhashchange = null;
  $('#app').innerHTML = `
    <div class="login-wrap"><div class="login">
      <div><img src="/favicon.svg" alt=""><h1>Sign in</h1><p>Use your GFiles account</p></div>
      <form autocomplete="on">
        <input class="field" name="username" placeholder="Username" autocomplete="username" required autofocus>
        <input class="field" name="password" type="password" placeholder="Password" autocomplete="current-password" required>
        <div class="err"></div>
        <div class="actions"><button class="btn filled" type="submit">Sign in</button></div>
      </form>
    </div></div>`;
  const form = $('.login form');
  form.onsubmit = async e => {
    e.preventDefault();
    const btn = $('button', form);
    btn.disabled = true;
    try {
      const d = await api('POST', '/api/login', { username: form.username.value, password: form.password.value });
      S.user = d.user;
      init();
    } catch (err) {
      $('.err', form).textContent = err.message;
      form.password.select();
    } finally { btn.disabled = false; }
  };
}

const MAIN_HTML = () => `
    <main class="main" id="main">
      <div class="main-head"><div class="crumbs"></div>
        <button class="icon-btn" data-a="refresh" title="Refresh">${icon('refresh', 'sm')}</button>
        <label class="density" title="Row and tile size">${icon('density', 'xs')}<input type="range" min="1" max="4" step="1" value="${S.density}" aria-label="Row and tile size"></label>
        <div class="view-toggle">
          <button data-layout="list" title="List layout">${icon('list')}</button>
          <button data-layout="grid" title="Grid layout">${icon('grid')}</button>
        </div>
        <button class="icon-btn" data-a="details" title="View details">${icon('info')}</button>
      </div>
      <div class="toolbar"></div>
      <div class="with-details"><div class="content" tabindex="0"></div><aside class="details hidden"></aside></div>
    </main>`;

function bootShare() {
  const sh = S.share;
  $('#app').innerHTML = `
  <div class="shell public">
    <header class="topbar">
      <a class="brand" href="#/drive"><img src="/favicon.svg" alt=""><b>GFiles</b></a>
      <div class="share-title">${icon(sh.isDir ? 'folder' : 'blank', 'sm')}<span class="nm">${esc(sh.name)}</span>
        <span class="share-badge">${S.readOnly ? `${icon('eye', 'xs')}View only` : `${icon('edit', 'xs')}Can edit`}</span></div>
      <div class="spacer"></div>
      <button class="btn tonal" data-a="download-all">${icon('download', 'sm')}<span>Download${sh.isDir ? ' all' : ''}</span></button>
      ${!S.readOnly && sh.isDir ? `<button class="btn filled" data-a="new">${icon('add', 'sm')}<span>New</span></button>` : ''}
    </header>
    ${MAIN_HTML()}
  </div>`;
  document.body.classList.add('public-share');
  bindShell();
  window.onhashchange = route;
  route();
}

function boot() {
  if (S.share) return bootShare();
  $('#app').innerHTML = `
  <div class="shell">
    <header class="topbar">
      <button class="icon-btn menu-toggle" data-a="sidebar" title="Main menu">${icon('menu')}</button>
      <a class="brand" href="#/drive"><img src="/favicon.svg" alt=""><b>GFiles</b></a>
      <div class="search-wrap">
        <form class="search" role="search">
          <button class="icon-btn" type="submit" title="Search">${icon('search')}</button>
          <input type="text" placeholder="Search in Drive" enterkeyhint="search" autocomplete="off" spellcheck="false">
          <button class="icon-btn clear hidden" type="button" title="Clear search">${icon('close')}</button>
          <button class="icon-btn" type="button" data-a="search-options" title="Search options">${icon('tune')}</button>
        </form>
        <div class="suggest hidden"></div>
      </div>
      <div class="spacer"></div>
      <button class="icon-btn" data-a="account" title="${esc(S.user)}"><span class="avatar">${esc((S.user || '?')[0])}</span></button>
    </header>
    <aside class="sidebar">
      ${S.readOnly ? '' : `<button class="new-btn" data-a="new">${icon('add')}<span>New</span></button>`}
      <nav class="nav">
        <a href="#/drive" data-view="drive" data-drop="/">${icon('drive')}My Drive</a>
        <a href="#/starred" data-view="starred" class="starred-link">${icon('star')}<span class="grow">Starred</span>
          <button class="icon-btn pins-toggle ${S.pinsCollapsed ? 'collapsed' : ''}" data-a="pins-toggle" title="Show or hide starred folders">${icon('dropdown', 'sm')}</button></a>
      </nav>
      <div class="pins ${S.pinsCollapsed ? 'collapsed' : ''}"></div>
      <nav class="nav">
        <a href="#/shares" data-view="shares">${icon('link')}Share links</a>
        <a href="#/trash" data-view="trash">${icon('trash')}Trash</a>
      </nav>
      <div class="storage"></div>
    </aside>
    ${MAIN_HTML()}
    ${S.readOnly ? '' : `<button class="fab" data-a="new">${icon('add')}<span>New</span></button>`}
  </div>`;
  bindShell();
  bindPins();
  window.onhashchange = route;
  route();
  loadUsage();
  loadPins();
  jobs.resume();
}

// ---------- routing ----------
function driveHash(p) { return '#/drive' + (p === '/' ? '' : p.split('/').map(enc).join('/')); }
function parseHash() {
  let h = location.hash || '#/drive';
  if (S.share && !h.startsWith('#/drive')) h = '#/drive';
  if (h.startsWith('#/drive')) {
    const rest = h.slice(7);
    let p = '/';
    if (rest) { try { p = '/' + rest.split('/').filter(Boolean).map(decodeURIComponent).join('/'); } catch { p = '/'; } }
    return { view: 'drive', path: p, q: '', s: {}, key: 'drive:' + p };
  }
  if (h.startsWith('#/search')) {
    const sp = new URLSearchParams(h.split('?')[1] || '');
    const s = {};
    for (const k of ['q', 'type', 'days', 'size', 'in']) s[k] = sp.get(k) || '';
    return { view: 'search', path: '/', q: s.q, s, key: 'search:' + sp };
  }
  const v = h.slice(2);
  if (VIEWS[v]) return { view: v, path: '/', q: '', s: {}, key: v };
  return { view: 'drive', path: '/', q: '', s: {}, key: 'drive:/' };
}

function searchHash(s) {
  const p = new URLSearchParams();
  for (const k of ['q', 'type', 'days', 'size', 'in']) if (s[k]) p.set(k, s[k]);
  return '#/search?' + p;
}
const hasSearch = s => !!(s.q || s.type || s.days || s.size);

// Builds the API url; the query also understands type:, ext: and in: tokens.
function searchApi(s, limit = 5000) {
  const p = new URLSearchParams();
  const q = (s.q || '').replace(/(^|\s)(type|ext|in):(\S+)/gi, (m, sp, k, v) => {
    k = k.toLowerCase();
    if (k === 'in') p.set('in', v.startsWith('/') ? v : '/' + v);
    else p.set(k, v.toLowerCase());
    return ' ';
  });
  p.set('q', q.trim());
  if (s.type && !p.has('type')) p.set('type', s.type);
  if (s.days) p.set('days', s.days);
  const sz = { lt1m: [0, 1 << 20], gt10m: [10 << 20, 0], gt100m: [100 << 20, 0], gt1g: [2 ** 30, 0], gt10g: [10 * 2 ** 30, 0] }[s.size];
  if (sz) { if (sz[0]) p.set('minSize', sz[0]); if (sz[1]) p.set('maxSize', sz[1]); }
  if (s.in && !p.has('in')) p.set('in', s.in);
  p.set('limit', limit);
  return '/api/search?' + p;
}

function route() {
  closeMenus();
  closeSuggest();
  const r = parseHash();
  const changed = r.key !== S.route.key;
  const viewChanged = r.view !== S.route.view || r.path !== S.route.path;
  S.route = r;
  if (r.view === 'drive') S.lastDrivePath = r.path;
  if (changed) { S.selected.clear(); S.anchor = -1; S.searchSorted = false; S.multi = false; }
  if (viewChanged) S.filter = '';
  $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.view === r.view));
  const input = $('.search input');
  if (input && document.activeElement !== input) input.value = r.view === 'search' ? r.q : '';
  $('.search .clear')?.classList.toggle('hidden', r.view !== 'search');
  $('.sidebar')?.classList.remove('open');
  $('.backdrop')?.remove();
  renderPins();
  load(changed);
}

let loadSeq = 0;
async function load(showSpinner = true) {
  const seq = ++loadSeq;
  const r = S.route;
  if (showSpinner) { S.loading = true; S.items = []; render(); }
  try {
    let d;
    if (S.share && !S.share.isDir) d = { items: [(await api('GET', '/api/info?path=/')).item] };
    else if (r.view === 'drive') d = await api('GET', `/api/list?path=${enc(r.path)}`);
    else if (r.view === 'starred') d = await api('GET', '/api/pins');
    else if (r.view === 'shares') {
      const res = await api('GET', '/api/shares');
      d = { items: res.shares.map(sh => ({ name: sh.name, path: sh.path, isDir: sh.isDir, size: sh.size, modTime: sh.created, share: sh })) };
    }
    else if (r.view === 'recent') d = await api('GET', '/api/recent');
    else if (r.view === 'search') {
      d = hasSearch(r.s) ? await api('GET', searchApi(r.s)) : { items: [], total: 0 };
      S.searchTotal = d.total || 0;
    } else if (r.view === 'trash') {
      d = await api('GET', '/api/trash');
      S.trashTtl = d.ttlDays;
      d.items = d.items.map(e => ({ name: e.name, path: e.origPath, isDir: e.isDir, size: e.size, modTime: e.deletedAt, trashId: e.id }));
    }
    if (seq !== loadSeq) return;
    S.items = d.items || [];
    S.error = '';
  } catch (e) {
    if (seq !== loadSeq) return;
    S.items = [];
    S.error = e.message;
  }
  S.loading = false;
  // keep only selections that still exist
  const keys = new Set(S.items.map(itemKey));
  for (const k of [...S.selected]) if (!keys.has(k)) S.selected.delete(k);
  render();
}
const itemKey = it => it.trashId || it.path;
const reload = () => load(false);

// ---------- rendering ----------
// Pinned ("sticky") items stay above the rest in their own folder, whatever the sorting.
const stickyOnTop = () => S.route.view === 'drive';

function sortedList() {
  let list = S.items.slice();
  if (S.filter) list = list.filter(it => typeOf(it) === S.filter || (S.filter === 'doc' && typeOf(it) === 'text'));
  const { key, dir } = S.sort;
  const coll = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  if (S.route.view === 'search' && !S.searchSorted) return list;
  list.sort((a, b) => {
    if (stickyOnTop() && !a.sticky !== !b.sticky) return a.sticky ? -1 : 1;
    if (a.isDir !== b.isDir && S.route.view !== 'recent') return a.isDir ? -1 : 1;
    let c = 0;
    if (key === 'size') c = (a.size || 0) - (b.size || 0);
    else if (key === 'modTime') c = new Date(a.modTime) - new Date(b.modTime);
    if (c === 0) c = coll.compare(a.name, b.name);
    return c * dir;
  });
  return list;
}

function render() {
  S.list = sortedList();
  renderHead();
  renderToolbar();
  renderContent();
  renderDetails();
}

function renderHead() {
  const r = S.route;
  const el = $('.crumbs');
  let html = '';
  if (r.view === 'drive') {
    const parts = r.path === '/' ? [] : r.path.slice(1).split('/');
    const crumbs = [{ name: rootName(), path: '/' }];
    parts.forEach((p, i) => crumbs.push({ name: p, path: '/' + parts.slice(0, i + 1).join('/') }));
    const shown = crumbs;
    html = shown.map((c, i) => {
      const last = i === shown.length - 1;
      return (i ? icon('chevron') : '') + `<button class="${last ? 'last' : ''}" data-crumb="${esc(c.path)}" data-drop="${esc(c.path)}" title="${esc(c.name)}">${esc(c.name)}${last && !S.readOnly ? icon('dropdown', 'xs') : ''}</button>`;
    }).join('');
  } else if (r.view === 'search') {
    html = `<span class="title">${r.q ? `Results for “${esc(r.q)}”` : 'Search'}</span>`;
  } else {
    html = `<span class="title">${VIEWS[r.view].title}</span>`;
  }
  el.classList.toggle('path', r.view === 'drive');
  const si = $('.search input');
  if (si) { const sc = searchScope(); si.placeholder = sc ? `Search in “${basename(sc)}”` : 'Search in Drive'; }
  el.innerHTML = html;
  document.title = (r.view === 'drive' ? (r.path === '/' ? rootName() : basename(r.path)) : VIEWS[r.view].title) + ' – GFiles';
  $$('.view-toggle button').forEach(b => b.classList.toggle('on', b.dataset.layout === S.layout));
  $('[data-a="details"]').classList.toggle('active', S.details);
}

function selectedItems() { return S.list.filter(it => S.selected.has(itemKey(it))); }

function renderToolbar() {
  const el = $('.toolbar');
  const sel = selectedItems();
  const v = S.route.view;
  if (v === 'shares') {
    el.innerHTML = `<div class="banner">${icon('info', 'sm')}<span>Anyone with a link can open the item without signing in. Click a link to change access, expiry or get its QR code.</span></div>`;
    return;
  }
  if (S.share && !S.share.isDir) { el.innerHTML = ''; return; }
  if (sel.length) {
    const ro = S.readOnly;
    let btns;
    if (v === 'trash') {
      btns = ro ? '' : `
        <button class="icon-btn" data-sel="restore" title="Restore">${icon('restore')}</button>
        <button class="icon-btn" data-sel="purge" title="Delete forever">${icon('trash')}</button>`;
    } else {
      const allDirs = sel.every(i => i.isDir);
      const allPinned = allDirs && sel.every(i => i.pinned);
      const allSticky = sel.every(i => i.sticky);
      btns = `
        <button class="icon-btn" data-sel="download" title="Download">${icon('download')}</button>
        ${ro ? '' : `<button class="icon-btn" data-sel="move" title="Move">${icon('move')}</button>
        <button class="icon-btn" data-sel="delete" title="Move to trash">${icon('trash')}</button>
        ${sel.length === 1 ? `<button class="icon-btn" data-sel="rename" title="Rename">${icon('edit')}</button>` : ''}
        ${allDirs && !S.share ? `<button class="icon-btn ${allPinned ? 'active' : ''}" data-sel="pin" title="${allPinned ? 'Unstar' : 'Star'}">${icon('star')}</button>` : ''}
        ${!S.share ? `<button class="icon-btn ${allSticky ? 'active' : ''}" data-sel="sticky" title="${allSticky ? 'Unpin' : 'Pin to the top of the folder'}">${icon('pin')}</button>` : ''}
        ${sel.length === 1 && !S.share ? `<button class="icon-btn ${sel[0].shared ? 'active' : ''}" data-sel="share" title="${sel[0].shared ? 'Manage share link' : 'Create share link'}">${icon('link')}</button>` : ''}`}
        <button class="icon-btn" data-sel="more" title="More actions">${icon('more')}</button>`;
    }
    el.innerHTML = `<div class="selbar">
      <button class="icon-btn" data-sel="clear" title="Clear selection">${icon('close')}</button>
      <span class="count">${sel.length} selected</span>
      ${sel.length < S.list.length ? `<button class="btn text" data-sel="all">Select all</button>` : ''}${btns}</div>`;
    return;
  }
  if (v === 'trash') {
    el.innerHTML = `<div class="banner">
      ${icon('info', 'sm')}<span>Items in trash are deleted forever after ${S.trashTtl} ${plural(S.trashTtl, 'day', 'days')}</span>
      ${S.items.length && !S.readOnly ? `<button class="btn text" data-a="empty-trash">Empty trash</button>` : ''}</div>`;
    return;
  }
  if (v === 'search') {
    const s = S.route.s;
    const chip = (key, label, on) => `<button class="chip ${on ? 'on' : ''}" data-schip="${key}">${on ? icon('check') : ''}<span>${esc(label)}</span>${icon('dropdown')}</button>`;
    const inName = s.in ? (s.in === '/' ? 'My Drive' : basename(s.in)) : '';
    const shown = S.items.length;
    el.innerHTML = `
      ${chip('type', s.type ? typeLabel(s.type) : 'Type', !!s.type)}
      ${chip('days', s.days ? SEARCH_DAYS[s.days] || `Last ${s.days} days` : 'Modified', !!s.days)}
      ${chip('size', s.size ? SEARCH_SIZES[s.size] : 'Size', !!s.size)}
      ${chip('in', s.in ? `In “${inName}”` : 'Location', !!s.in)}
      ${s.type || s.days || s.size || s.in ? `<button class="btn text" data-a="search-clear">Clear filters</button>` : ''}
      <span class="grow"></span>
      ${hasSearch(s) && !S.loading ? `<span class="result-count">${S.searchTotal.toLocaleString('en')} ${plural(S.searchTotal, 'result', 'results')}${S.searchTotal > shown ? ` · showing ${shown}` : ''}</span>` : ''}`;
    return;
  }
  const f = S.filter;
  el.innerHTML = `
    <button class="chip ${f ? 'on' : ''}" data-a="filter">${f ? icon('check') : ''}<span>${f ? typeLabel(f) : 'Type'}</span>${icon('dropdown')}</button>
    ${f ? `<button class="icon-btn" data-a="filter-clear" title="Clear filter">${icon('close', 'sm')}</button>` : ''}`;
}

function openSearchChip(key, anchor) {
  const s = S.route.s;
  const set = patch => { location.hash = searchHash({ ...s, ...patch }); };
  const opt = (label, val, cur, ic = 'blank', html) => ({ label, html, icon: cur === val ? 'check' : ic, fn: () => set({ [key]: val }) });
  let items;
  if (key === 'type') {
    items = [opt('Any type', '', s.type), '-', ...FILTER_TYPES.map(k => ({ label: typeLabel(k), html: icon(TYPES[k].icon, '', `color:${TYPES[k].color}`) + (s.type === k ? '' : ''), fn: () => set({ type: k }) }))];
  } else if (key === 'days') {
    items = [opt('Any time', '', s.days), '-', ...Object.entries(SEARCH_DAYS).map(([d, l]) => opt(l, d, s.days))];
  } else if (key === 'size') {
    items = [opt('Any size', '', s.size), '-', ...Object.entries(SEARCH_SIZES).map(([k, l]) => opt(l, k, s.size))];
  } else {
    items = [opt('Anywhere', '', s.in)];
    if (S.lastDrivePath !== '/') items.push(opt(`Current folder (${basename(S.lastDrivePath)})`, S.lastDrivePath, s.in, 'folder'));
    if (S.pins.length) items.push('-', ...S.pins.filter(p => p.exists).map(p => opt(p.name, p.path, s.in, 'star')));
  }
  openMenu(items, anchor);
}

const EMPTY_ART = `<svg class="art" viewBox="0 0 220 160" fill="none"><rect x="30" y="40" width="160" height="100" rx="14" fill="var(--surface-3)"/><path d="M30 54a14 14 0 0 1 14-14h40l12 12h80a14 14 0 0 1 14 14v6H30z" fill="var(--primary-container)"/><rect x="60" y="80" width="100" height="8" rx="4" fill="var(--border-strong)"/><rect x="60" y="98" width="70" height="8" rx="4" fill="var(--border)"/><circle cx="170" cy="40" r="22" fill="var(--primary)"/><path d="M170 30v20M160 40h20" stroke="var(--on-primary)" stroke-width="4" stroke-linecap="round"/></svg>`;

function renderEmpty() {
  const v = S.route.view;
  const map = {
    drive: ['Drop files here', 'Or use the “New” button to upload files or create a folder'],
    recent: ['No recent files', 'Recently modified files will show up here'],
    trash: ['Trash is empty', 'Items moved to the trash will appear here'],
    starred: ['No starred folders', 'Right-click a folder and choose “Star” to keep it at hand'],
    shares: ['No share links', 'Right-click a file or folder and choose “Create share link” to share it with people who don’t have an account'],
    search: hasSearch(S.route.s) ? ['No results', 'Try other words or remove some filters'] : ['Search your files', 'Type part of a name. Use the filters, or tokens like type:video, ext:pdf, in:/folder'],
  };
  const [h, p] = S.filter ? ['No matching files', 'Clear the filter to see all items'] : map[v];
  return `<div class="empty">${EMPTY_ART}<h3>${h}</h3><p>${p}</p></div>`;
}

function renderContent() {
  const el = $('.content');
  if (S.loading) { el.innerHTML = '<div class="loading"><div class="spinner"></div></div>'; return; }
  if (S.error) { el.innerHTML = `<div class="empty">${EMPTY_ART}<h3>Couldn’t open this folder</h3><p>${esc(S.error)}</p></div>`; return; }
  if (!S.list.length) { el.innerHTML = renderEmpty(); return; }
  el.classList.toggle('multi', S.multi);
  el.innerHTML = S.route.view === 'shares' ? renderShares() : S.layout === 'list' ? renderList() : renderGrid();
}

const dfExp = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const shareUrl = sh => `${S.publicUrl || location.origin}/s/${sh.id}`;
function expiryText(sh) {
  if (!sh.expires) return 'Never';
  return (sh.expired ? 'Expired ' : '') + dfExp.format(new Date(sh.expires * 1000));
}

function renderShares() {
  const rows = S.list.map((it, i) => {
    const sh = it.share, dir = dirname(sh.path);
    const state = !sh.exists ? 'missing' : sh.expired ? 'expired' : '';
    return `<tr class="share-row ${state}" data-share="${i}">
      <td class="name-cell" title="${esc(sh.path)}"><div>${sh.exists ? typeIcon(it) : icon('blank', 'sm')}<span class="nm">${esc(sh.name)}</span>${!sh.exists ? '<span class="tag">Not found</span>' : ''}</div></td>
      <td class="loc"><a href="${driveHash(dir)}" title="${esc(dir)}">${icon('folder', 'xs')}<span>${esc(dir === '/' ? 'My Drive' : basename(dir))}</span></a></td>
      <td class="perm"><span class="tag ${sh.perm === 'edit' ? 'edit' : ''}">${sh.perm === 'edit' ? 'Can edit' : 'View only'}</span></td>
      <td class="date">${esc(expiryText(sh))}</td>
      <td class="act"><button class="icon-btn" data-share-copy="${i}" title="Copy link">${icon('copy', 'sm')}</button><button class="icon-btn" data-share-del="${i}" title="Delete link">${icon('trash', 'sm')}</button></td></tr>`;
  }).join('');
  return `<div class="table-card"><table class="table shares-table"><thead><tr>
    <th class="col-name"><span>Name</span></th><th class="col-loc"><span>Location</span></th><th class="col-perm"><span>Access</span></th>
    <th class="col-date"><span>Expires</span></th><th class="col-actions2"></th></tr></thead><tbody>${rows}</tbody></table>
    <div class="summary">${S.list.length} ${plural(S.list.length, 'link', 'links')}</div></div>`;
}

function sortLabel() {
  return { name: 'Name', modTime: S.route.view === 'trash' ? 'Date deleted' : 'Last modified', size: 'File size' }[S.sort.key];
}

const CK = `<span class="ck">${icon('check', 'xs')}</span>`;
const badges = it => (it.sticky ? icon('pin', 'star-badge') : '') + (it.pinned ? icon('star', 'star-badge') : '') + (it.shared ? icon('link', 'star-badge link-badge') : '');
const sizeText = it => (it.isDir ? (it.size >= 0 ? fmtSize(it.size) : '—') : fmtSize(it.size));

function summaryLine() {
  const dirs = S.list.filter(i => i.isDir), files = S.list.length - dirs.length;
  const total = S.list.reduce((a, i) => a + Math.max(0, i.size || 0), 0);
  const parts = [];
  if (dirs.length) parts.push(`${dirs.length} ${plural(dirs.length, 'folder', 'folders')}`);
  if (files) parts.push(`${files} ${plural(files, 'file', 'files')}`);
  return `<div class="summary">${parts.join(', ')}${total ? ` · ${fmtSize(total)}` : ''}</div>`;
}

function renderGrid() {
  const top = [], folders = [], files = [];
  S.list.forEach((it, i) => (stickyOnTop() && it.sticky ? top : it.isDir ? folders : files).push([it, i]));
  const drag = !S.readOnly && S.route.view !== 'trash' ? 'draggable="true"' : '';
  const sortBtn = `<button class="sort-btn ${S.sort.dir < 0 ? 'desc' : ''}" data-a="sort-menu">${sortLabel()} ${icon('arrowUp')}</button>`;
  const folderTile = ([it, i]) => `
      <div class="folder item${cls(it)}" data-i="${i}" ${drag} title="${esc(it.name)}">
        ${CK}${icon('folder')}<div class="fmeta"><span class="name">${esc(it.name)}</span><span class="sub">${sizeText(it)}</span></div>
        ${badges(it)}
        <button class="icon-btn more" data-more title="More actions">${icon('more', 'sm')}</button>
      </div>`;
  const fileTile = ([it, i]) => {
    const t = typeOf(it), T = TYPES[t];
    let thumb;
    if (t === 'image' && S.route.view !== 'trash' && BROWSER_IMAGE.has(extOf(it.name))) {
      thumb = `<img loading="lazy" decoding="async" src="${thumbUrl(it)}" alt="" draggable="false">`;
    } else if (t === 'video' && S.videoThumbs && S.route.view !== 'trash') {
      // Frame from the server (ffmpeg); if there is none the plain tile shows through.
      thumb = `<span class="play" style="background:${T.color}">${icon('play')}</span>
        <img class="vthumb" loading="lazy" decoding="async" src="${thumbUrl(it)}" alt="" draggable="false" onerror="this.remove()">
        <span class="play on-thumb">${icon('play')}</span>`;
    } else {
      thumb = (t === 'video' ? `<span class="play" style="background:${T.color}">${icon('play')}</span>` : icon(T.icon, 'big-icon', `color:${T.color}`)) +
        (extOf(it.name) ? `<span class="ext-label">${esc(extOf(it.name).slice(0, 5))}</span>` : '');
    }
    const tint = t === 'image' ? '' : ` style="background:color-mix(in srgb, ${T.color} 10%, var(--surface-1))"`;
    return `
    <div class="card item${cls(it)}" data-i="${i}" ${drag} title="${esc(it.name)}">
      <div class="card-head">${CK}${typeIcon(it)}<span class="name">${esc(it.name)}</span>${badges(it)}
        <button class="icon-btn more" data-more title="More actions">${icon('more', 'sm')}</button></div>
      <div class="card-thumb"${tint}>${thumb}</div>
      <div class="meta"><span>${fmtDate(it.modTime)}</span><span>${fmtSize(it.size)}</span></div>
    </div>`;
  };
  // Folder tiles first, then file cards; the sort button goes to the first section.
  let html = '';
  const section = (title, list) => {
    if (!list.length) return;
    const dirs = list.filter(([it]) => it.isDir), rest = list.filter(([it]) => !it.isDir);
    html += `<div class="section-title">${title}${html ? '' : sortBtn}</div>`;
    if (dirs.length) html += `<div class="folders">${dirs.map(folderTile).join('')}</div>`;
    if (rest.length) html += `<div class="files">${rest.map(fileTile).join('')}</div>`;
  };
  section('Pinned', top);
  section('Folders', folders);
  section('Files', files);
  return html + summaryLine();
}

function cls(it) {
  let c = S.selected.has(itemKey(it)) ? ' selected' : '';
  if (S.clipboard?.mode === 'cut' && S.clipboard.paths.includes(it.path)) c += ' cut';
  return c;
}

function renderList() {
  const v = S.route.view;
  const showLoc = v !== 'drive';
  const th = (key, label, c = '') => {
    const on = S.sort.key === key && (v !== 'search' || S.searchSorted);
    return `<th class="sortable ${c} ${on ? 'on' : ''}" data-sort="${key}"><span>${label}${on ? icon('arrowUp', 'arrow' + (S.sort.dir < 0 ? ' desc' : '')) : ''}</span></th>`;
  };
  const drag = !S.readOnly && v !== 'trash' ? 'draggable="true"' : '';
  let html = `<div class="table-card"><table class="table"><thead><tr>
    ${th('name', 'Name', 'col-name')}
    ${showLoc ? `<th class="col-loc"><span>${v === 'trash' ? 'Original location' : 'Location'}</span></th>` : ''}
    ${th('modTime', v === 'trash' ? 'Date deleted' : 'Last modified', 'col-date')}
    <th class="col-type"><span>Type</span></th>
    ${th('size', 'Size', 'col-size')}
    <th class="col-actions"></th></tr></thead><tbody>`;
  html += S.list.map((it, i) => {
    const dir = dirname(it.path);
    const loc = showLoc ? `<td class="loc"><a href="${driveHash(dir)}" title="${esc(dir)}">${icon('folder', 'xs')}<span>${esc(dir === '/' ? 'My Drive' : basename(dir))}</span></a></td>` : '';
    const t = typeOf(it);
    const ext = extOf(it.name), kind = t === 'other' ? 'file' : TYPES[t].label.toLowerCase();
    const typeName = it.isDir ? 'Folder' : kind === ext ? ext.toUpperCase() : (ext ? ext.toUpperCase() + ' ' : '') + kind;
    return `<tr class="item${cls(it)}" data-i="${i}" ${drag}>
      <td class="name-cell" title="${esc(it.name)}"><div>${CK}${typeIcon(it)}<span class="nm">${esc(it.name)}</span>${badges(it)}</div></td>
      ${loc}<td class="date">${fmtDate(it.modTime)}</td><td class="type">${esc(typeName)}</td><td class="size">${sizeText(it)}</td>
      <td class="act"><button class="icon-btn more" data-more title="More actions">${icon('more', 'sm')}</button></td></tr>`;
  }).join('');
  return html + `</tbody></table>${summaryLine()}</div>`;
}

function updateSelection() {
  if (S.multi && !S.selected.size) S.multi = false;
  $('.content').classList.toggle('multi', S.multi);
  $$('.content .item').forEach(el => {
    const it = S.list[+el.dataset.i];
    if (it) el.classList.toggle('selected', S.selected.has(itemKey(it)));
  });
  renderToolbar();
  renderDetails();
}

// ---------- details panel ----------
let detailsSeq = 0;
function renderDetails() {
  const el = $('.details');
  el.classList.toggle('hidden', !S.details);
  if (!S.details) return;
  const sel = selectedItems();
  const seq = ++detailsSeq;
  let it = sel.length === 1 ? sel[0] : null;
  if (!it && S.route.view === 'drive' && !sel.length) {
    it = { name: S.route.path === '/' ? rootName() : basename(S.route.path), path: S.route.path, isDir: true, current: true };
  }
  const head = name => `<div class="d-head"><span class="nm">${name}</span><button class="icon-btn" data-a="details">${icon('close')}</button></div>`;
  if (!it) {
    el.innerHTML = head(sel.length ? `${sel.length} selected` : VIEWS[S.route.view].title) +
      `<div class="placeholder">${icon('info', '', 'width:48px;height:48px;color:var(--text-3)')}<br>${sel.length ? `Total file size: ${fmtSize(sel.reduce((a, b) => a + (b.size || 0), 0))}` : 'Select an item to see its details'}</div>`;
    return;
  }
  const t = typeOf(it);
  const thumb = t === 'image' && !it.trashId && BROWSER_IMAGE.has(extOf(it.name))
    ? `<img src="${thumbUrl(it)}" alt="">` : typeIcon(it, '');
  const rows = [
    ['Type', TYPES[t].label + (extOf(it.name) && !it.isDir ? ` (.${esc(extOf(it.name))})` : '')],
    ...(it.isDir ? [] : [['Size', `${fmtSize(it.size)} (${(it.size || 0).toLocaleString('en')} bytes)`]]),
    ['Location', esc(dirname(it.path))],
    ...(it.modTime ? [[it.trashId ? 'Deleted' : 'Modified', dfLong.format(new Date(it.modTime))]] : []),
  ];
  el.innerHTML = head(`${esc(it.name)}`) + `<div class="d-thumb">${thumb}</div><h4>File details</h4><dl class="d-rows">` +
    rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('') + '</dl>';
  if (it.trashId) return;
  api('GET', `/api/info?path=${enc(it.path)}`).then(d => {
    if (seq !== detailsSeq) return;
    const extra = [['Permissions', esc(d.mode)]];
    if (it.isDir) {
      extra.unshift(['Contents', `${d.files} ${plural(d.files, 'file', 'files')}, ${d.dirs} ${plural(d.dirs, 'folder', 'folders')}`]);
      extra.unshift(['Size', fmtSize(d.totalSize) + (d.partial ? '+' : '') +
        (d.totalSize >= 1024 ? ` <span class="muted">(${d.totalSize.toLocaleString('en')} bytes)</span>` : '')]);
      if (!it.modTime) extra.push(['Modified', dfLong.format(new Date(d.item.modTime))]);
    }
    $('.d-rows', el)?.insertAdjacentHTML('beforeend', extra.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join(''));
  }).catch(() => {});
}

// ---------- storage ----------
function fmtAgo(t) {
  const s = (Date.now() - new Date(t)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}
const fmtDur = sec => (sec < 60 ? `${sec.toFixed(1)} s` : `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s`);
const num = n => (n || 0).toLocaleString('en');

let usageTimer, wasIndexing = false;
async function loadUsage() {
  clearTimeout(usageTimer);
  if (S.share) return;
  try {
    S.usage = await api('GET', '/api/usage');
    renderStorage();
  } catch { /* ignore */ }
  const ix = S.usage?.index;
  const busy = ix && (!ix.ready || ix.scanning);
  if (busy) wasIndexing = true;
  else if (wasIndexing) { wasIndexing = false; reload(); } // folder sizes are known now
  usageTimer = setTimeout(loadUsage, busy ? 2500 : 60000);
}

const dfStamp = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function renderStorage() {
  const u = S.usage, el = $('.storage');
  if (!u || !el) return;
  const ix = u.index || {};
  const total = u.total || 0, used = u.used || 0;
  const pct = total ? (used / total) * 100 : 0;
  const mine = total && ix.ready ? (Math.min(ix.size, used) / total) * 100 : 0;
  const state = !ix.ready ? 'indexing' : ix.scanning ? 'scanning' : 'ok';
  const hasLast = ix.ready && ix.lastScan && new Date(ix.lastScan).getFullYear() > 2000;
  const status = state === 'ok' ? 'Indexed' : state === 'scanning' ? 'Re-indexing…' : 'Indexing…';
  const sub = !ix.ready ? `Indexing… ${num(ix.progress)} items`
    : ix.scanning ? `Re-indexing… ${num(ix.progress)} items`
    : `${num(ix.files)} files · ${num(ix.dirs)} folders`;
  const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  const pop = `<div class="st-pop" role="tooltip">
    <div class="st-pop-head"><span class="dot ${state}"></span><b>${status}</b></div>
    <dl>
      ${row('Last indexed', hasLast ? `${dfStamp.format(new Date(ix.lastScan))} <span class="muted">(${fmtAgo(ix.lastScan)})</span>` : 'Not yet')}
      ${hasLast ? row('Took', fmtDur(ix.duration)) : ''}
      ${state !== 'ok' ? row('Scanned so far', `${num(ix.progress)} items`) : ''}
      ${ix.ready ? row('Contents', `${num(ix.files)} files · ${num(ix.dirs)} folders`) + row('Size of files', fmtSize(ix.size)) : ''}
      ${u.ok ? row('Disk', `${fmtSize(used)} used of ${fmtSize(total)}`) + row('Free', fmtSize(u.free)) : ''}
      ${u.ok && total - used - u.free > total * 0.001 ? row('Reserved', `${fmtSize(total - used - u.free)} <span class="muted">(for root)</span>`) : ''}
    </dl>
  </div>`;
  el.className = 'storage' + (pct > 90 ? ' warn' : '');
  el.innerHTML = `
    <a class="st-head" href="#/drive"><span class="dot ${state}"></span><span class="st-name">${esc(u.name || 'Storage')}</span>${icon('info', 'xs st-info')}</a>
    ${u.ok ? `<div class="meter"><i class="other" style="width:${pct.toFixed(2)}%"></i><i class="mine" style="width:${mine.toFixed(2)}%"></i>
      <span>${fmtSize(used)} / ${fmtSize(total)} (${Math.round(pct)}%)</span></div>` : ''}
    <div class="st-sub">${sub}</div>${pop}`;
}

// ---------- starred (pinned) folders ----------
function togglePins() {
  S.pinsCollapsed = !S.pinsCollapsed;
  localStorage.setItem('gf.pinsCollapsed', S.pinsCollapsed ? '1' : '0');
  $('.pins').classList.toggle('collapsed', S.pinsCollapsed);
  $('.pins-toggle').classList.toggle('collapsed', S.pinsCollapsed);
}

async function loadPins() {
  if (S.share) return;
  try { S.pins = (await api('GET', '/api/pins')).pins || []; } catch { S.pins = []; }
  renderPins();
}

function renderPins() {
  const el = $('.pins');
  if (!el) return;
  if (!S.pins.length) { el.innerHTML = ''; return; }
  const cur = S.route.view === 'drive' ? S.route.path : null;
  el.innerHTML = S.pins.map((p, i) => `
    <a class="pin ${p.path === cur ? 'active' : ''} ${p.exists ? '' : 'missing'}" href="${driveHash(p.path)}" data-pin="${i}" data-drop="${esc(p.path)}"
       draggable="${S.readOnly ? 'false' : 'true'}" title="${esc(p.path)}${p.exists ? '' : ' (not found)'}">
      ${icon('folder', 'sm')}<span class="nm">${esc(p.name)}</span>
      ${S.readOnly ? '' : `<button class="icon-btn unpin" data-unpin="${i}" title="Unstar">${icon('close', 'xs')}</button>`}
    </a>`).join('');
}

async function pinPaths(paths, on) {
  try {
    await api('POST', '/api/pin', { paths, pinned: on });
    S.items.forEach(i => { if (paths.includes(i.path)) i.pinned = on; });
    await loadPins();
    renderContent();
    renderToolbar();
    if (S.route.view === 'starred') reload();
    toast(on ? (paths.length === 1 ? `“${basename(paths[0])}” added to Starred` : `${paths.length} folders added to Starred`) : 'Removed from Starred');
  } catch (e) { toast(e.message); }
}

// Pin to the top of its folder (S.pins / pinPaths above are the starred folders of the sidebar).
async function stickPaths(paths, on) {
  try {
    await api('POST', '/api/sticky', { paths, sticky: on });
    S.items.forEach(i => { if (paths.includes(i.path)) i.sticky = on; });
    S.anchor = -1; // the order changes, so a Shift-click must not use the old position
    render();
    toast(`${paths.length === 1 ? `“${basename(paths[0])}”` : `${paths.length} items`} ${on ? 'pinned to the top of the folder' : 'unpinned'}`);
  } catch (e) { toast(e.message); }
}

const PIN_TYPE = 'application/x-gfiles-pin';
function bindPins() {
  const el = $('.pins');
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-unpin]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    pinPaths([S.pins[+b.dataset.unpin].path], false);
  });
  el.addEventListener('contextmenu', e => {
    const a = e.target.closest('.pin');
    if (!a) return;
    e.preventDefault();
    const p = S.pins[+a.dataset.pin];
    const items = [{ label: 'Open', icon: 'folder', fn: () => { location.hash = driveHash(p.path); } }];
    if (!S.readOnly) items.push({ label: 'Unstar', icon: 'star', fn: () => pinPaths([p.path], false) });
    openMenu(items, { x: e.clientX, y: e.clientY });
  });
  let from = -1;
  const clear = () => $$('.pin', el).forEach(n => n.classList.remove('dragging', 'drop-before', 'drop-after'));
  el.addEventListener('dragstart', e => {
    const a = e.target.closest('.pin');
    if (!a) return;
    from = +a.dataset.pin;
    e.dataTransfer.setData(PIN_TYPE, String(from));
    e.dataTransfer.effectAllowed = 'move';
    a.classList.add('dragging');
  });
  el.addEventListener('dragend', () => { from = -1; clear(); });
  el.addEventListener('dragover', e => {
    if (from < 0) return;
    const a = e.target.closest('.pin');
    e.preventDefault();
    e.stopPropagation();
    if (!a) return;
    const r = a.getBoundingClientRect();
    $$('.pin', el).forEach(n => n.classList.remove('drop-before', 'drop-after'));
    a.classList.add(e.clientY > r.top + r.height / 2 ? 'drop-after' : 'drop-before');
  });
  el.addEventListener('drop', e => {
    if (from < 0) return;
    e.preventDefault();
    e.stopPropagation();
    const a = e.target.closest('.pin');
    if (a) {
      const r = a.getBoundingClientRect();
      let to = +a.dataset.pin + (e.clientY > r.top + r.height / 2 ? 1 : 0);
      if (to > from) to--;
      if (to !== from) {
        const list = S.pins.slice();
        const [m] = list.splice(from, 1);
        list.splice(to, 0, m);
        S.pins = list;
        renderPins();
        api('POST', '/api/pins/order', { paths: list.map(p => p.path) }).catch(err => toast(err.message));
      }
    }
    from = -1;
    clear();
  });
}

// ---------- shell events ----------
function bindShell() {
  const shell = $('.shell');
  shell.addEventListener('click', e => {
    const a = e.target.closest('[data-a]');
    if (!a) return;
    const act = a.dataset.a;
    if (act === 'pins-toggle') { e.preventDefault(); e.stopPropagation(); togglePins(); return; }
    if (act === 'download-all') { download(S.share.isDir ? [{ path: '/', isDir: true }] : S.items); return; }
    if (act === 'new') openNewMenu(a);
    else if (act === 'account') openAccountMenu(a);
    else if (act === 'refresh') { reload(); loadUsage(); }
    else if (act === 'details') { S.details = !S.details; localStorage.setItem('gf.details', S.details ? '1' : '0'); renderHead(); renderDetails(); }
    else if (act === 'sidebar') toggleSidebar();
    else if (act === 'empty-trash') emptyTrash();
    else if (act === 'filter') openFilterMenu(a);
    else if (act === 'filter-clear') { S.filter = ''; S.selected.clear(); render(); }
    else if (act === 'sort-menu') openSortMenu(a);
    else if (act === 'search-options') searchOptionsDialog();
    else if (act === 'search-clear') { location.hash = searchHash({ q: S.route.s.q }); }
  });
  const applyDensity = () => { $('.content').dataset.density = S.density; };
  applyDensity();
  $('.density input').addEventListener('input', e => {
    S.density = +e.target.value;
    localStorage.setItem('gf.density', S.density);
    applyDensity();
  });
  $('.view-toggle').addEventListener('click', e => {
    const b = e.target.closest('[data-layout]');
    if (!b) return;
    S.layout = b.dataset.layout;
    localStorage.setItem('gf.layout', S.layout);
    render();
  });
  $('.crumbs').addEventListener('click', e => {
    const b = e.target.closest('[data-crumb]');
    if (!b) return;
    if (b.classList.contains('last') && !S.readOnly) openNewMenu(b, true);
    else location.hash = driveHash(b.dataset.crumb);
  });
  $('.toolbar').addEventListener('click', e => {
    const b = e.target.closest('[data-sel]');
    if (b) return selectionAction(b.dataset.sel, b);
    const c = e.target.closest('[data-schip]');
    if (c) openSearchChip(c.dataset.schip, c);
  });

  // search box with live suggestions
  if (S.share) { bindContent(); bindDnD(); bindKeys(); return; }
  const form = $('.search'), input = $('input', form);
  form.onsubmit = e => {
    e.preventDefault();
    const act = $('.suggest .s-row.active');
    if (act) { act.click(); return; }
    doSearch(input.value);
  };
  input.addEventListener('input', () => suggest(input.value));
  input.addEventListener('focus', () => { if (input.value.trim()) suggest(input.value); });
  input.addEventListener('blur', () => setTimeout(closeSuggest, 150));
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSuggest(); input.blur(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const rows = $$('.suggest .s-row');
      if (!rows.length) return;
      e.preventDefault();
      let i = rows.findIndex(r => r.classList.contains('active'));
      rows[i]?.classList.remove('active');
      i = e.key === 'ArrowDown' ? (i + 1) % rows.length : (i <= 0 ? rows.length - 1 : i - 1);
      rows[i].classList.add('active');
    }
  });
  $('.clear', form).onclick = () => { input.value = ''; closeSuggest(); exitSearch(); };
  $('.suggest').addEventListener('mousedown', e => e.preventDefault());
  $('.suggest').addEventListener('click', e => {
    const row = e.target.closest('.s-row');
    if (!row) return;
    closeSuggest();
    if (row.dataset.all != null) return doSearch(input.value);
    const it = suggestItems[+row.dataset.k];
    if (!it) return;
    if (it.isDir) location.hash = driveHash(it.path);
    else openViewer([it], 0);
  });

  bindContent();
  bindDnD();
  bindKeys();
  window.addEventListener('focus', () => { if (!document.querySelector('.viewer, .scrim, .office') && !S.loading) reload(); });
  window.addEventListener('beforeunload', e => {
    if (uploads.active() || viewerDirty()) { e.preventDefault(); e.returnValue = ''; }
  });
}

function doSearch(q) {
  q = q.trim();
  closeSuggest();
  // A new search starts in the open folder and goes through everything below it.
  const base = S.route.view === 'search' ? S.route.s : { in: searchScope() };
  if (!q && !hasSearch({ ...base, q: '' })) return exitSearch();
  location.hash = searchHash({ ...base, q });
}
// The folder a new search covers ('' = all of My Drive).
function searchScope() {
  if (S.share) return '';
  const p = S.route.view === 'drive' ? S.route.path : '';
  return p && p !== '/' ? p : '';
}

function exitSearch() { if (S.route.view === 'search') location.hash = driveHash(S.lastDrivePath); }

let suggestSeq = 0, suggestTimer, suggestItems = [];
function closeSuggest() { $('.suggest')?.classList.add('hidden'); suggestSeq++; }
function suggest(q) {
  clearTimeout(suggestTimer);
  q = q.trim();
  if (!q) { closeSuggest(); return; }
  const seq = ++suggestSeq;
  suggestTimer = setTimeout(async () => {
    let d;
    try { d = await api('GET', searchApi({ q, in: S.route.view === 'search' ? S.route.s.in : searchScope() }, 8)); } catch { return; }
    if (seq !== suggestSeq) return;
    suggestItems = d.items || [];
    const box = $('.suggest');
    const rows = suggestItems.map((it, k) => {
      const dir = dirname(it.path);
      return `<div class="s-row" data-k="${k}">${typeIcon(it)}<span class="nm">${esc(it.name)}</span>
        <span class="loc">${esc(dir === '/' ? 'My Drive' : dir.slice(1))}</span><span class="sz">${sizeText(it)}</span></div>`;
    }).join('');
    box.innerHTML = (rows || '<div class="s-empty">No matches</div>') +
      `<div class="s-row s-all" data-all>${icon('search', 'sm')}<span class="nm">${d.total > suggestItems.length ? `See all ${num(d.total)} results` : 'Open search results'}</span><span class="kbd">Enter</span></div>`;
    box.classList.remove('hidden');
  }, 120);
}

function searchOptionsDialog() {
  const s = S.route.view === 'search' ? S.route.s : { q: $('.search input').value.trim() };
  const sel = (name, opts, cur) => `<select name="${name}" class="field">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(cur || '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const locs = [['', 'Anywhere']];
  if (S.lastDrivePath !== '/') locs.push([S.lastDrivePath, `Current folder (${basename(S.lastDrivePath)})`]);
  S.pins.filter(p => p.exists).forEach(p => locs.push([p.path, `★ ${p.name}`]));
  if (s.in && !locs.some(l => l[0] === s.in)) locs.push([s.in, s.in]);
  dialog(`<form class="dialog opts"><h2>Search options</h2>
    <label>Name contains<input class="field" name="q" value="${esc(s.q || '')}" placeholder="Part of a file or folder name" spellcheck="false"></label>
    <label>Type${sel('type', [['', 'Any type'], ...FILTER_TYPES.map(k => [k, typeLabel(k)])], s.type)}</label>
    <label>Modified${sel('days', [['', 'Any time'], ...Object.entries(SEARCH_DAYS)], s.days)}</label>
    <label>Size${sel('size', [['', 'Any size'], ...Object.entries(SEARCH_SIZES)], s.size)}</label>
    <label>Location${sel('in', locs, s.in)}</label>
    <p class="hint">Tip: you can also type <code>type:video</code>, <code>ext:pdf</code> or <code>in:/folder</code> right in the search box.</p>
    <div class="actions"><button type="button" class="btn text" data-reset>Reset</button><span class="grow"></span><button type="button" class="btn text" data-x>Cancel</button><button class="btn filled" type="submit">Search</button></div></form>`,
  (d, done) => {
    d.q.focus();
    $('[data-x]', d).onclick = () => done(null);
    $('[data-reset]', d).onclick = () => { d.reset(); for (const el of d.elements) if (el.name) el.value = ''; };
    d.onsubmit = e => {
      e.preventDefault();
      const ns = {};
      for (const k of ['q', 'type', 'days', 'size', 'in']) ns[k] = d[k].value.trim();
      done(ns);
    };
  }).then(ns => {
    if (!ns) return;
    if (!hasSearch(ns) && !ns.in) return exitSearch();
    location.hash = searchHash(ns);
  });
}

function toggleSidebar() {
  const sb = $('.sidebar');
  const open = !sb.classList.contains('open');
  sb.classList.toggle('open', open);
  $('.backdrop')?.remove();
  if (open) {
    const bd = document.createElement('div');
    bd.className = 'backdrop';
    bd.onclick = toggleSidebar;
    document.body.appendChild(bd);
  }
}

function openAccountMenu(anchor) {
  const items = [{ label: S.user + (S.readOnly ? ' (read-only)' : ''), icon: 'drive', disabled: true }, '-',
    { label: 'Settings', icon: 'settings', fn: settingsDialog }];
  if (!S.noAuth) items.push({ label: 'Sign out', icon: 'logout', fn: async () => { await api('POST', '/api/logout').catch(() => {}); location.hash = ''; showLogin(); } });
  openMenu(items, anchor, { alignRight: true });
}

function startMulti() {
  S.multi = true;
  updateSelection();
  toast('Click items to add or remove them. Press Esc or ✕ to finish.');
}

// Every change applies at once and is kept in this browser.
function settingsDialog() {
  const card = (name, v, cur, title, sub, art = '') => `<label class="radio-card ${art ? 'with-art' : ''}"><input type="radio" name="${name}" value="${v}" ${cur === v ? 'checked' : ''}>
    ${art}<span class="rc-dot"></span><span class="rc-text"><b>${title}</b><small>${sub}</small></span></label>`;
  const win = c => `<span class="tp-win ${c}"><i></i><span><b></b><b></b><b></b></span></span>`;
  const art = c => `<span class="theme-art">${c === 'system' ? win('light') + win('dark') : win(c)}</span>`;
  const theme = window.gfTheme.get(), click = S.openClick;
  dialog(`<form class="dialog settings">
    <div class="set-head"><h2>Settings</h2><button type="button" class="icon-btn" data-x title="Close">${icon('close')}</button></div>
    <div class="set-body">
      <section><h3>Theme</h3><div class="set-cards three">
        ${card('theme', 'system', theme, 'System', 'Same as the browser or OS', art('system'))}
        ${card('theme', 'light', theme, 'Light', 'Always light', art('light'))}
        ${card('theme', 'dark', theme, 'Dark', 'Always dark', art('dark'))}
      </div></section>
      <section><h3>Open files and folders with</h3><div class="set-cards">
        ${card('click', 'single', click, 'One click', 'A click opens the item. Ctrl/⌘- or Shift-click, the context menu or “Multiple select” select items.')}
        ${card('click', 'double', click, 'Double click', 'A click selects the item, a double click opens it.')}
      </div></section>
    </div>
    <div class="set-foot"><span>Saved in this browser</span><span class="set-version">GFiles ${esc(S.version || '')}</span></div></form>`,
  (d, done) => {
    $('[data-x]', d).onclick = () => done(null);
    d.onsubmit = e => { e.preventDefault(); done(null); };
    d.onchange = e => {
      if (e.target.name === 'theme') window.gfTheme.set(e.target.value);
      if (e.target.name === 'click') { S.openClick = e.target.value; localStorage.setItem('gf.openClick', S.openClick); }
    };
    $('input:checked', d).focus();
  });
}

function openNewMenu(anchor, here) {
  if (S.readOnly) return;
  const dir = S.route.view === 'drive' ? S.route.path : '/';
  const items = [
    { label: 'New file', icon: 'newFile', fn: () => newFile(dir) },
    { label: 'New folder', icon: 'newFolder', kbd: isMac ? '⌥C' : 'Alt+C', fn: () => newFolder(dir) },
    '-',
    { label: 'File upload', icon: 'upload', kbd: isMac ? '⌥U' : 'Alt+U', fn: () => pickFiles(dir, false) },
    { label: 'Folder upload', icon: 'folderUpload', kbd: isMac ? '⌥I' : 'Alt+I', fn: () => pickFiles(dir, true) },
  ];
  if (S.clipboard && S.route.view === 'drive') items.push('-', { label: `Paste (${objects(S.clipboard.paths.length)})`, icon: 'paste', kbd: isMac ? '⌘V' : 'Ctrl+V', fn: paste });
  if (here) items.push('-', { label: 'Download folder', icon: 'download', fn: () => download([{ path: dir, isDir: true }]) });
  openMenu(items, anchor);
}

function openFilterMenu(anchor) {
  openMenu(FILTER_TYPES.map(k => ({
    label: typeLabel(k), html: icon(TYPES[k].icon, '', `color:${TYPES[k].color}`),
    fn: () => { S.filter = k; S.selected.clear(); render(); },
  })), anchor);
}

function openSortMenu(anchor) {
  const mk = (key, label) => ({ label, icon: S.sort.key === key ? 'check' : 'blank', fn: () => setSort(key, S.sort.dir) });
  const v = S.route.view;
  openMenu([
    { label: 'Sort by', disabled: true, icon: 'blank' },
    mk('name', 'Name'),
    mk('modTime', v === 'trash' ? 'Date deleted' : 'Last modified'),
    mk('size', 'File size'),
    '-',
    { label: 'Ascending', icon: S.sort.dir > 0 ? 'check' : 'blank', fn: () => setSort(S.sort.key, 1) },
    { label: 'Descending', icon: S.sort.dir < 0 ? 'check' : 'blank', fn: () => setSort(S.sort.key, -1) },
  ], anchor, { alignRight: true });
}
function setSort(key, dir) {
  S.sort = { key, dir };
  if (S.route.view === 'search') S.searchSorted = true;
  localStorage.setItem('gf.sort', JSON.stringify(S.sort));
  render();
}

// ---------- content interaction ----------
let suppressClick = false;
function bindContent() {
  const el = $('.content');
  el.addEventListener('click', e => {
    if (suppressClick) { suppressClick = false; return; }
    if (S.route.view === 'shares') {
      if (e.target.closest('.loc a')) return;
      const c = e.target.closest('[data-share-copy]'), d = e.target.closest('[data-share-del]'), row = e.target.closest('.share-row');
      if (c) copyText(shareUrl(S.list[+c.dataset.shareCopy].share));
      else if (d) deleteShare(S.list[+d.dataset.shareDel].share);
      else if (row) { const it = S.list[+row.dataset.share]; shareDialog(it, it.share); }
      return;
    }
    const th = e.target.closest('th[data-sort]');
    if (th) {
      const key = th.dataset.sort;
      setSort(key, S.sort.key === key ? -S.sort.dir : (key === 'name' ? 1 : -1));
      return;
    }
    if (e.target.closest('.loc a')) return;
    if (e.target.closest('[data-a]')) return;
    const itemEl = e.target.closest('.item');
    if (!itemEl) { if (S.selected.size) { S.selected.clear(); updateSelection(); } return; }
    const i = +itemEl.dataset.i, it = S.list[i];
    if (e.target.closest('[data-more]')) {
      if (!S.selected.has(itemKey(it))) { S.selected = new Set([itemKey(it)]); S.anchor = i; updateSelection(); }
      openItemMenu(e.target.closest('[data-more]'));
      return;
    }
    if (S.multi) { clickSelect(i, { ctrlKey: true, shiftKey: e.shiftKey }); return; }
    if (S.openClick === 'single' && !e.ctrlKey && !e.metaKey && !e.shiftKey) { openItem(it); return; }
    clickSelect(i, e);
  });
  el.addEventListener('dblclick', e => {
    const itemEl = e.target.closest('.item');
    if (!itemEl || e.target.closest('[data-more]') || S.multi || S.openClick === 'single') return;
    openItem(S.list[+itemEl.dataset.i]);
  });
  el.addEventListener('contextmenu', e => {
    const itemEl = e.target.closest('.item');
    e.preventDefault();
    if (!itemEl) {
      if (S.selected.size) { S.selected.clear(); updateSelection(); }
      if (S.route.view === 'drive' && !S.readOnly) openNewMenu({ x: e.clientX, y: e.clientY });
      return;
    }
    const i = +itemEl.dataset.i, it = S.list[i];
    if (!S.selected.has(itemKey(it))) { S.selected = new Set([itemKey(it)]); S.anchor = i; updateSelection(); }
    openItemMenu({ x: e.clientX, y: e.clientY });
  });
  // thumbnails that fail to load fall back to an icon
  el.addEventListener('error', e => {
    if (e.target.tagName !== 'IMG') return;
    const card = e.target.closest('.item');
    const it = card && S.list[+card.dataset.i];
    if (!it) return;
    const T = TYPES[typeOf(it)];
    e.target.parentElement.style.background = `color-mix(in srgb, ${T.color} 9%, var(--surface))`;
    e.target.outerHTML = icon(T.icon, 'big-icon', `color:${T.color}`);
  }, true);
  bindMarquee(el);
}

function clickSelect(i, e) {
  const key = itemKey(S.list[i]);
  if (e.shiftKey && S.anchor >= 0) {
    const [a, b] = [Math.min(S.anchor, i), Math.max(S.anchor, i)];
    if (!(e.ctrlKey || e.metaKey)) S.selected.clear();
    for (let k = a; k <= b; k++) S.selected.add(itemKey(S.list[k]));
  } else if (e.ctrlKey || e.metaKey) {
    S.selected.has(key) ? S.selected.delete(key) : S.selected.add(key);
    S.anchor = i;
  } else {
    S.selected = new Set([key]);
    S.anchor = i;
  }
  updateSelection();
}

function bindMarquee(el) {
  let start = null, box = null, base = null, rects = null;
  el.addEventListener('mousedown', e => {
    if (e.button !== 0 || e.target.closest('.item, button, a, th, input')) return;
    const r = el.getBoundingClientRect();
    if (e.clientX > r.right - 14) return; // scrollbar
    start = { x: e.clientX - r.left, y: e.clientY - r.top + el.scrollTop };
    base = (e.ctrlKey || e.metaKey || e.shiftKey) ? new Set(S.selected) : new Set();
    rects = null;
  });
  window.addEventListener('mousemove', e => {
    if (!start) return;
    const r = el.getBoundingClientRect();
    const cur = { x: e.clientX - r.left, y: e.clientY - r.top + el.scrollTop };
    if (!box) {
      if (Math.abs(cur.x - start.x) + Math.abs(cur.y - start.y) < 6) return;
      box = document.createElement('div');
      box.className = 'marquee';
      el.appendChild(box);
      rects = $$('.item', el).map(it => {
        const b = it.getBoundingClientRect();
        return { i: +it.dataset.i, x1: b.left - r.left, y1: b.top - r.top + el.scrollTop, x2: b.right - r.left, y2: b.bottom - r.top + el.scrollTop };
      });
    }
    const x1 = Math.min(start.x, cur.x), y1 = Math.min(start.y, cur.y), x2 = Math.max(start.x, cur.x), y2 = Math.max(start.y, cur.y);
    Object.assign(box.style, { left: x1 + 'px', top: y1 + 'px', width: x2 - x1 + 'px', height: y2 - y1 + 'px' });
    const sel = new Set(base);
    for (const q of rects) if (q.x1 < x2 && q.x2 > x1 && q.y1 < y2 && q.y2 > y1) sel.add(itemKey(S.list[q.i]));
    S.selected = sel;
    $$('.item', el).forEach(n => n.classList.toggle('selected', sel.has(itemKey(S.list[+n.dataset.i]))));
    // autoscroll
    if (e.clientY > r.bottom - 30) el.scrollTop += 16;
    else if (e.clientY < r.top + 30) el.scrollTop -= 16;
  });
  window.addEventListener('mouseup', () => {
    if (box) { box.remove(); box = null; suppressClick = true; setTimeout(() => { suppressClick = false; }, 0); renderToolbar(); renderDetails(); }
    start = null;
  });
}

function openItem(it) {
  if (!it) return;
  if (it.trashId) { toast('To open this item, restore it from the trash', { action: S.readOnly ? null : { label: 'Restore', fn: () => restoreTrash([it]) } }); return; }
  if (it.isDir) { location.hash = driveHash(it.path); return; }
  if (isOffice(it)) { openOffice(it); return; }
  const files = S.list.filter(x => !x.isDir);
  openViewer(files, Math.max(0, files.findIndex(x => x.path === it.path)));
}

function openItemMenu(anchor) {
  const sel = selectedItems();
  if (!sel.length) return;
  const one = sel.length === 1 ? sel[0] : null;
  const v = S.route.view, ro = S.readOnly;
  let items;
  if (v === 'trash') {
    items = ro ? [] : [
      { label: 'Restore', icon: 'restore', fn: () => restoreTrash(sel) },
      { label: 'Delete forever', icon: 'trash', danger: true, fn: () => purgeTrash(sel) },
    ];
  } else {
    const dirs = sel.filter(i => i.isDir);
    const allPinned = dirs.length === sel.length && dirs.every(i => i.pinned);
    const owner = !S.share;
    items = [];
    if (one) {
      items.push({ label: 'Information', icon: 'info', fn: () => { S.details = true; localStorage.setItem('gf.details', '1'); renderHead(); renderDetails(); } });
      items.push({ label: 'Open', icon: one.isDir ? 'folder' : 'eye', fn: () => openItem(one) });
      if (v !== 'drive' && owner) items.push({ label: 'Show location', icon: 'folder', fn: () => { location.hash = driveHash(dirname(one.path)); } });
      items.push('-');
    }
    if (one && !ro) items.push({ label: 'Rename', icon: 'edit', kbd: 'F2', fn: () => rename(one) });
    items.push({ label: 'Download', icon: 'download', fn: () => download(sel) });
    if (!ro) items.push({ label: 'Move', icon: 'move', fn: () => moveDialog(sel, false) });
    if (owner && !ro && dirs.length === sel.length) items.push({ label: allPinned ? 'Unstar' : 'Star', icon: 'star', kbd: 'S', fn: () => pinPaths(dirs.map(d => d.path), !allPinned) });
    const allSticky = sel.every(i => i.sticky);
    if (owner && !ro) items.push({ label: allSticky ? 'Unpin' : 'Pin', icon: 'pin', kbd: 'P', fn: () => stickPaths(sel.map(i => i.path), !allSticky) });
    if (owner && !ro && one) items.push({ label: one.shared ? 'Manage share link' : 'Create share link', icon: 'link', fn: () => shareDialog(one) });
    if (owner) items.push({ label: 'Copy path', icon: 'copy', fn: () => copyText(sel.map(s => s.path).join('\n')) });
    if (owner && !ro && S.archives) {
      items.push({ label: 'Compress', icon: 'archive', fn: () => compressDialog(sel) });
      if (one && !one.isDir && ARCHIVE_RE.test(one.name)) items.push({ label: 'Extract', icon: 'unarchive', fn: () => extractDialog(one) });
    }
    if (owner && !ro && one) items.push({ label: 'Permissions', icon: 'lock', fn: () => permsDialog(one) });
    if (!S.multi && S.list.length > 1) items.push({ label: 'Multiple select', icon: 'checklist', fn: startMulti });
    if (!ro) items.push('-', { label: 'Move to trash', icon: 'trash', kbd: 'Delete', fn: () => trash(sel) });
  }
  if (items.length) openMenu(items, anchor);
}

function selectionAction(act, btn) {
  const sel = selectedItems();
  switch (act) {
    case 'clear': S.selected.clear(); updateSelection(); break;
    case 'all': S.selected = new Set(S.list.map(itemKey)); if (S.list.length > 1) S.multi = true; updateSelection(); break;
    case 'download': download(sel); break;
    case 'move': moveDialog(sel, false); break;
    case 'delete': trash(sel); break;
    case 'rename': rename(sel[0]); break;
    case 'share': shareDialog(sel[0]); break;
    case 'pin': pinPaths(sel.map(i => i.path), !sel.every(i => i.pinned)); break;
    case 'sticky': stickPaths(sel.map(i => i.path), !sel.every(i => i.sticky)); break;
    case 'more': openItemMenu(btn); break;
    case 'restore': restoreTrash(sel); break;
    case 'purge': purgeTrash(sel); break;
  }
}

// ---------- keyboard ----------
function bindKeys() {
  document.addEventListener('keydown', e => {
    if (document.querySelector('.viewer, .scrim')) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const mod = e.ctrlKey || e.metaKey;
    if ($('.menu')) { if (e.key === 'Escape') closeMenus(); return; }
    const sel = selectedItems();
    if (e.key === '/' && !S.share) { e.preventDefault(); $('.search input').focus(); return; }
    if (e.key === 'Escape') { if (S.selected.size) { S.selected.clear(); updateSelection(); } return; }
    if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); S.selected = new Set(S.list.map(itemKey)); updateSelection(); return; }
    if (e.key === 'Enter' && sel.length === 1) { openItem(sel[0]); return; }
    if (e.key === 'Backspace' && !sel.length && S.route.view === 'drive' && S.route.path !== '/') { location.hash = driveHash(dirname(S.route.path)); return; }
    if (S.readOnly) return;
    if (e.altKey && !mod) {
      const dir = S.route.view === 'drive' ? S.route.path : '/';
      const k = e.code;
      if (k === 'KeyC') { e.preventDefault(); newFolder(dir); return; }
      if (k === 'KeyU') { e.preventDefault(); pickFiles(dir, false); return; }
      if (k === 'KeyI') { e.preventDefault(); pickFiles(dir, true); return; }
    }
    if (S.route.view === 'trash') {
      if ((e.key === 'Delete' || (isMac && mod && e.key === 'Backspace')) && sel.length) purgeTrash(sel);
      return;
    }
    if ((e.key === 'Delete' || (isMac && mod && e.key === 'Backspace')) && sel.length) { e.preventDefault(); trash(sel); return; }
    if (e.key === 'F2' && sel.length === 1) { e.preventDefault(); rename(sel[0]); return; }
    if (mod && e.key.toLowerCase() === 'c' && sel.length) { setClipboard('copy', sel); return; }
    if (mod && e.key.toLowerCase() === 'x' && sel.length) { setClipboard('cut', sel); return; }
    if (mod && e.key.toLowerCase() === 'v' && S.clipboard && S.route.view === 'drive') { e.preventDefault(); paste(); return; }
    if (e.key.toLowerCase() === 's' && !mod && !S.share && sel.length && sel.every(i => i.isDir)) pinPaths(sel.map(i => i.path), !sel.every(i => i.pinned));
    if (e.key.toLowerCase() === 'p' && !mod && !S.share && sel.length) stickPaths(sel.map(i => i.path), !sel.every(i => i.sticky));
  });
}

function setClipboard(mode, sel) {
  S.clipboard = { mode, paths: sel.map(i => i.path) };
  toast(`${objects(sel.length)} ${mode === 'cut' ? 'cut' : 'copied'}. Open a folder and press ${isMac ? '⌘' : 'Ctrl+'}V`);
  if (mode === 'cut') renderContent();
}
async function paste() {
  const cb = S.clipboard;
  if (!cb) return;
  const copy = cb.mode === 'copy';
  await moveTo(cb.paths, S.route.path, copy);
  if (!copy) S.clipboard = null;
}

// ---------- drag & drop ----------
const DND_TYPE = 'application/x-gfiles';
let dragPaths = null;
function bindDnD() {
  const main = $('#main');
  const content = $('.content');
  document.addEventListener('dragstart', e => {
    const itemEl = e.target.closest?.('.content .item');
    if (!itemEl) return;
    const i = +itemEl.dataset.i, it = S.list[i];
    if (!S.selected.has(itemKey(it))) { S.selected = new Set([itemKey(it)]); S.anchor = i; updateSelection(); }
    dragPaths = selectedItems().map(x => x.path);
    e.dataTransfer.setData(DND_TYPE, JSON.stringify(dragPaths));
    e.dataTransfer.setData('text/plain', dragPaths.join('\n'));
    e.dataTransfer.effectAllowed = 'copyMove';
    const ghost = document.createElement('div');
    ghost.style.cssText = 'position:absolute;top:-1000px;left:-1000px;padding:10px 16px;border-radius:12px;background:var(--selected);color:var(--selected-text);font:500 14px var(--font);box-shadow:var(--shadow-2);display:flex;gap:10px;align-items:center;max-width:280px';
    ghost.innerHTML = dragPaths.length === 1 ? `${typeIcon(it)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(it.name)}</span>` : `${icon('copy', 'sm')}${objects(dragPaths.length)}`;
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 20, 20);
    setTimeout(() => ghost.remove(), 0);
  });
  document.addEventListener('dragend', () => { dragPaths = null; clearDropTargets(); });

  const dropTargetOf = e => {
    const t = e.target.closest?.('[data-drop], .content .item');
    if (!t) return null;
    if (t.matches('.item')) {
      const it = S.list[+t.dataset.i];
      if (!it || !it.isDir || it.trashId) return null;
      if (dragPaths && dragPaths.includes(it.path)) return null;
      return { el: t, path: it.path };
    }
    return { el: t, path: t.dataset.drop };
  };
  const isFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files') && !dragPaths;

  let overlayDepth = 0;
  document.addEventListener('dragover', e => {
    if (S.readOnly) return;
    if (!dragPaths && !isFiles(e)) return;
    const t = dropTargetOf(e);
    clearDropTargets();
    if (t) {
      e.preventDefault();
      t.el.classList.add('drop-target');
      e.dataTransfer.dropEffect = dragPaths && (e.altKey || e.ctrlKey) ? 'copy' : dragPaths ? 'move' : 'copy';
    } else if (isFiles(e) && main.contains(e.target) && S.route.view === 'drive') {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  });
  main.addEventListener('dragenter', e => {
    if (!isFiles(e) || S.readOnly || S.route.view !== 'drive') return;
    if (overlayDepth++ === 0) {
      const name = S.route.path === '/' ? rootName() : basename(S.route.path);
      main.insertAdjacentHTML('beforeend', `<div class="drop-overlay"><div>${icon('upload')}Drop files to upload them to “${esc(name)}”</div></div>`);
    }
  });
  main.addEventListener('dragleave', e => {
    if (!isFiles(e) || S.readOnly) return;
    if (--overlayDepth <= 0) { overlayDepth = 0; $('.drop-overlay')?.remove(); }
  });
  document.addEventListener('drop', async e => {
    overlayDepth = 0;
    $('.drop-overlay')?.remove();
    if (S.readOnly) return;
    const t = dropTargetOf(e);
    clearDropTargets();
    if (dragPaths) {
      if (!t) return;
      e.preventDefault();
      const paths = dragPaths;
      dragPaths = null;
      await moveTo(paths, t.path, e.altKey || e.ctrlKey);
      return;
    }
    if (!e.dataTransfer?.types.includes('Files')) return;
    const dest = t ? t.path : (main.contains(e.target) && S.route.view === 'drive' ? S.route.path : null);
    if (dest == null) return;
    e.preventDefault();
    const files = await collectDropped(e.dataTransfer);
    if (files.length) uploads.add(files, dest);
  });
  content.addEventListener('dragleave', e => { if (!content.contains(e.relatedTarget)) clearDropTargets(); });
}
function clearDropTargets() { $$('.drop-target').forEach(n => n.classList.remove('drop-target')); }

async function collectDropped(dt) {
  const entries = Array.from(dt.items || []).map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!entries.length) return Array.from(dt.files).map(f => ({ file: f, rel: f.name }));
  const out = [];
  const readAll = reader => new Promise(res => {
    const acc = [];
    const next = () => reader.readEntries(batch => { if (!batch.length) res(acc); else { acc.push(...batch); next(); } }, () => res(acc));
    next();
  });
  async function walk(entry, prefix) {
    if (entry.isFile) {
      const file = await new Promise(res => entry.file(res, () => res(null)));
      if (file) out.push({ file, rel: prefix + file.name });
    } else if (entry.isDirectory) {
      const children = await readAll(entry.createReader());
      for (const c of children) await walk(c, prefix + entry.name + '/');
    }
  }
  for (const en of entries) await walk(en, '');
  return out;
}

// ---------- file operations ----------
function download(items) {
  if (items.length === 1 && !items[0].isDir) {
    triggerDownload(rawUrl(items[0].path, '&download=1'));
  } else {
    triggerDownload(U('/api/zip?' + items.map(i => 'path=' + enc(i.path)).join('&')));
    toast('Preparing download…');
  }
}
function triggerDownload(url) {
  const a = document.createElement('a');
  a.href = url;
  a.download = '';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function newFolder(dir) {
  const name = await promptDialog('New folder', 'Untitled folder');
  if (!name) return;
  try {
    await api('POST', '/api/mkdir', { dir, name });
    if (S.route.view === 'drive' && S.route.path === dir) {
      await reload();
      selectByPath(joinPath(dir, name));
    }
  } catch (e) { toast(e.message); }
}

async function newFile(dir) {
  const name = await promptDialog('New file', 'Untitled.txt', { selectStem: true, hint: 'Type any name with the extension you need, e.g. notes.md, script.sh, data.json' });
  if (!name) return;
  try {
    const it = await api('POST', '/api/newfile', { dir, name });
    if (S.route.view === 'drive' && S.route.path === dir) { await reload(); selectByPath(it.path); }
    if (isTextual(it) || typeOf(it) === 'other') openViewer([it], 0, true);
  } catch (e) { toast(e.message); }
}

async function rename(it) {
  const name = await promptDialog('Rename', it.name, { selectStem: !it.isDir, ok: 'OK' });
  if (!name || name === it.name) return;
  try {
    const res = await api('POST', '/api/rename', { path: it.path, name });
    await reload();
    if (it.isDir) loadPins();
    selectByPath(res.path);
  } catch (e) { toast(e.message); }
}

async function duplicate(items) {
  const byDir = {};
  items.forEach(i => (byDir[dirname(i.path)] ||= []).push(i.path));
  try {
    for (const [dir, paths] of Object.entries(byDir)) await api('POST', '/api/move', { paths, dest: dir, copy: true });
    toast(`${plural(items.length, 'Copy', 'Copies')} created`);
    reload();
    loadUsage();
  } catch (e) { toast(e.message); }
}

async function trash(items) {
  if (!items.length) return;
  try {
    const res = await api('POST', '/api/delete', { paths: items.map(i => i.path) });
    S.selected.clear();
    await reload();
    loadUsage();
    if (items.some(i => i.isDir)) loadPins();
    if (res.errors?.length) { toast(res.errors.join('; ')); return; }
    const ids = res.trashIds;
    toast(items.length === 1 ? `“${items[0].name}” moved to trash` : `${objects(items.length)} moved to trash`, {
      action: S.share ? null : { label: 'Undo', fn: async () => { await api('POST', '/api/trash/restore', { ids }); reload(); toast('Action undone'); } },
    });
  } catch (e) { toast(e.message); }
}

async function restoreTrash(items) {
  try {
    const res = await api('POST', '/api/trash/restore', { ids: items.map(i => i.trashId) });
    S.selected.clear();
    await reload();
    if (res.errors?.length) toast(res.errors.join('; '));
    else toast(`${objects(res.restored.length)} restored`, res.restored.length === 1 ? { action: { label: 'Show', fn: () => { location.hash = driveHash(dirname(res.restored[0])); } } } : {});
  } catch (e) { toast(e.message); }
}

async function purgeTrash(items) {
  const ok = await confirmDialog('Delete forever?', items.length === 1 ? `“${esc(items[0].name)}” will be deleted forever. You can’t undo this action.` : `${objects(items.length)} will be deleted forever. You can’t undo this action.`, 'Delete forever');
  if (!ok) return;
  try {
    await api('POST', '/api/trash/delete', { ids: items.map(i => i.trashId) });
    S.selected.clear();
    await reload();
    loadUsage();
    toast('Deleted forever');
  } catch (e) { toast(e.message); }
}

async function emptyTrash() {
  const ok = await confirmDialog('Empty trash?', 'All items in the trash will be deleted forever. You can’t undo this action.', 'Empty trash');
  if (!ok) return;
  try {
    await api('POST', '/api/trash/empty');
    await reload();
    loadUsage();
    toast('Trash emptied');
  } catch (e) { toast(e.message); }
}

async function moveTo(paths, dest, copy) {
  paths = paths.filter(p => copy || dirname(p) !== dest);
  if (!paths.length) return;
  try {
    const res = await api('POST', '/api/move', { paths, dest, copy });
    S.selected.clear();
    await reload();
    if (!copy) loadPins();
    if (copy) loadUsage();
    const destName = dest === '/' ? rootName() : basename(dest);
    if (res.errors?.length) toast(res.errors.join('; '));
    else toast(`${objects(res.items.length)} ${copy ? 'copied' : 'moved'} to “${destName}”`, { action: { label: 'Open', fn: () => { location.hash = driveHash(dest); } } });
  } catch (e) { toast(e.message); }
}

function selectByPath(p) {
  const i = S.list.findIndex(x => x.path === p);
  if (i < 0) return;
  S.selected = new Set([itemKey(S.list[i])]);
  S.anchor = i;
  updateSelection();
  $(`.content .item[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
}

function copyText(t) {
  navigator.clipboard?.writeText(t).then(() => toast('Copied to clipboard'), () => toast(t));
}

// ---------- uploads ----------
function pickFiles(dir, folder) {
  const input = $(folder ? '#folder-input' : '#file-input');
  input.value = '';
  input.onchange = () => {
    const files = Array.from(input.files).map(f => ({ file: f, rel: f.webkitRelativePath || f.name }));
    if (files.length) uploads.add(files, dir);
  };
  input.click();
}

const uploads = (() => {
  const queue = [];
  let running = 0, collapsed = false, el = null;
  const LIMIT = 3;
  const active = () => queue.some(u => u.status === 'queued' || u.status === 'uploading');

  function add(files, dir) {
    for (const f of files) queue.push({ file: f.file, rel: f.rel, dir, status: 'queued', loaded: 0, xhr: null, error: '' });
    collapsed = false;
    draw();
    pump();
  }
  function pump() {
    while (running < LIMIT) {
      const u = queue.find(x => x.status === 'queued');
      if (!u) break;
      start(u);
    }
    if (!active()) finished();
  }
  function start(u) {
    running++;
    u.status = 'uploading';
    const xhr = new XMLHttpRequest();
    u.xhr = xhr;
    const q = `dir=${enc(u.dir)}&name=${enc(u.rel)}&mtime=${u.file.lastModified || 0}`;
    xhr.open('POST', U('/api/upload?' + q));
    xhr.setRequestHeader('X-Requested-With', 'gfiles');
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = e => { u.loaded = e.loaded; drawSoon(); };
    xhr.onload = () => {
      if (xhr.status === 401) { showLogin(); }
      if (xhr.status >= 200 && xhr.status < 300) u.status = 'done';
      else { u.status = 'error'; try { u.error = JSON.parse(xhr.responseText).error; } catch { u.error = xhr.statusText; } }
      end(u);
    };
    xhr.onerror = () => { u.status = 'error'; u.error = 'Network error'; end(u); };
    xhr.onabort = () => { u.status = 'cancelled'; end(u); };
    xhr.send(u.file);
  }
  function end(u) {
    running--;
    u.xhr = null;
    draw();
    pump();
  }
  let reloadTimer;
  function finished() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => { if (S.route.view !== 'trash') reload(); loadUsage(); }, 150);
  }
  let raf = 0;
  function drawSoon() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
  function cancelAll() {
    queue.forEach(u => { if (u.status === 'queued') u.status = 'cancelled'; u.xhr?.abort(); });
    draw();
  }
  function close() {
    if (active()) { cancelAll(); }
    queue.length = 0;
    el?.remove();
    el = null;
  }
  function ring(p) {
    const c = 2 * Math.PI * 9;
    return `<svg class="ring" viewBox="0 0 22 22"><circle class="bg" cx="11" cy="11" r="9"/><circle class="fg" cx="11" cy="11" r="9" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}"/></svg>`;
  }
  function draw() {
    if (!queue.length) { el?.remove(); el = null; return; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'uploads';
      document.body.appendChild(el);
      el.addEventListener('click', e => {
        const a = e.target.closest('[data-u]')?.dataset.u;
        if (a === 'toggle') { collapsed = !collapsed; draw(); }
        else if (a === 'close') close();
        else if (a === 'cancel') cancelAll();
        else if (a === 'open') { const u = queue[+e.target.closest('[data-idx]').dataset.idx]; if (u) location.hash = driveHash(joinPath(u.dir, u.rel).split('/').slice(0, -1).join('/') || '/'); }
      });
    }
    const done = queue.filter(u => u.status === 'done').length;
    const errs = queue.filter(u => u.status === 'error').length;
    const act = active();
    const total = queue.reduce((a, u) => a + (u.status === 'cancelled' ? 0 : u.file.size), 0);
    const loaded = queue.reduce((a, u) => a + (u.status === 'done' ? u.file.size : u.status === 'uploading' ? u.loaded : 0), 0);
    const title = act ? `Uploading ${objects(queue.length - done - errs - queue.filter(u => u.status === 'cancelled').length)}` :
      `${objects(done)} uploaded${errs ? `, ${errs} failed` : ''}`;
    const rows = queue.slice(-200).map((u, k) => {
      const idx = queue.length - Math.min(queue.length, 200) + k;
      const it = { name: u.file.name, isDir: false };
      let st;
      if (u.status === 'done') st = `<span class="ok">${icon('check', 'sm')}</span>`;
      else if (u.status === 'error') st = `<span class="err" title="${esc(u.error)}">${icon('error', 'sm')}</span>`;
      else if (u.status === 'cancelled') st = `<span style="color:var(--text-3)">${icon('close', 'sm')}</span>`;
      else st = ring(u.file.size ? u.loaded / u.file.size : 0);
      return `<div class="u-row" data-idx="${idx}" ${u.status === 'done' ? 'data-u="open" style="cursor:pointer"' : ''} title="${esc(u.rel)}${u.error ? ' — ' + esc(u.error) : ''}">${typeIcon(it)}<span class="nm">${esc(u.file.name)}</span><span class="st">${st}</span></div>`;
    }).join('');
    el.innerHTML = `
      <div class="u-head"><span>${title}</span>
        <button class="icon-btn" data-u="toggle" title="${collapsed ? 'Expand' : 'Minimize'}">${icon('dropdown', '', collapsed ? 'transform:rotate(180deg)' : '')}</button>
        <button class="icon-btn" data-u="close" title="Close">${icon('close')}</button></div>
      ${collapsed ? '' : `${act ? `<div class="u-sub"><span>${fmtSize(loaded)} of ${fmtSize(total)}</span><button class="btn text" data-u="cancel">Cancel</button></div>` : ''}<div class="u-list">${rows}</div>`}`;
  }
  return { add, active };
})();

// ---------- background jobs: compress, extract, recursive permissions ----------
const jobs = (() => {
  const VERB = { compress: ['Compressing', 'Compressed'], extract: ['Extracting', 'Extracted'], perms: ['Changing permissions', 'Permissions changed'] };
  const ICON = { compress: 'archive', extract: 'unarchive', perms: 'lock' };
  const shown = new Map(); // id -> last known state of the jobs in the panel
  let el = null, collapsed = false, timer = 0;
  const live = j => j.state === 'queued' || j.state === 'running';

  function add(j) { shown.set(j.id, j); collapsed = false; draw(); poll(400); }
  function poll(ms) { clearTimeout(timer); timer = setTimeout(tick, ms); }
  // After a page reload: pick up what is still running.
  async function resume() {
    try { (await api('GET', '/api/jobs')).jobs.filter(live).forEach(j => shown.set(j.id, j)); } catch { return; }
    if (shown.size) { draw(); poll(700); }
  }
  async function tick() {
    let list;
    try { list = (await api('GET', '/api/jobs')).jobs; } catch { if (S.user) poll(3000); return; }
    const now = new Map(list.map(j => [j.id, j]));
    let finished = false;
    for (const [id, old] of shown) {
      if (!live(old)) continue;
      const j = now.get(id) || { ...old, state: 'error', error: 'Interrupted: the server was restarted' };
      shown.set(id, j);
      if (!live(j)) {
        finished = true;
        if (j.needPassword) askPassword(j);
      }
    }
    draw();
    if (finished) { if (S.route.view !== 'trash') reload(); loadUsage(); }
    if ([...shown.values()].some(live)) poll(700);
  }
  async function askPassword(j) {
    const pw = await dialog(`<form class="dialog"><h2>Password needed</h2><p>“${esc(j.name)}” is protected with a password.</p>
      <input class="field" type="password" autocomplete="off" placeholder="Archive password">
      <div class="actions"><button type="button" class="btn text" data-x>Cancel</button><button class="btn filled" type="submit">Extract</button></div></form>`,
    (d, done) => {
      $('input', d).focus();
      $('[data-x]', d).onclick = () => done(null);
      d.onsubmit = e => { e.preventDefault(); done($('input', d).value || null); };
    });
    if (!pw) return;
    shown.delete(j.id);
    extract(j.path, j.here, pw);
  }
  function sub(j) {
    if (j.state === 'queued') return 'Waiting…';
    if (j.state === 'cancelled') return 'Cancelled';
    if (j.state === 'error') return j.error;
    if (j.state === 'done') return VERB[j.kind][1] + (j.skipped ? `, ${j.skipped} unreadable ${plural(j.skipped, 'item', 'items')} skipped` : '');
    if (!j.total) return VERB[j.kind][0] + '…';
    const f = j.unit === 'bytes' ? fmtSize : num;
    return `${VERB[j.kind][0]} · ${Math.round(share(j) * 100)}% · ${f(Math.min(j.done, j.total))} of ${f(j.total)}`;
  }
  const share = j => (j.total ? Math.min(1, j.done / j.total) : 0);
  function close() {
    for (const [id, j] of shown) if (!live(j)) shown.delete(id);
    draw();
  }
  function draw() {
    if (!shown.size) { el?.remove(); el = null; return; }
    if (!el?.isConnected) {
      el = document.createElement('div');
      el.className = 'uploads jobs';
      document.body.appendChild(el);
      el.addEventListener('click', e => {
        const a = e.target.closest('[data-j]');
        if (!a) return;
        const j = shown.get(a.closest('[data-id]')?.dataset.id);
        if (a.dataset.j === 'toggle') { collapsed = !collapsed; draw(); }
        else if (a.dataset.j === 'close') close();
        else if (a.dataset.j === 'cancel') api('POST', '/api/jobs/cancel', { id: j.id }).then(() => poll(100)).catch(err => toast(err.message));
        else if (a.dataset.j === 'password') askPassword(j);
        else if (a.dataset.j === 'open') location.hash = driveHash(j.dir);
      });
    }
    const list = [...shown.values()], act = list.filter(live).length;
    const errs = list.filter(j => j.state === 'error').length;
    const title = act ? `${act} ${plural(act, 'task', 'tasks')} running` : errs ? `Finished, ${errs} failed` : 'Finished';
    el.innerHTML = `
      <div class="u-head"><span>${title}</span>
        <button class="icon-btn" data-j="toggle" title="${collapsed ? 'Expand' : 'Minimize'}">${icon('dropdown', '', collapsed ? 'transform:rotate(180deg)' : '')}</button>
        ${act ? '' : `<button class="icon-btn" data-j="close" title="Close">${icon('close')}</button>`}</div>
      ${collapsed ? '' : `<div class="u-list">${list.slice().reverse().map(j => `
        <div class="j-row ${j.state}" data-id="${j.id}">${icon(ICON[j.kind], 'sm')}
          <div class="j-text" ${j.state === 'done' ? 'data-j="open"' : ''} title="${esc(j.name)}"><span class="nm">${esc(j.name)}</span><small>${esc(sub(j))}</small>
          ${live(j) ? `<i class="j-bar ${j.total ? '' : 'wait'}"><b style="width:${(share(j) * 100).toFixed(1)}%"></b></i>` : ''}</div>
          ${live(j) ? `<button class="icon-btn" data-j="cancel" title="Cancel">${icon('close', 'sm')}</button>`
            : j.needPassword ? '<button class="btn text" data-j="password">Password</button>'
            : j.state === 'done' ? `<span class="ok">${icon('check', 'sm')}</span>` : j.state === 'error' ? `<span class="err">${icon('error', 'sm')}</span>` : ''}
        </div>`).join('')}</div>`}`;
  }
  async function start(url, body) {
    try { const r = await api('POST', url, body); add(r.job || r); } catch (e) { toast(e.message); }
  }
  const extract = (path, here, password = '') => start('/api/archive/extract', { path, here, password });
  return { add, resume, extract, compress: body => start('/api/archive/create', body) };
})();

// Same list as archiveExts in archive.go.
const ARCHIVE_RE = /.\.(tar(\.(gz|bz2|xz|zst))?|t[gbx]z|tbz2|tzst|zip|7z|rar|iso|jar|apk|gz|bz2)$/i;
const ARCHIVE_FORMATS = {
  zip: ['ZIP', 'Opens everywhere'],
  '7z': ['7Z', 'Smallest, but slow'],
  'tar.gz': ['TAR.GZ', 'Usual for Linux'],
  tar: ['TAR', 'No compression'],
};
const ARCHIVE_LEVELS = { store: 'None', fast: 'Fast', normal: 'Normal', best: 'Best' };
const segmented = (name, opts, cur) => `<div class="seg">${Object.entries(opts).map(([v, l]) =>
  `<label><input type="radio" name="${name}" value="${v}" ${v === cur ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;

function compressDialog(items) {
  const last = JSON.parse(localStorage.getItem('gf.archive') || '{}');
  const fmt = ARCHIVE_FORMATS[last.format] ? last.format : 'zip', lvl = ARCHIVE_LEVELS[last.level] ? last.level : 'normal';
  const one = items.length === 1 ? items[0] : null;
  const dir = dirname(items[0].path);
  const stem = one ? (one.isDir ? one.name : one.name.replace(/(.)\.[^.]*$/, '$1')) : dir === '/' ? 'Archive' : basename(dir);
  const size = items.every(i => i.size >= 0) ? fmtSize(items.reduce((n, i) => n + i.size, 0)) : '';
  dialog(`<form class="dialog tool"><h2>Compress</h2>
    <p class="t-sub">${one ? `“${esc(one.name)}”` : objects(items.length)}${size ? ` · ${size}` : ''}</p>
    <h3>Archive name</h3>
    <div class="name-ext"><input class="field" name="stem" value="${esc(stem)}" spellcheck="false" autocomplete="off"><span></span></div>
    <h3>Format</h3>
    <div class="fmt-cards">${Object.entries(ARCHIVE_FORMATS).map(([v, [t, s]]) => `<label class="fmt"><input type="radio" name="format" value="${v}" ${v === fmt ? 'checked' : ''}><b>${t}</b><small>${s}</small></label>`).join('')}</div>
    <div class="lvl"><h3>Compression</h3>${segmented('level', ARCHIVE_LEVELS, lvl)}
      <p class="hint"></p></div>
    <p class="t-dest">${icon('folder', 'xs')}<span>Saved to ${dir === '/' ? 'My Drive' : esc(dir)}</span></p>
    <div class="actions"><button type="button" class="btn text" data-x>Cancel</button><button class="btn filled" type="submit">Compress</button></div></form>`,
  (d, done) => {
    const HINT = { store: 'Only packs the files together: instant, good for photos and video.', fast: 'Quick, slightly bigger archive.', normal: 'Balance of speed and size.', best: 'Smallest archive, takes longer.' };
    const sync = () => {
      const f = d.format.value;
      $('.name-ext span', d).textContent = '.' + f;
      $('.lvl', d).classList.toggle('off', f === 'tar');
      // gzip can't store without compressing: that is what plain TAR is for.
      const none = $('[name=level][value=store]', d);
      none.disabled = f === 'tar.gz';
      if (none.disabled && none.checked) $('[name=level][value=fast]', d).checked = true;
      $('.lvl .hint', d).textContent = HINT[d.level.value];
    };
    d.onchange = sync;
    sync();
    d.stem.focus();
    d.stem.select();
    $('[data-x]', d).onclick = () => done(null);
    d.onsubmit = e => {
      e.preventDefault();
      const name = d.stem.value.trim();
      if (!name) return d.stem.focus();
      done({ name, format: d.format.value, level: d.level.value });
    };
  }).then(v => {
    if (!v) return;
    localStorage.setItem('gf.archive', JSON.stringify({ format: v.format, level: v.level }));
    jobs.compress({ paths: items.map(i => i.path), ...v });
  });
}

function extractDialog(it) {
  // A single compressed file (dump.sql.gz): there is nothing to choose.
  if (/\.(gz|bz2)$/i.test(it.name) && !/\.tar\.(gz|bz2)$/i.test(it.name)) return jobs.extract(it.path, true);
  const stem = it.name.replace(/(\.tar)?\.[^.]+$/i, '');
  const opt = (v, t, s, on) => `<label class="radio-card"><input type="radio" name="to" value="${v}" ${on ? 'checked' : ''}><span class="rc-dot"></span><span class="rc-text"><b>${t}</b><small>${s}</small></span></label>`;
  dialog(`<form class="dialog tool"><h2>Extract</h2><p class="t-sub">“${esc(it.name)}” · ${fmtSize(it.size)}</p>
    ${opt('folder', 'To a new folder', `“${esc(stem)}” next to the archive`, true)}
    ${opt('here', 'Right here', 'The contents go straight to the folder with the archive')}
    <p class="hint">Existing files are never overwritten: a number is added to the name.</p>
    <div class="actions"><button type="button" class="btn text" data-x>Cancel</button><button class="btn filled" type="submit">Extract</button></div></form>`,
  (d, done) => {
    $('[type=submit]', d).focus();
    $('[data-x]', d).onclick = () => done(null);
    d.onsubmit = e => { e.preventDefault(); done(d.to.value); };
  }).then(v => { if (v) jobs.extract(it.path, v === 'here'); });
}

// ---------- permissions ----------
const modeText = (m, isDir) => {
  const tri = (b, sp, c) => (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + (sp ? (b & 1 ? c : c.toUpperCase()) : b & 1 ? 'x' : '-');
  return (isDir ? 'd' : '-') + tri(m >> 6 & 7, m & 0o4000, 's') + tri(m >> 3 & 7, m & 0o2000, 's') + tri(m & 7, m & 0o1000, 't');
};
const modeOct = m => m.toString(8).padStart(m > 0o777 ? 4 : 3, '0');

async function permsDialog(it) {
  let p;
  try { p = await api('GET', `/api/perms?path=${enc(it.path)}`); } catch (e) { return toast(e.message); }
  const dir = p.isDir;
  let mode = parseInt(p.mode, 8);
  const X = dir ? 'Enter' : 'Execute';
  const presets = dir ? [[0o700, 'Private'], [0o755, 'Others can view'], [0o775, 'Group can edit'], [0o777, 'Everyone can edit']]
    : [[0o600, 'Private'], [0o644, 'Others can view'], [0o664, 'Group can edit'], [0o666, 'Everyone can edit']];
  const row = (label, sub, shift) => `<div class="p-who"><b>${label}</b><small>${sub}</small></div>` +
    [[4, 'Read'], [2, 'Write'], [1, X]].map(([b, t]) => `<label class="p-bit"><input type="checkbox" data-bit="${b << shift}"><span>${icon('check', 'xs')}${t}</span></label>`).join('');
  const check = (attr, t, s) => `<label class="p-check"><input type="checkbox" ${attr}><span><b>${t}</b><small>${s}</small></span></label>`;
  const own = id => (id === 0 ? 'root' : `ID ${id}`);
  dialog(`<form class="dialog tool perms"><h2>Permissions</h2><p class="t-sub">${typeIcon(it)}<span>${esc(it.name)}</span></p>
    <div class="t-scroll">
    <div class="p-mode"><code></code><input class="field" name="oct" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="Octal mode"></div>
    <div class="p-presets">${presets.map(([m, t]) => `<button type="button" class="chip" data-preset="${m}">${t}</button>`).join('')}</div>
    <div class="p-grid">${row('Owner', own(p.uid), 6)}${row('Group', own(p.gid), 3)}${row('Others', 'everyone else', 0)}</div>
    ${dir ? '' : check('data-exec', 'Executable', 'Allow running this file as a program (everyone who can read it)')}
    ${dir ? check('name="rec"', 'Apply to everything inside', 'All files and folders, at any depth') +
      `<div class="p-nested">${check('name="keepx" checked', 'Keep files as they are: executable or not', 'Otherwise “Enter” makes every file inside executable')}</div>` : ''}
    <details><summary>Owner and special bits</summary>
      <div class="p-owner"><label>Owner (UID)<input class="field" name="uid" inputmode="numeric" value="${p.uid}" ${p.canChown ? '' : 'disabled'}></label>
        <label>Group (GID)<input class="field" name="gid" inputmode="numeric" value="${p.gid}" ${p.canChown ? '' : 'disabled'}></label></div>
      ${p.canChown ? '' : '<p class="hint">Only root can change the owner, and GFiles doesn’t run as root.</p>'}
      ${check('data-bit="2048"', 'setuid', dir ? 'No effect on folders' : 'The program runs as its owner')}
      ${check('data-bit="1024"', 'setgid', dir ? 'New items inside get the group of this folder' : 'The program runs as its group')}
      ${check('data-bit="512"', 'sticky', dir ? 'Inside, only the owner of an item can delete it' : 'No effect on files')}
    </details></div>
    <div class="actions"><button type="button" class="btn text" data-x>Cancel</button><button class="btn filled" type="submit">Apply</button></div></form>`,
  (d, done) => {
    const exec = $('[data-exec]', d);
    const sync = from => {
      $$('[data-bit]', d).forEach(c => { c.checked = !!(mode & +c.dataset.bit); });
      $$('[data-preset]', d).forEach(c => c.classList.toggle('sel', (mode & (dir ? 0o777 : 0o666)) === +c.dataset.preset));
      $('code', d).textContent = modeText(mode, dir);
      if (from !== d.oct) d.oct.value = modeOct(mode);
      d.oct.classList.remove('bad');
      if (exec) { exec.checked = !!(mode & 0o111); exec.indeterminate = false; }
      if (dir) $('.p-nested', d).classList.toggle('off', !d.rec.checked);
    };
    d.oninput = e => {
      const t = e.target;
      if (t.dataset.bit) mode = t.checked ? mode | +t.dataset.bit : mode & ~+t.dataset.bit;
      else if (t === exec) mode = t.checked ? mode | (mode & 0o444) >> 2 : mode & ~0o111;
      else if (t === d.oct) {
        if (!/^[0-7]{3,4}$/.test(t.value)) return t.classList.add('bad');
        mode = parseInt(t.value, 8);
      }
      sync(t);
    };
    d.onclick = e => {
      const b = e.target.closest('[data-preset]');
      // A preset doesn't touch the special bits and whether a file is executable.
      if (b) { const m = +b.dataset.preset; mode = mode & 0o7000 | m | (!dir && mode & 0o111 ? (m & 0o444) >> 2 : 0); sync(); }
    };
    sync();
    $('[data-x]', d).onclick = () => done(null);
    d.onsubmit = async e => {
      e.preventDefault();
      if (d.oct.classList.contains('bad')) return d.oct.focus();
      const body = { path: it.path, mode: modeOct(mode), recursive: dir && d.rec.checked, keepX: dir && d.keepx.checked };
      if (p.canChown) {
        for (const k of ['uid', 'gid']) {
          if (!/^\d+$/.test(d[k].value.trim())) { $('details', d).open = true; return d[k].focus(); }
          body[k] = +d[k].value;
        }
      }
      const ok = $('[type=submit]', d);
      ok.disabled = true;
      try { done(await api('POST', '/api/perms', body)); } catch (err) { ok.disabled = false; toast(err.message); }
    };
  }).then(r => {
    if (!r) return;
    if (r.job) jobs.add(r.job); else toast('Permissions changed');
    renderDetails();
  });
}

// ---------- menus ----------
function closeMenus() { $$('.menu').forEach(m => m.remove()); }
function closeAllOverlays() { closeMenus(); $$('.scrim, .viewer, .uploads, .snackbar, .backdrop').forEach(n => n.remove()); }

function openMenu(items, anchor, opts = {}) {
  closeMenus();
  const m = document.createElement('div');
  m.className = 'menu';
  m.setAttribute('role', 'menu');
  const actions = [];
  m.innerHTML = items.map(it => {
    if (it === '-') return '<hr>';
    actions.push(it);
    return `<button role="menuitem" data-k="${actions.length - 1}" class="${it.danger ? 'danger' : ''}" ${it.disabled ? 'disabled style="opacity:.7;cursor:default"' : ''}>${it.html || icon(it.icon || 'blank')}<span>${esc(it.label)}</span>${it.kbd ? `<span class="kbd">${it.kbd}</span>` : ''}</button>`;
  }).join('');
  document.body.appendChild(m);
  let x, y;
  if (anchor instanceof Element) {
    const r = anchor.getBoundingClientRect();
    x = opts.alignRight ? r.right - m.offsetWidth : r.left;
    y = r.bottom + 4;
  } else { x = anchor.x; y = anchor.y; }
  const W = innerWidth, H = innerHeight;
  if (x + m.offsetWidth > W - 8) x = W - m.offsetWidth - 8;
  if (y + m.offsetHeight > H - 8) y = Math.max(8, (anchor instanceof Element ? anchor.getBoundingClientRect().top - 4 : y) - m.offsetHeight);
  m.style.left = Math.max(8, x) + 'px';
  m.style.top = Math.max(8, y) + 'px';
  m.addEventListener('click', e => {
    const b = e.target.closest('button[data-k]');
    if (!b || b.disabled) return;
    closeMenus();
    actions[+b.dataset.k].fn?.();
  });
  m.addEventListener('keydown', e => {
    const btns = $$('button:not([disabled])', m);
    const i = btns.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); btns[(i + 1) % btns.length]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length]?.focus(); }
    if (e.key === 'Escape') closeMenus();
  });
  setTimeout(() => {
    const off = e => {
      if (!m.isConnected) return document.removeEventListener('mousedown', off, true);
      if (!m.contains(e.target)) { closeMenus(); document.removeEventListener('mousedown', off, true); }
    };
    document.addEventListener('mousedown', off, true);
  });
}
window.addEventListener('resize', closeMenus);
window.addEventListener('blur', closeMenus);

// ---------- dialogs ----------
function dialog(html, onMount) {
  return new Promise(resolve => {
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    scrim.innerHTML = html;
    document.body.appendChild(scrim);
    const done = v => { scrim.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } };
    document.addEventListener('keydown', key, true);
    scrim.addEventListener('mousedown', e => { if (e.target === scrim) done(null); });
    onMount(scrim.firstElementChild, done);
  });
}

function promptDialog(title, value = '', opts = {}) {
  return dialog(`<form class="dialog"><h2>${esc(title)}</h2><input class="field" value="${esc(value)}" spellcheck="false">${opts.hint ? `<p class="hint">${esc(opts.hint)}</p>` : ''}
    <div class="actions"><button type="button" class="btn text" data-x>Cancel</button><button class="btn text" type="submit">${opts.ok || 'Create'}</button></div></form>`,
  (d, done) => {
    const input = $('input', d);
    input.focus();
    const dot = value.lastIndexOf('.');
    if (opts.selectStem && dot > 0) input.setSelectionRange(0, dot); else input.select();
    d.onsubmit = e => { e.preventDefault(); const v = input.value.trim(); done(v || null); };
    $('[data-x]', d).onclick = () => done(null);
  });
}

function confirmDialog(title, html, ok = 'OK') {
  return dialog(`<div class="dialog"><h2>${esc(title)}</h2><p>${html}</p>
    <div class="actions"><button class="btn text" data-x>Cancel</button><button class="btn text" data-ok style="color:var(--danger)">${esc(ok)}</button></div></div>`,
  (d, done) => {
    $('[data-x]', d).onclick = () => done(false);
    $('[data-ok]', d).onclick = () => done(true);
    $('[data-ok]', d).focus();
  }).then(Boolean);
}

async function moveDialog(items, copy) {
  if (!items.length) return;
  const exclude = items.filter(i => i.isDir).map(i => i.path);
  const startDir = S.route.view === 'drive' ? S.route.path : dirname(items[0].path);
  const title = (copy ? 'Copy ' : 'Move ') + (items.length === 1 ? `“${items[0].name}”` : objects(items.length));
  const dest = await dialog(`<div class="dialog picker"><h2 style="font-size:20px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(title)}</h2>
    <div class="p-crumbs"></div><div class="p-list"></div>
    <div class="actions"><button class="icon-btn" data-new title="New folder">${icon('newFolder')}</button><span class="grow"></span>
    <button class="btn text" data-x>Cancel</button><button class="btn filled" data-ok>${copy ? 'Copy here' : 'Move here'}</button></div></div>`,
  (d, done) => {
    let cur = startDir, sel = null;
    const okBtn = $('[data-ok]', d);
    async function show(dir) {
      cur = dir; sel = null;
      const parts = dir === '/' ? [] : dir.slice(1).split('/');
      $('.p-crumbs', d).innerHTML = [`<button data-go="/" class="${parts.length ? '' : 'last'}">${esc(rootName())}</button>`,
        ...parts.map((p, i) => icon('chevron') + `<button data-go="${esc('/' + parts.slice(0, i + 1).join('/'))}" class="${i === parts.length - 1 ? 'last' : ''}">${esc(p)}</button>`)].join('');
      const list = $('.p-list', d);
      list.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
      try {
        const r = await api('GET', `/api/list?path=${enc(dir)}`);
        const coll = new Intl.Collator('en', { numeric: true });
        const dirs = r.items.filter(i => i.isDir).sort((a, b) => coll.compare(a.name, b.name));
        list.innerHTML = dirs.length ? dirs.map(f => `<div class="p-row ${exclude.some(x => f.path === x || f.path.startsWith(x + '/')) ? 'disabled' : ''}" data-p="${esc(f.path)}">${icon('folder')}<span class="nm">${esc(f.name)}</span>${icon('chevron', 'sm')}</div>`).join('')
          : '<div class="p-empty">No folders here</div>';
      } catch (e) { list.innerHTML = `<div class="p-empty">${esc(e.message)}</div>`; }
      updateOk();
    }
    function target() { return sel || cur; }
    function updateOk() {
      const t = target();
      const bad = !copy && items.every(i => dirname(i.path) === t);
      okBtn.disabled = bad || exclude.some(x => t === x || t.startsWith(x + '/'));
    }
    d.addEventListener('click', e => {
      const go = e.target.closest('[data-go]');
      if (go) return show(go.dataset.go);
      const row = e.target.closest('.p-row');
      if (row) {
        if (e.target.closest('svg.sm')) return show(row.dataset.p);
        $$('.p-row', d).forEach(r => r.classList.toggle('sel', r === row && sel !== row.dataset.p));
        sel = sel === row.dataset.p ? null : row.dataset.p;
        updateOk();
      }
    });
    d.addEventListener('dblclick', e => { const row = e.target.closest('.p-row'); if (row) show(row.dataset.p); });
    $('[data-x]', d).onclick = () => done(null);
    okBtn.onclick = () => done(target());
    $('[data-new]', d).onclick = async () => {
      const name = prompt('New folder name', 'Untitled folder');
      if (!name) return;
      try { await api('POST', '/api/mkdir', { dir: cur, name }); await show(cur); } catch (err) { toast(err.message); }
    };
    show(startDir);
  });
  if (dest != null) moveTo(items.map(i => i.path), dest, copy);
}

// ---------- snackbar ----------
let toastTimer;
function toast(msg, opts = {}) {
  $('.snackbar')?.remove();
  clearTimeout(toastTimer);
  const el = document.createElement('div');
  el.className = 'snackbar';
  el.innerHTML = `<span class="msg">${esc(msg)}</span>${opts.action ? `<button class="btn text">${esc(opts.action.label)}</button>` : ''}<button class="icon-btn" title="Dismiss">${icon('close', 'sm')}</button>`;
  document.body.appendChild(el);
  if (opts.action) $('.btn', el).onclick = () => { el.remove(); opts.action.fn(); };
  $('.icon-btn', el).onclick = () => el.remove();
  toastTimer = setTimeout(() => el.remove(), opts.timeout || (opts.action ? 8000 : 4000));
}

// ---------- share links ----------
const EXPIRY = [['0', 'Forever'], ['3600', '1 hour'], ['86400', '1 day'], ['604800', '7 days'], ['2592000', '30 days'], ['custom', 'Until a date…']];
const pad2 = n => String(n).padStart(2, '0');
const localInput = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

async function shareDialog(it, existing) {
  let sh = existing || null;
  if (!sh && it.shared) {
    try { sh = (await api('GET', '/api/shares')).shares.find(x => x.path === it.path) || null; } catch { /* create a new one */ }
  }
  let changed = false;
  await dialog('<div class="dialog share-dlg"></div>', (d, done) => {
    const draw = () => {
      const url = sh ? shareUrl(sh) : '';
      d.innerHTML = `
        <h2>${sh ? 'Share link' : 'Create share link'}</h2>
        <div class="share-item">${typeIcon(it)}<span class="nm">${esc(it.name || sh?.name || '')}</span></div>
        ${sh ? `<div class="share-link"><input class="field" readonly value="${esc(url)}"><button class="btn filled" data-copy>${icon('copy', 'sm')}Copy</button></div>
          <div class="share-qr">${qrSvg(url)}<div class="qr-side"><p>Scan with a phone camera to open the link.</p>
            <button class="btn outlined" data-qr>${icon('download', 'sm')}Download QR</button></div></div>` : `<p>People with the link can open this ${it.isDir ? 'folder' : 'file'} without an account.</p>`}
        <div class="share-opts">
          <label><span>Access</span><select class="field" name="perm">
            <option value="view">Can view and download</option><option value="edit">Can view, download and edit</option></select></label>
          <label><span>Works for</span><select class="field" name="exp">${EXPIRY.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>
          <label class="until hidden"><span>Until</span><input class="field" type="datetime-local" name="until"></label>
          ${sh?.expired ? `<p class="warn">${icon('info', 'xs')}This link has expired. Pick a new date to turn it back on.</p>` : ''}
        </div>
        <div class="actions">${sh ? `<button type="button" class="btn text danger" data-del>${icon('trash', 'sm')}Delete link</button>` : ''}<span class="grow"></span>
          <button type="button" class="btn text" data-x>${sh ? 'Close' : 'Cancel'}</button>
          <button type="button" class="btn filled" data-save>${sh ? 'Save' : 'Create link'}</button></div>`;
      const perm = $('[name=perm]', d), exp = $('[name=exp]', d), until = $('[name=until]', d);
      perm.value = sh?.perm || 'view';
      if (sh?.expires) { exp.value = 'custom'; until.value = localInput(new Date(sh.expires * 1000)); }
      else { exp.value = '0'; until.value = localInput(new Date(Date.now() + 7 * 86400e3)); }
      const sync = () => $('.until', d).classList.toggle('hidden', exp.value !== 'custom');
      exp.onchange = sync;
      sync();
    };
    const expiresValue = () => {
      const v = $('[name=exp]', d).value;
      if (v === '0') return 0;
      if (v === 'custom') {
        const t = new Date($('[name=until]', d).value).getTime();
        return Number.isFinite(t) ? Math.floor(t / 1000) : null;
      }
      return Math.floor(Date.now() / 1000) + +v;
    };
    d.addEventListener('click', async e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-x')) return done(null);
      if (b.hasAttribute('data-copy')) return copyText(shareUrl(sh));
      if (b.hasAttribute('data-qr')) return downloadQr(shareUrl(sh), it.name || sh.name);
      if (b.hasAttribute('data-del')) {
        await deleteShare(sh, true);
        it.shared = false;
        return done(null);
      }
      if (b.hasAttribute('data-save')) {
        const expires = expiresValue();
        if (expires === null) return toast('Pick a valid date');
        if (expires && expires * 1000 < Date.now()) return toast('Pick a date in the future');
        const perm = $('[name=perm]', d).value;
        b.disabled = true;
        try {
          if (sh) { sh = await api('POST', '/api/shares/update', { id: sh.id, perm, expires }); toast('Link updated'); }
          else { sh = await api('POST', '/api/shares', { path: it.path, perm, expires }); toast('Link created'); copyText(shareUrl(sh)); }
          it.shared = true;
          changed = true;
          draw();
        } catch (err) { toast(err.message); b.disabled = false; }
      }
    });
    draw();
  });
  if (changed || S.route.view === 'shares') reload();
  else renderContent();
}

async function deleteShare(sh, quiet) {
  try {
    await api('POST', '/api/shares/delete', { ids: [sh.id] });
    toast('Link deleted — it no longer works');
    if (!quiet || S.route.view !== 'drive') reload();
  } catch (e) { toast(e.message); }
}

function downloadQr(url, name) {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, 1024, 1024);
    c.toBlob(b => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `${name} – QR.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qrSvg(url));
}

// ---------- viewer & editor ----------
let viewer = null;
function viewerDirty() { return viewer?.dirty; }

// ---------- ONLYOFFICE ----------
// Documents, spreadsheets, presentations and PDFs open in ONLYOFFICE Docs
// (when the server has GFILES_ONLYOFFICE_URL) on a full-screen page of our own.
let office = null;
const isOffice = it => !!S.office && !it.isDir && !it.trashId && S.office.exts.includes(extOf(it.name));

function loadScript(src) {
  return new Promise((ok, fail) => {
    if (document.querySelector(`script[src="${CSS.escape(src)}"]`) && window.DocsAPI) return ok();
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => { s.remove(); fail(new Error('ONLYOFFICE is not reachable')); };
    document.head.appendChild(s);
  });
}

async function openOffice(it) {
  closeMenus();
  if (office) closeOffice();
  const el = document.createElement('div');
  el.className = 'office';
  el.innerHTML = `<header class="o-top">
      <button class="icon-btn" data-o="close" title="Back to files">${icon('back')}</button>
      ${typeIcon(it)}<div class="o-title"><span class="nm" title="${esc(it.name)}">${esc(it.name)}</span><span class="o-state"></span></div>
      <button class="icon-btn" data-o="download" title="Download">${icon('download')}</button>
    </header>
    <div class="o-body"><div class="o-msg"><div class="spinner"></div><span>Opening ${esc(it.name)}…</span></div><div id="oo-editor"></div></div>`;
  document.body.appendChild(el);
  office = { el, it, editor: null, changed: false };
  history.pushState({ office: true }, '');
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-o]');
    if (!b) return;
    if (b.dataset.o === 'close') history.back();
    if (b.dataset.o === 'download') download([it]);
  });
  const state = txt => { const s = $('.o-state', el); if (s) s.textContent = txt; };
  try {
    const dark = document.documentElement.classList.contains('dark');
    const mobile = isTouch && innerWidth < 700;
    const d = await api('GET', `/api/office/config?path=${enc(it.path)}&theme=${dark ? 'dark' : 'light'}&type=${mobile ? 'mobile' : 'desktop'}`);
    await loadScript(d.api);
    if (office?.el !== el) return; // closed meanwhile
    state(d.edit ? '' : 'View only');
    office.editor = new window.DocsAPI.DocEditor('oo-editor', {
      ...d.config, width: '100%', height: '100%',
      events: {
        onAppReady: () => el.classList.add('ready'),
        onDocumentStateChange: e => {
          if (e.data) { office.changed = true; state('Saving…'); } else state(office.changed ? 'All changes saved' : '');
        },
        onError: e => toast(`ONLYOFFICE: ${e.data?.errorDescription || 'error'}`),
        onRequestClose: () => history.back(),
      },
    });
  } catch (err) {
    if (office?.el !== el) return;
    $('#oo-editor', el)?.remove();
    $('.o-msg', el).classList.add('err');
    $('.o-msg', el).innerHTML = `${icon('error', '', 'width:40px;height:40px;color:var(--danger)')}
      <b>Can't open this file in ONLYOFFICE</b><span>${esc(err.message || String(err))}</span>
      <button class="btn tonal" data-o="download">${icon('download')} Download instead</button>`;
  }
}

function closeOffice() {
  if (!office) return;
  try { office.editor?.destroyEditor(); } catch { /* already gone */ }
  office.el.remove();
  const changed = office.changed;
  office = null;
  // ONLYOFFICE saves a few seconds after the editor closes.
  reload();
  if (changed) setTimeout(reload, 6000);
}
window.addEventListener('popstate', () => { if (office) closeOffice(); });

function openViewer(files, index, edit = false) {
  closeMenus();
  if (!viewer) {
    const el = document.createElement('div');
    el.className = 'viewer';
    document.body.appendChild(el);
    viewer = { el, files, index, dirty: false };
    el.addEventListener('click', viewerClick);
    document.addEventListener('keydown', viewerKey, true);
  }
  Object.assign(viewer, { files, index, dirty: false, edit, text: null });
  drawViewer();
}

async function closeViewer() {
  if (!viewer) return;
  if (viewer.dirty && !(await confirmDialog('Discard changes?', 'Your unsaved changes will be lost.', 'Discard'))) return;
  document.removeEventListener('keydown', viewerKey, true);
  viewer.el.remove();
  viewer = null;
}

async function step(d) {
  if (!viewer || viewer.files.length < 2) return;
  if (viewer.dirty && !(await confirmDialog('Discard changes?', 'Your unsaved changes will be lost.', 'Discard'))) return;
  viewer.index = (viewer.index + d + viewer.files.length) % viewer.files.length;
  viewer.edit = false;
  viewer.dirty = false;
  drawViewer();
}

function viewerKey(e) {
  if (!viewer || document.querySelector('.scrim')) return;
  const inEditor = e.target.tagName === 'TEXTAREA';
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (viewer.edit) saveViewer(); return; }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeViewer(); return; }
  if (inEditor) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
}

function viewerClick(e) {
  const a = e.target.closest('[data-v]')?.dataset.v;
  if (!a) {
    if (e.target.classList.contains('v-body')) closeViewer();
    return;
  }
  const it = viewer.files[viewer.index];
  if (a === 'close') closeViewer();
  else if (a === 'prev') step(-1);
  else if (a === 'next') step(1);
  else if (a === 'download') download([it]);
  else if (a === 'open') window.open(rawUrl(it.path), '_blank', 'noopener');
  else if (a === 'edit') { viewer.edit = true; drawViewer(); }
  else if (a === 'view') {
    if (viewer.dirty) viewer.text = $('textarea', viewer.el).value;
    viewer.edit = false; drawViewer();
  }
  else if (a === 'save') saveViewer();
  else if (a === 'wrap') {
    const wrap = localStorage.getItem('gf.wrap') !== '1';
    localStorage.setItem('gf.wrap', wrap ? '1' : '0');
    $('.editor', viewer.el)?.classList.toggle('wrap', wrap);
  }
}

function drawViewer() {
  const { el, files, index } = viewer;
  const it = files[index];
  const t = typeOf(it), ext = extOf(it.name);
  const multi = files.length > 1;
  const canEdit = !S.readOnly;
  el.innerHTML = `
    <div class="v-top">
      <button class="icon-btn" data-v="close" title="Close (Esc)">${icon('back')}</button>
      <div class="nm">${typeIcon(it)}<span title="${esc(it.path)}">${esc(it.name)}</span></div>
      <button class="icon-btn" data-v="open" title="Open in new tab">${icon('openNew')}</button>
      <button class="icon-btn" data-v="download" title="Download">${icon('download')}</button>
    </div>
    <div class="v-body"></div>`;
  const body = $('.v-body', el);
  if (multi) body.insertAdjacentHTML('beforeend', `<button class="icon-btn nav-btn prev" data-v="prev" title="Previous (←)">${icon('chevronLeft')}</button><button class="icon-btn nav-btn next" data-v="next" title="Next (→)">${icon('chevron')}</button>`);
  const put = html => body.insertAdjacentHTML('afterbegin', html);

  if (t === 'image' && BROWSER_IMAGE.has(ext)) {
    put(`<img src="${rawUrl(it.path)}&v=${new Date(it.modTime).getTime()}" alt="${esc(it.name)}">`);
    $('img', body).onerror = () => { $('img', body).remove(); put(noPreview(it)); };
  } else if (t === 'video' && BROWSER_VIDEO.has(ext) || ext === 'mkv') {
    put(`<video src="${rawUrl(it.path)}" controls autoplay playsinline></video>`);
    $('video', body).onerror = () => { $('video', body).remove(); put(noPreview(it, 'Your browser can’t play this format')); };
  } else if (t === 'audio') {
    put(`<div class="audio-card"><div class="disc">${icon('audio')}</div><audio src="${rawUrl(it.path)}" controls autoplay></audio></div>`);
  } else if (t === 'pdf') {
    put(`<iframe src="${rawUrl(it.path)}" title="${esc(it.name)}"></iframe>`);
  } else if (isTextual(it) || (t === 'other' && it.size <= 2 << 20)) {
    drawText(body, it, canEdit);
  } else {
    put(noPreview(it));
  }
}

function noPreview(it, msg = 'No preview available') {
  return `<div class="no-preview">${typeIcon(it, 'big')}<div style="font-size:16px">${esc(msg)}</div>
    <div style="color:#bdc1c6">${esc(it.name)} · ${fmtSize(it.size)}</div>
    <button class="btn filled" data-v="download">${icon('download', 'sm')}Download</button></div>`;
}

async function drawText(body, it, canEdit) {
  const v = viewer;
  if (it.size > 8 << 20) { body.insertAdjacentHTML('afterbegin', noPreview(it, 'This file is too large to preview')); return; }
  let text = v.text;
  if (text == null) {
    body.insertAdjacentHTML('afterbegin', '<div class="spinner"></div>');
    try {
      const res = await fetch(rawUrl(it.path, '&text=1'), { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
      text = await res.text();
    } catch (e) {
      if (viewer !== v) return;
      $('.spinner', body)?.remove();
      body.insertAdjacentHTML('afterbegin', noPreview(it, e.message));
      return;
    }
    if (viewer !== v || v.files[v.index] !== it) return;
    $('.spinner', body)?.remove();
    if (typeOf(it) === 'other' && /[\x00-\x08\x0E-\x1A]/.test(text.slice(0, 4000))) {
      body.insertAdjacentHTML('afterbegin', noPreview(it));
      return;
    }
    v.text = text;
    v.original = text;
  }
  const isMd = /^(md|markdown)$/.test(extOf(it.name));
  const wrap = localStorage.getItem('gf.wrap') === '1';
  const lines = text.split('\n').length;
  const bar = `<div class="tv-bar">
      ${v.edit ? `<span>Editing</span><span class="dirty ${v.dirty ? '' : 'hidden'}">● unsaved changes</span>` : `<span>${lines} ${plural(lines, 'line', 'lines')} · ${fmtSize(it.size)}</span>`}
      <span class="grow"></span>
      <button class="icon-btn" data-v="wrap" title="Word wrap">${icon('wrap', 'sm')}</button>
      ${v.edit ? `${isMd ? `<button class="btn text" data-v="view">${icon('eye', 'sm')}Preview</button>` : ''}<button class="btn filled" data-v="save" style="height:32px;padding:0 16px">${icon('save', 'xs')}Save</button>`
        : canEdit ? `<button class="btn tonal" data-v="edit" style="height:32px;padding:0 16px">${icon('edit', 'xs')}Edit</button>` : ''}
    </div>`;
  let main;
  if (v.edit) {
    main = `<div class="editor ${wrap ? 'wrap' : ''}"><div class="gutter"></div><textarea spellcheck="false" autocapitalize="off" autocomplete="off"></textarea></div>`;
  } else if (isMd) {
    main = `<div class="md-body">${markdown(text)}</div>`;
  } else {
    main = `<div class="editor ${wrap ? 'wrap' : ''}"><div class="gutter"></div><pre></pre></div>`;
  }
  body.insertAdjacentHTML('afterbegin', `<div class="text-view">${bar}${main}</div>`);
  const gutter = $('.gutter', body);
  const updateGutter = src => {
    if (!gutter) return;
    const n = src.split('\n').length;
    let s = '';
    for (let i = 1; i <= n; i++) s += i + '\n';
    gutter.textContent = s;
  };
  if (v.edit) {
    const ta = $('textarea', body);
    ta.value = text;
    updateGutter(text);
    ta.focus();
    ta.setSelectionRange(0, 0);
    ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; });
    ta.addEventListener('input', () => {
      v.dirty = ta.value !== v.original;
      $('.dirty', body).classList.toggle('hidden', !v.dirty);
      updateGutter(ta.value);
    });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const { selectionStart: s, selectionEnd: en, value } = ta;
        if (s === en && !e.shiftKey) { ta.setRangeText('\t', s, en, 'end'); }
        else {
          const ls = value.lastIndexOf('\n', s - 1) + 1;
          const block = value.slice(ls, en);
          const out = e.shiftKey ? block.replace(/^(\t| {1,4})/gm, '') : block.replace(/^/gm, '\t');
          ta.setRangeText(out, ls, en, 'select');
        }
        ta.dispatchEvent(new Event('input'));
      } else if (e.key === 'Enter') {
        const s = ta.selectionStart, value = ta.value;
        const ls = value.lastIndexOf('\n', s - 1) + 1;
        const indent = value.slice(ls, s).match(/^[\t ]*/)[0];
        if (indent) { e.preventDefault(); ta.setRangeText('\n' + indent, s, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
      }
    });
  } else if (!isMd) {
    $('pre', body).textContent = text;
    updateGutter(text);
    const pre = $('pre', body);
    pre.addEventListener('scroll', () => { gutter.scrollTop = pre.scrollTop; });
  }
}

async function saveViewer() {
  const v = viewer;
  if (!v || !v.edit) return;
  const it = v.files[v.index];
  const ta = $('textarea', v.el);
  const content = ta.value;
  const btn = $('[data-v="save"]', v.el);
  btn.disabled = true;
  try {
    const res = await api('PUT', `/api/save?path=${enc(it.path)}`, content);
    Object.assign(it, { size: res.size, modTime: res.modTime });
    v.original = content;
    v.text = content;
    v.dirty = false;
    $('.dirty', v.el)?.classList.add('hidden');
    toast('Saved');
    reload();
  } catch (e) { toast('Couldn’t save: ' + e.message); }
  finally { btn.disabled = false; }
}

// minimal, safe markdown renderer (input is escaped first)
function markdown(src) {
  const inline = s => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])[*_]([^*_\s][^*_]*)[*_](?=[\s).,!?:;]|$)/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if (/^```/.test(l)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
    } else if ((m = l.match(/^(#{1,6})\s+(.*)/))) {
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      out.push('<hr>'); i++;
    } else if (/^>\s?/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdown(buf.join('\n'))}</blockquote>`);
    } else if (/^\s*([-*+]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const buf = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        buf.push(`<li>${inline(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, '').replace(/^\[ \]\s/, '☐ ').replace(/^\[x\]\s/i, '☑ '))}</li>`);
        i++;
      }
      out.push(ordered ? `<ol>${buf.join('')}</ol>` : `<ul>${buf.join('')}</ul>`);
    } else if (/^\|.*\|\s*$/.test(l) && /^\|?[\s:-]+\|/.test(lines[i + 1] || '')) {
      const row = (r, tag) => '<tr>' + r.replace(/^\||\|\s*$/g, '').split('|').map(c => `<${tag}>${inline(c.trim())}</${tag}>`).join('') + '</tr>';
      let html = '<table>' + row(l, 'th');
      i += 2;
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) html += row(lines[i++], 'td');
      out.push(html + '</table>');
    } else if (!l.trim()) {
      i++;
    } else {
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+\.)\s)/.test(lines[i])) buf.push(inline(lines[i++]));
      if (!buf.length) buf.push(inline(lines[i++]));
      out.push(`<p>${buf.join('<br>')}</p>`);
    }
  }
  return out.join('\n');
}

init();
