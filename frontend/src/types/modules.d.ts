declare module 'react-native-vector-icons/MaterialIcons' {
  import { ComponentType } from 'react';

  interface MaterialIconProps {
    name: string;
    size?: number;
    color?: string;
    style?: unknown;
  }

  const MaterialIcons: ComponentType<MaterialIconProps>;
  export default MaterialIcons;
}

declare module '*.png' {
  const content: number;
  export default content;
}