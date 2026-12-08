declare module '*.png' {
  const content: string;
  export default content;
}

declare module '*.jpg' {
  const content: string;
  export default content;
}

declare module '*.css';

declare module '*.svg?raw' {
  const content: string;
  export default content;
}
