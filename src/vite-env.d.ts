/// <reference types="vite/client" />

declare module '*.tsv?raw' {
  const value: string;
  export default value;
}
