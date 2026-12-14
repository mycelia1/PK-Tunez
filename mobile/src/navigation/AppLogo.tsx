import { Image } from 'react-native'
import logo from '../../../assets/icons/icon.png'

export function AppLogo({ size }: { size: number }) {
  return (
    <Image
      accessibilityLabel="PK-Tunez"
      accessible
      resizeMode="cover"
      source={logo}
      style={{ borderRadius: size / 2, height: size, width: size }}
    />
  )
}
