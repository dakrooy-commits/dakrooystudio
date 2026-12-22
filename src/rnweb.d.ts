// react-native-web transforma dataSet em atributos data-* (usados pelas animações em CSS).
import 'react-native'
declare module 'react-native' {
  interface ViewProps { dataSet?: Record<string, string | undefined> }
  interface PressableProps { dataSet?: Record<string, string | undefined> }
  interface ScrollViewProps { dataSet?: Record<string, string | undefined> }
  interface TextProps { dataSet?: Record<string, string | undefined> }
}
