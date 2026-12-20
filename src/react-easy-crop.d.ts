import type { JSX as ReactJSX } from 'react'

// react-easy-crop 6.2.4 refers to JSX.Element. React 19 exports it under React.JSX.
declare global {
  namespace JSX {
    type Element = ReactJSX.Element
  }
}
